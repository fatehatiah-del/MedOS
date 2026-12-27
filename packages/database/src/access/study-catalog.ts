import { memoryState } from "@medos/fsrs";
import { validateContent } from "@medos/parsers/model";
import {
  type RecallRating,
  type StudyItem,
  classifyOrganSystems,
  detectLanguages,
  difficultyOfAnswers,
  difficultyOfCard,
  difficultyOfRecall,
  masteryOfAnswers,
  masteryOfCard,
  masteryOfRecall,
} from "@medos/study-engine";
import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";

import type { Database } from "../client";
import {
  courses,
  flashcardDecks,
  flashcards,
  lectures,
  mcqAttempts,
  questionBankAttempts,
  resourceContents,
  resources,
  studyGuideAnnotations,
  weeks,
} from "../schema";
import { desiredRetentionOf } from "./flashcard-settings";
import { type SearchResult, indexEntries } from "./search";

/*
 * The study catalogue for clinical search: every Study Guide section, MCQ
 * question, Question Bank item and flashcard of the user, with the facets
 * the search filters on. Text is read from the parsed content (never
 * changed); difficulty and mastery come from the user's own answers,
 * ratings and FSRS state; organ system and language are derived from the
 * text by the published rules in @medos/study-engine. Built for one user at
 * a time and sent to the browser once, where search runs on every keystroke.
 */

/** Characters of text kept per item for searching in the browser. */
export const CATALOGUE_TEXT_LIMIT = 2000;

export interface CatalogueItem extends Omit<StudyItem, "href"> {
  course: NonNullable<SearchResult["course"]>;
  lecture: SearchResult["lecture"];
  /** Where to open it (as search results do). */
  target: SearchResult["target"];
}

const clip = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > CATALOGUE_TEXT_LIMIT ? `${flat.slice(0, CATALOGUE_TEXT_LIMIT)}…` : flat;
};

const FORMAT_KIND = {
  "study-guide": "study-guide",
  "mcq-set": "mcq",
  "question-bank": "question-bank",
} as const;

