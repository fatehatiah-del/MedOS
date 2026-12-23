import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database, DatabaseConnection } from "../client";
import { flashcardDecks } from "../schema";
import { createCourseForNewUser, first } from "../test-support";
import { createTestDatabase } from "../testing";

import { UNDO_WINDOW_MS } from "./flashcards";
import { createUserScope } from "./user-scope";

/*
 * Undoing a rating: the card returns exactly to its schedule before the
 * rating, the review is removed, and only the latest, recent rating of the
 * user's own card can be undone.
 */

let connection: DatabaseConnection;
let db: Database;

beforeAll(async () => {
  connection = await createTestDatabase();
  db = connection.db;
});

afterAll(async () => {
  await connection.close();
});

async function cardOfNewUser() {
  const { user, course } = await createCourseForNewUser(db);
  const scope = createUserScope(db, user.id);
  const deck = first(
    await db
      .insert(flashcardDecks)
      .values({ userId: user.id, courseId: course.id, name: "Deck" })
      .returning(),
  );
  const made = await scope.flashcards.cards.create(deck.id, { front: "Q", back: "A" });
  if (!made.ok) throw new Error("no card");
  return { scope, card: made.card };
}

const schedule = (card: {
  due: Date;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: string;
  lastReview: Date | null;
}) => ({
  due: card.due.toISOString(),
  stability: card.stability,
  difficulty: card.difficulty,
  scheduledDays: card.scheduledDays,
  learningSteps: card.learningSteps,
  reps: card.reps,
  lapses: card.lapses,
  state: card.state,
  lastReview: card.lastReview?.toISOString() ?? null,
});

describe("review.undo", () => {
  it("returns a new card to new and removes the review", async () => {
    const { scope, card } = await cardOfNewUser();
    const now = new Date();
    const rated = await scope.flashcards.review.rate(card.id, "good", { now });
    expect(rated?.card.state).not.toBe("new");

    const undone = await scope.flashcards.review.undo(rated!.review.id, { now });
    expect(undone.ok).toBe(true);
    if (!undone.ok) return;
    expect(schedule(undone.card)).toEqual(schedule(card));
    expect(await scope.flashcards.review.history(card.id)).toEqual([]);
  });

  it("restores the exact schedule after several reviews, one rating at a time", async () => {
    const { scope, card } = await cardOfNewUser();
    const start = Date.now() - 50 * 60_000;
    const at = (minutes: number) => new Date(start + minutes * 60_000);
    const states = [schedule(card)];
    const reviewIds: string[] = [];
    for (const [index, rating] of (["good", "again", "good", "easy"] as const).entries()) {
      const rated = await scope.flashcards.review.rate(card.id, rating, { now: at(index * 10) });
      states.push(schedule(rated!.card));
      reviewIds.push(rated!.review.id);
    }
    // Undo the last two ratings in turn.
    for (const step of [3, 2]) {
      const undone = await scope.flashcards.review.undo(reviewIds[step]!, { now: at(45) });
      expect(undone.ok).toBe(true);
      if (undone.ok) expect(schedule(undone.card)).toEqual(states[step]);
    }
    expect(await scope.flashcards.review.history(card.id)).toHaveLength(2);
    // The card goes on as if those ratings were never given.
    const redo = await scope.flashcards.review.rate(card.id, "easy", { now: at(46) });
    expect(redo?.review.stateBefore).toBe(states[2]!.state);
  });

  it("only undoes the card's latest rating", async () => {
    const { scope, card } = await cardOfNewUser();
    const first = await scope.flashcards.review.rate(card.id, "good");
    await scope.flashcards.review.rate(card.id, "good", { now: new Date(Date.now() + 1000) });
    expect(await scope.flashcards.review.undo(first!.review.id)).toEqual({
      ok: false,
      reason: "not-latest",
    });
  });

  it("refuses ratings older than the undo window", async () => {
    const { scope, card } = await cardOfNewUser();
    const rated = await scope.flashcards.review.rate(card.id, "good");
    const later = new Date(rated!.review.createdAt.getTime() + UNDO_WINDOW_MS + 1000);
    expect(await scope.flashcards.review.undo(rated!.review.id, { now: later })).toEqual({
      ok: false,
      reason: "expired",
    });
  });

  it("changes nothing when the card's history does not explain its schedule", async () => {
    const { scope, card } = await cardOfNewUser();
    const rated = await scope.flashcards.review.rate(card.id, "good");
    // Edit the schedule behind the history's back (as a restore of only some reviews might).
    const { flashcards } = await import("../schema");
    const { eq } = await import("drizzle-orm");
    await db.update(flashcards).set({ stability: 99 }).where(eq(flashcards.id, card.id));
    expect(await scope.flashcards.review.undo(rated!.review.id)).toEqual({
      ok: false,
      reason: "history-mismatch",
    });
    expect(await scope.flashcards.review.history(card.id)).toHaveLength(1);
  });

  it("never undoes another user's rating", async () => {
    const owner = await cardOfNewUser();
    const stranger = await cardOfNewUser();
    const rated = await owner.scope.flashcards.review.rate(owner.card.id, "good");
    expect(await stranger.scope.flashcards.review.undo(rated!.review.id)).toEqual({
      ok: false,
      reason: "not-found",
    });
    expect(await stranger.scope.flashcards.review.undo("not-an-id")).toEqual({
      ok: false,
      reason: "not-found",
    });
    expect(await owner.scope.flashcards.review.history(owner.card.id)).toHaveLength(1);
  });

  it("does not undo ratings of a deleted card", async () => {
    const { scope, card } = await cardOfNewUser();
    const rated = await scope.flashcards.review.rate(card.id, "good");
    await scope.flashcards.cards.remove(card.id);
    expect(await scope.flashcards.review.undo(rated!.review.id)).toEqual({
      ok: false,
      reason: "not-found",
    });
  });
});
