// @vitest-environment node
import {
  type Database,
  type DatabaseConnection,
  courses,
  createUserScope,
  semesters,
  users,
} from "@medos/database";
import { createTestDatabase } from "@medos/database/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { MESSAGES, createCard, createDeck, rateCard, undoRating } from "./logic";

/* Undoing a rating as the keyboard review calls it: untrusted input, the user's scope. */

let connection: DatabaseConnection;
let db: Database;
let sequence = 0;

beforeAll(async () => {
  connection = await createTestDatabase();
  db = connection.db;
});

afterAll(async () => {
  await connection.close();
});

async function cardOfNewUser() {
  sequence += 1;
  const [user] = await db
    .insert(users)
    .values({ email: `undo-${sequence}@example.test`, displayName: "U" })
    .returning();
  const [semester] = await db
    .insert(semesters)
    .values({
      userId: user!.id,
      slug: "2026-fall",
      name: "Fall 2026",
      label: "Semester 5",
      startsOn: "2026-09-28",
      endsOn: "2027-01-29",
    })
    .returning();
  const [course] = await db
    .insert(courses)
    .values({
      userId: user!.id,
      semesterId: semester!.id,
      slug: "pharmacology",
      name: "Pharmacology I",
      shortName: "Pharmacology",
    })
    .returning();
  const scope = createUserScope(db, user!.id);
  const deck = await createDeck(scope, { courseId: course!.id, name: "Deck" });
  if (!deck.ok) throw new Error("no deck");
  const card = await createCard(scope, { deckId: deck.value.deckId, front: "Q", back: "A" });
  if (!card.ok) throw new Error("no card");
  return { scope, cardId: card.value.cardId };
}

describe("undoRating", () => {
  it("takes back the rating that rateCard reports", async () => {
    const { scope, cardId } = await cardOfNewUser();
    const rated = await rateCard(scope, { cardId, rating: "good", durationMs: 1000 });
    if (!rated.ok) throw new Error(rated.error);
    expect(rated.value.reviewId).toMatch(/^[0-9a-f-]{36}$/);

    expect(await undoRating(scope, { reviewId: rated.value.reviewId })).toEqual({
      ok: true,
      value: { cardId, state: "new" },
    });
    // Once undone, there is nothing left to undo.
    expect(await undoRating(scope, { reviewId: rated.value.reviewId })).toEqual({
      ok: false,
      error: MESSAGES.undoGone,
    });
  });

  it("explains why a rating cannot be undone", async () => {
    const { scope, cardId } = await cardOfNewUser();
    const first = await rateCard(scope, { cardId, rating: "good", durationMs: 0 });
    const second = await rateCard(
      scope,
      { cardId, rating: "good", durationMs: 0 },
      new Date(Date.now() + 1000),
    );
    if (!first.ok || !second.ok) throw new Error("not rated");
    expect(await undoRating(scope, { reviewId: first.value.reviewId })).toEqual({
      ok: false,
      error: MESSAGES.undoLater,
    });
    expect(
      await undoRating(
        scope,
        { reviewId: second.value.reviewId },
        new Date(Date.now() + 2 * 3_600_000),
      ),
    ).toEqual({ ok: false, error: MESSAGES.undoExpired });
  });

  it("refuses input that is not a review id, and other users' ratings", async () => {
    const owner = await cardOfNewUser();
    const stranger = await cardOfNewUser();
    const rated = await rateCard(owner.scope, {
      cardId: owner.cardId,
      rating: "easy",
      durationMs: 0,
    });
    if (!rated.ok) throw new Error(rated.error);
    expect(await undoRating(stranger.scope, { reviewId: rated.value.reviewId })).toEqual({
      ok: false,
      error: MESSAGES.undoGone,
    });
    expect(await undoRating(owner.scope, { reviewId: "x" })).toEqual({
      ok: false,
      error: MESSAGES.undoGone,
    });
    expect(await undoRating(owner.scope, null)).toEqual({ ok: false, error: MESSAGES.undoGone });
  });
});
