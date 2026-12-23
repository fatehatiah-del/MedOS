import type { ExportCard, ExportCardReview, ExportDeck } from "@medos/export";
import { CARD_STATES, REVIEW_RATINGS, newSchedule } from "@medos/fsrs";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";

import type { Database } from "../client";
import {
  type Flashcard,
  courses,
  flashcardDecks,
  flashcardReviews,
  flashcards,
  lectures,
  resources,
  weeks,
} from "../schema";

/*
 * Bringing flashcards into MedOS: cards read from an Anki or CSV file into
 * one deck, and the flashcards of a MedOS JSON backup (decks, cards with their
 * FSRS state, and every review) into the user's own courses.
 *
 * - Everything is scoped to the user; a deck, card or resource of anyone else
 *   is never read or written, even if a file names its id.
 * - Every call is one transaction and safe to repeat: items keep their ids
 *   from the backup, so a second run finds them instead of copying them, and a
 *   card already here is only replaced by a strictly newer one from the
 *   backup. Restoring never loses progress made since the backup. A card or
 *   review whose id already belongs to another account on the same server is
 *   skipped (a backup is restored into the same account or a new server).
 * - Courses, weeks and lectures are not created here (they come from sync).
 *   A deck is matched to the user's course by its slug and, for a lecture
 *   deck, to the lecture by week and number; a deck whose course is missing is
 *   reported as skipped with its cards.
 * - Input is expected to be validated already (see the web app's backup
 *   schema); the checks here only keep the database's own rules.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECTION_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SHA256 = /^[0-9a-f]{64}$/;
const MAX_SIDE = 5000;

const isId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
const clean = (value: string) => value.replace(/\r\n/g, "\n").trim();
const validSide = (value: string) => value.length >= 1 && value.length <= MAX_SIDE;
const textKey = (front: string, back: string) => `${front}\u0000${back}`;
const validDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export interface CardImportInput {
  front: string;
  back: string;
  /** A MedOS card id (from a MedOS Anki export): updates that card if it is in the deck. */
  guid?: string | null;
}

export interface CardImportResult {
  created: number;
  updated: number;
  /** Cards already in the deck with the same text. */
  unchanged: number;
  /** Cards with an empty or over-long side. */
  skipped: number;
}

export interface DeckRestoreResult {
  /** Backup deck id → the deck its cards go to here. */
  mapping: Record<string, string>;
  created: number;
  matched: number;
  skipped: { id: string; name: string; reason: string }[];
}

export interface CardRestoreResult {
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  /** Study Guide cards whose guide is not here: restored as manual cards. */
  unlinked: number;
}

export interface ReviewRestoreResult {
  created: number;
  existing: number;
  /** Reviews of cards that are not here (or not the user's). */
  skipped: number;
}