export function createStudyCatalogAccess(db: Database, userId: string) {
  return {
    async list(options: { now?: Date } = {}): Promise<CatalogueItem[]> {
      const now = options.now ?? new Date();
      const courseColumns = {
        courseId: courses.id,
        courseSlug: courses.slug,
        courseName: courses.name,
        courseShortName: courses.shortName,
        courseColor: courses.colorToken,
      };

      const [contentRows, answerRows, recallRows, bookmarkRows, cardRows, desiredRetention] =
        await Promise.all([
          db
            .select({
              resourceId: resourceContents.resourceId,
              format: resourceContents.format,
              content: resourceContents.content,
              ...courseColumns,
              lectureId: lectures.id,
              lectureNumber: lectures.number,
              lectureTitle: lectures.title,
              weekNumber: weeks.number,
            })
            .from(resourceContents)
            .innerJoin(resources, eq(resources.id, resourceContents.resourceId))
            .innerJoin(lectures, eq(lectures.id, resources.lectureId))
            .innerJoin(weeks, eq(weeks.id, lectures.weekId))
            .innerJoin(courses, eq(courses.id, lectures.courseId))
            .where(
              and(
                eq(resourceContents.userId, userId),
                inArray(resourceContents.format, ["study-guide", "mcq-set", "question-bank"]),
              ),
            )
            .orderBy(asc(courses.position), asc(weeks.number), asc(lectures.number)),
          db
            .select({
              resourceId: mcqAttempts.resourceId,
              fingerprint: mcqAttempts.questionFingerprint,
              answered: sql<number>`count(*)::int`,
              correct: sql<number>`(count(*) filter (where ${mcqAttempts.correct}))::int`,
              lastCorrect: sql<
                boolean | null
              >`(array_agg(${mcqAttempts.correct} order by ${mcqAttempts.answeredAt} desc))[1]`,
            })
            .from(mcqAttempts)
            .where(and(eq(mcqAttempts.userId, userId), isNotNull(mcqAttempts.correct)))
            .groupBy(mcqAttempts.resourceId, mcqAttempts.questionFingerprint),
          db
            .selectDistinctOn(
              [questionBankAttempts.resourceId, questionBankAttempts.itemFingerprint],
              {
                resourceId: questionBankAttempts.resourceId,
                fingerprint: questionBankAttempts.itemFingerprint,
                rating: questionBankAttempts.rating,
              },
            )
            .from(questionBankAttempts)
            .where(
              and(eq(questionBankAttempts.userId, userId), isNotNull(questionBankAttempts.rating)),
            )
            .orderBy(
              questionBankAttempts.resourceId,
              questionBankAttempts.itemFingerprint,
              sql`${questionBankAttempts.ratedAt} desc`,
            ),
          db
            .select({
              resourceId: studyGuideAnnotations.resourceId,
              sectionId: studyGuideAnnotations.sectionId,
            })
            .from(studyGuideAnnotations)
            .where(
              and(
                eq(studyGuideAnnotations.userId, userId),
                eq(studyGuideAnnotations.kind, "bookmark"),
              ),
            ),
          db
            .select({
              id: flashcards.id,
              front: flashcards.front,
              back: flashcards.back,
              deckId: flashcards.deckId,
              due: flashcards.due,
              state: flashcards.state,
              stability: flashcards.stability,
              difficulty: flashcards.difficulty,
              scheduledDays: flashcards.scheduledDays,
              learningSteps: flashcards.learningSteps,
              reps: flashcards.reps,
              lapses: flashcards.lapses,
              lastReview: flashcards.lastReview,
              ...courseColumns,
              lectureId: lectures.id,
              lectureNumber: lectures.number,
              lectureTitle: lectures.title,
              weekNumber: weeks.number,
            })
            .from(flashcards)
            .innerJoin(flashcardDecks, eq(flashcardDecks.id, flashcards.deckId))
            .innerJoin(courses, eq(courses.id, flashcardDecks.courseId))
            .leftJoin(lectures, eq(lectures.id, flashcardDecks.lectureId))
            .leftJoin(weeks, eq(weeks.id, lectures.weekId))
            .where(and(eq(flashcards.userId, userId), isNull(flashcards.deletedAt)))
            .orderBy(asc(courses.position), asc(flashcards.createdAt)),
          desiredRetentionOf(db, userId),
        ]);

      const answers = new Map(
        answerRows.map((row) => [`${row.resourceId}|${row.fingerprint}`, row]),
      );
      const recall = new Map(
        recallRows.map((row) => [
          `${row.resourceId}|${row.fingerprint}`,
          row.rating as RecallRating,
        ]),
      );
      const bookmarks = new Set(
        bookmarkRows.map((row) => `${row.resourceId}|${row.sectionId ?? ""}`),
      );

      type Place = {
        courseId: string;
        courseSlug: string;
        courseName: string;
        courseShortName: string;
        courseColor: string | null;
        lectureId: string | null;
        lectureNumber: number | null;
        lectureTitle: string | null;
        weekNumber: number | null;
      };
      const placeOf = (row: Place) => ({
        courseId: row.courseId,
        course: {
          slug: row.courseSlug,
          name: row.courseName,
          shortName: row.courseShortName,
          colorToken: row.courseColor,
        },
        lectureId: row.lectureId,
        lecture:
          row.lectureId && row.lectureNumber !== null && row.lectureTitle && row.weekNumber !== null
            ? {
                id: row.lectureId,
                number: row.lectureNumber,
                title: row.lectureTitle,
                weekNumber: row.weekNumber,
              }
            : null,
      });
      const derived = (title: string, text: string) => ({
        organSystems: classifyOrganSystems(`${title}\n${text}`),
        languages: detectLanguages(`${title}\n${text}`),
      });

      const items: CatalogueItem[] = [];
      for (const row of contentRows) {
        let content;
        try {
          content = validateContent(row.content);
        } catch {
          continue; // a file that no longer reads is left out, as in search
        }
        const kind = FORMAT_KIND[row.format as keyof typeof FORMAT_KIND];
        if (!kind) continue;
        const fingerprints = new Map<string, string>(
          content.format === "mcq-set"
            ? content.questions.map((question) => [question.key, question.fingerprint])
            : content.format === "question-bank"
              ? content.items.map((item) => [item.key, item.fingerprint])
              : [],
        );
        for (const entry of indexEntries(content)) {
          const key = `${row.resourceId}|${fingerprints.get(entry.anchor) ?? ""}`;
          const base = {
            id: `${kind}:${row.resourceId}:${entry.anchor}`,
            kind,
            title: entry.title,
            text: clip(entry.body),
            ...placeOf(row),
            ...derived(entry.title, entry.body),
          };
          if (kind === "study-guide") {
            items.push({
              ...base,
              difficulty: null,
              mastery: null,
              bookmarked: bookmarks.has(`${row.resourceId}|${entry.anchor}`),
              target: {
                kind: "study-guide",
                resourceId: row.resourceId,
                sectionId: entry.anchor,
                annotationId: null,
              },
            });
          } else if (kind === "mcq") {
            const stats = answers.get(key) ?? { answered: 0, correct: 0, lastCorrect: null };
            items.push({
              ...base,
              difficulty: difficultyOfAnswers(stats),
              mastery: masteryOfAnswers(stats),
              bookmarked: false,
              target: { kind: "mcq", resourceId: row.resourceId },
            });
          } else {
            const rating = recall.get(key) ?? null;
            items.push({
              ...base,
              difficulty: difficultyOfRecall(rating),
              mastery: masteryOfRecall(rating),
              bookmarked: false,
              target: { kind: "question-bank", resourceId: row.resourceId, itemKey: entry.anchor },
            });
          }
        }
      }

      for (const card of cardRows) {
        const state = memoryState(card, now, { desiredRetention });
        items.push({
          id: `flashcard:${card.id}`,
          kind: "flashcard",
          title: card.front.replace(/\s+/g, " ").trim(),
          text: clip(card.back),
          ...placeOf(card),
          ...derived(card.front, card.back),
          difficulty: difficultyOfCard(card),
          mastery: masteryOfCard({ ...card, retrievability: state.retrievability }),
          bookmarked: false,
          target: { kind: "flashcard", deckId: card.deckId },
        });
      }
      return items;
    },
  };
}