export function createFlashcardTransferAccess(db: Database, userId: string) {
  async function ownedDeckIds(ids: readonly string[]): Promise<Set<string>> {
    const valid = [...new Set(ids.filter(isId))];
    if (valid.length === 0) return new Set();
    const rows = await db
      .select({ id: flashcardDecks.id })
      .from(flashcardDecks)
      .where(and(eq(flashcardDecks.userId, userId), inArray(flashcardDecks.id, valid)));
    return new Set(rows.map((row) => row.id));
  }

  return {
    /**
     * Adds cards from a file to one of the user's decks, as new cards. A card
     * whose text is already in the deck is left alone; a card whose `guid` is
     * a card of this deck updates that card's text. Null if the deck is not
     * the user's.
     */
    async importCards(
      deckId: string,
      cards: readonly CardImportInput[],
      now = new Date(),
    ): Promise<CardImportResult | null> {
      if (!isId(deckId) || (await ownedDeckIds([deckId])).size === 0) return null;
      return db.transaction(async (tx) => {
        const existing = await tx
          .select({ id: flashcards.id, front: flashcards.front, back: flashcards.back })
          .from(flashcards)
          .where(
            and(
              eq(flashcards.deckId, deckId),
              eq(flashcards.userId, userId),
              isNull(flashcards.deletedAt),
            ),
          );
        const byId = new Map(existing.map((card) => [card.id, card]));
        const texts = new Set(existing.map((card) => textKey(card.front, card.back)));
        const result: CardImportResult = { created: 0, updated: 0, unchanged: 0, skipped: 0 };
        const schedule = newSchedule(now);
        for (const card of cards) {
          const front = clean(card.front);
          const back = clean(card.back);
          if (!validSide(front) || !validSide(back)) {
            result.skipped += 1;
            continue;
          }
          const key = textKey(front, back);
          const target = card.guid && isId(card.guid) ? byId.get(card.guid) : undefined;
          if (target) {
            if (target.front === front && target.back === back) {
              result.unchanged += 1;
              continue;
            }
            await tx
              .update(flashcards)
              .set({ front, back })
              .where(and(eq(flashcards.id, target.id), eq(flashcards.userId, userId)));
            texts.add(key);
            result.updated += 1;
            continue;
          }
          if (texts.has(key)) {
            result.unchanged += 1;
            continue;
          }
          await tx.insert(flashcards).values({
            userId,
            deckId,
            front,
            back,
            origin: "manual",
            due: schedule.due,
            stability: schedule.stability,
            difficulty: schedule.difficulty,
            scheduledDays: schedule.scheduledDays,
            learningSteps: schedule.learningSteps,
            reps: schedule.reps,
            lapses: schedule.lapses,
            state: schedule.state,
            lastReview: schedule.lastReview,
          });
          texts.add(key);
          result.created += 1;
        }
        return result;
      });
    },

    /**
     * Finds or makes the deck each backup deck's cards go to: the same deck
     * if it is still here, else the lecture's deck, else a course deck of the
     * same name (made with the backup's id when that id is free).
     */
    async restoreDecks(decks: readonly ExportDeck[]): Promise<DeckRestoreResult> {
      return db.transaction(async (tx) => {
        const result: DeckRestoreResult = { mapping: {}, created: 0, matched: 0, skipped: [] };
        const userCourses = await tx
          .select({ id: courses.id, slug: courses.slug, createdAt: courses.createdAt })
          .from(courses)
          .where(eq(courses.userId, userId))
          .orderBy(desc(courses.createdAt));
        for (const deck of decks) {
          if (!isId(deck.id)) {
            result.skipped.push({
              id: String(deck.id),
              name: deck.name,
              reason: "Invalid deck id.",
            });
            continue;
          }
          const [same] = await tx
            .select({ id: flashcardDecks.id })
            .from(flashcardDecks)
            .where(and(eq(flashcardDecks.id, deck.id), eq(flashcardDecks.userId, userId)));
          if (same) {
            result.mapping[deck.id] = same.id;
            result.matched += 1;
            continue;
          }
          const course =
            userCourses.find((row) => row.id === deck.source.courseId) ??
            userCourses.find((row) => row.slug === deck.source.courseSlug);
          if (!course) {
            result.skipped.push({
              id: deck.id,
              name: deck.name,
              reason: `The course "${deck.source.course}" is not in MedOS yet. Sync it, then restore again.`,
            });
            continue;
          }

          // A lecture deck: the lecture's own deck, by week and lecture number.
          if (deck.source.week !== null && deck.source.lecture !== null) {
            const [lecture] = await tx
              .select({ id: lectures.id, title: lectures.title, week: weeks.number })
              .from(lectures)
              .innerJoin(weeks, and(eq(weeks.id, lectures.weekId), eq(weeks.userId, userId)))
              .where(
                and(
                  eq(lectures.userId, userId),
                  eq(lectures.courseId, course.id),
                  eq(weeks.number, deck.source.week),
                  eq(lectures.number, deck.source.lecture),
                ),
              );
            if (lecture) {
              const [own] = await tx
                .select({ id: flashcardDecks.id })
                .from(flashcardDecks)
                .where(
                  and(eq(flashcardDecks.lectureId, lecture.id), eq(flashcardDecks.userId, userId)),
                );
              if (own) {
                result.mapping[deck.id] = own.id;
                result.matched += 1;
                continue;
              }
              const values = {
                userId,
                courseId: course.id,
                lectureId: lecture.id,
                name: deck.name.trim().slice(0, 200) || `Week ${lecture.week} · ${lecture.title}`,
              };
              const [withId] = await tx
                .insert(flashcardDecks)
                .values({ id: deck.id, ...values })
                .onConflictDoNothing()
                .returning({ id: flashcardDecks.id });
              const made =
                withId ??
                (
                  await tx
                    .insert(flashcardDecks)
                    .values(values)
                    .returning({ id: flashcardDecks.id })
                )[0];
              if (made) {
                result.mapping[deck.id] = made.id;
                result.created += 1;
                continue;
              }
            }
          }

          // A course deck, or a lecture deck whose lecture is not here: by name.
          const name = deck.name.trim().slice(0, 200);
          if (!name) {
            result.skipped.push({ id: deck.id, name: deck.name, reason: "The deck has no name." });
            continue;
          }
          const [named] = await tx
            .select({ id: flashcardDecks.id })
            .from(flashcardDecks)
            .where(
              and(
                eq(flashcardDecks.userId, userId),
                eq(flashcardDecks.courseId, course.id),
                isNull(flashcardDecks.lectureId),
                eq(flashcardDecks.name, name),
              ),
            );
          if (named) {
            result.mapping[deck.id] = named.id;
            result.matched += 1;
            continue;
          }
          const [withId] = await tx
            .insert(flashcardDecks)
            .values({ id: deck.id, userId, courseId: course.id, name })
            .onConflictDoNothing()
            .returning({ id: flashcardDecks.id });
          const made =
            withId ??
            (
              await tx
                .insert(flashcardDecks)
                .values({ userId, courseId: course.id, name })
                .returning({ id: flashcardDecks.id })
            )[0];
          if (made) {
            result.mapping[deck.id] = made.id;
            result.created += 1;
          }
        }
        return result;
      });
    },

    /**
     * Restores cards with their FSRS state into the decks `mapping` names
     * (from `restoreDecks`). A card already here is replaced only by a newer
     * version from the backup.
     */
    async restoreCards(
      cards: readonly ExportCard[],
      mapping: Readonly<Record<string, string>>,
    ): Promise<CardRestoreResult> {
      const owned = await ownedDeckIds(Object.values(mapping));
      const hashes = [
        ...new Set(
          cards
            .map((card) => card.source.fileContentHash)
            .filter((hash): hash is string => !!hash && SHA256.test(hash)),
        ),
      ];
      return db.transaction(async (tx) => {
        const result: CardRestoreResult = {
          created: 0,
          updated: 0,
          unchanged: 0,
          skipped: 0,
          unlinked: 0,
        };
        const guides =
          hashes.length === 0
            ? []
            : await tx
                .select({ id: resources.id, contentHash: resources.contentHash })
                .from(resources)
                .where(and(eq(resources.userId, userId), inArray(resources.contentHash, hashes)));
        const guideByHash = new Map(guides.map((row) => [row.contentHash, row.id]));

        for (const card of cards) {
          const deckId = mapping[card.deckId];
          const front = clean(card.front);
          const back = clean(card.back);
          const due = validDate(card.fsrs.due);
          const updatedAt = validDate(card.updatedAt);
          const createdAt = validDate(card.createdAt);
          const lastReview = card.fsrs.lastReview === null ? null : validDate(card.fsrs.lastReview);
          const deletedAt = card.deletedAt === null ? null : validDate(card.deletedAt);
          const counts = [
            card.fsrs.reps,
            card.fsrs.lapses,
            card.fsrs.scheduledDays,
            card.fsrs.learningSteps,
          ];
          if (
            !isId(card.id) ||
            !deckId ||
            !owned.has(deckId) ||
            !validSide(front) ||
            !validSide(back) ||
            !due ||
            !updatedAt ||
            !createdAt ||
            (card.fsrs.lastReview !== null && !lastReview) ||
            (card.deletedAt !== null && !deletedAt) ||
            !CARD_STATES.includes(card.fsrs.state) ||
            !counts.every((value) => Number.isInteger(value) && value >= 0) ||
            !Number.isFinite(card.fsrs.stability) ||
            !Number.isFinite(card.fsrs.difficulty)
          ) {
            result.skipped += 1;
            continue;
          }
          const schedule = {
            due,
            stability: card.fsrs.stability,
            difficulty: card.fsrs.difficulty,
            scheduledDays: card.fsrs.scheduledDays,
            learningSteps: card.fsrs.learningSteps,
            reps: card.fsrs.reps,
            lapses: card.fsrs.lapses,
            state: card.fsrs.state,
            lastReview,
          };

          const [here] = await tx
            .select({ userId: flashcards.userId, updatedAt: flashcards.updatedAt })
            .from(flashcards)
            .where(eq(flashcards.id, card.id));
          if (here) {
            if (here.userId !== userId) {
              result.skipped += 1;
            } else if (updatedAt.getTime() > here.updatedAt.getTime()) {
              await tx
                .update(flashcards)
                .set({ front, back, ...schedule, deletedAt })
                .where(and(eq(flashcards.id, card.id), eq(flashcards.userId, userId)));
              result.updated += 1;
            } else {
              result.unchanged += 1;
            }
            continue;
          }

          const guideId =
            card.origin === "study-guide" && card.source.fileContentHash
              ? guideByHash.get(card.source.fileContentHash)
              : undefined;
          if (card.origin === "study-guide" && !guideId) result.unlinked += 1;
          await tx.insert(flashcards).values({
            id: card.id,
            userId,
            deckId,
            front,
            back,
            ...(guideId
              ? {
                  origin: "study-guide" as const,
                  sourceResourceId: guideId,
                  sourceSectionId:
                    card.sourceSectionId && SECTION_ID.test(card.sourceSectionId)
                      ? card.sourceSectionId
                      : null,
                  sourceQuote: card.sourceQuote,
                }
              : { origin: "manual" as const }),
            ...schedule,
            deletedAt,
            createdAt,
            updatedAt,
          });
          result.created += 1;
        }
        return result;
      });
    },

    /** Restores the review history of cards that are here. Reviews already here are kept. */
    async restoreReviews(reviews: readonly ExportCardReview[]): Promise<ReviewRestoreResult> {
      const cardIds = [...new Set(reviews.map((review) => review.cardId).filter(isId))];
      const owned =
        cardIds.length === 0
          ? new Set<string>()
          : new Set(
              (
                await db
                  .select({ id: flashcards.id })
                  .from(flashcards)
                  .where(and(eq(flashcards.userId, userId), inArray(flashcards.id, cardIds)))
              ).map((row: Pick<Flashcard, "id">) => row.id),
            );
      return db.transaction(async (tx) => {
        const result: ReviewRestoreResult = { created: 0, existing: 0, skipped: 0 };
        for (const review of reviews) {
          const reviewedAt = validDate(review.reviewedAt);
          const dueBefore = validDate(review.dueBefore);
          const dueAfter = validDate(review.dueAfter);
          if (
            !isId(review.id) ||
            !owned.has(review.cardId) ||
            !reviewedAt ||
            !dueBefore ||
            !dueAfter ||
            !REVIEW_RATINGS.includes(review.rating) ||
            !CARD_STATES.includes(review.stateBefore as (typeof CARD_STATES)[number]) ||
            !CARD_STATES.includes(review.stateAfter as (typeof CARD_STATES)[number]) ||
            !Number.isInteger(review.durationMs) ||
            review.durationMs < 0 ||
            !Number.isInteger(review.scheduledDaysAfter) ||
            !Number.isFinite(review.stabilityAfter) ||
            !Number.isFinite(review.difficultyAfter)
          ) {
            result.skipped += 1;
            continue;
          }
          const [made] = await tx
            .insert(flashcardReviews)
            .values({
              id: review.id,
              userId,
              cardId: review.cardId,
              rating: review.rating,
              reviewedAt,
              durationMs: Math.min(review.durationMs, 2_147_483_647),
              stateBefore: review.stateBefore as (typeof CARD_STATES)[number],
              dueBefore,
              stateAfter: review.stateAfter as (typeof CARD_STATES)[number],
              dueAfter,
              stabilityAfter: review.stabilityAfter,
              difficultyAfter: review.difficultyAfter,
              scheduledDaysAfter: review.scheduledDaysAfter,
            })
            .onConflictDoNothing()
            .returning({ id: flashcardReviews.id });
          if (made) result.created += 1;
          else result.existing += 1;
        }
        return result;
      });
    },
  };
}
