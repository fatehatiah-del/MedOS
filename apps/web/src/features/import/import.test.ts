// @vitest-environment node
import {
  type Database,
  type DatabaseConnection,
  courses,
  createUserScope,
  flashcardDecks,
  lectures,
  semesters,
  users,
  weeks,
} from "@medos/database";
import { createTestDatabase } from "@medos/database/testing";
import { parseAnkiText, toAnkiText } from "@medos/export";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { validateBackup } from "./backup-schema";
import { chunked } from "./chunks";
import {
  MESSAGES,
  importDeckCards,
  restoreBackupCards,
  restoreBackupDecks,
  restoreBackupReviews,
} from "./logic";

/*
 * Export, check and restore end to end, as the settings page runs it: one
 * account's JSON export restored into another account with the same courses
 * (a new server, say), and an Anki export imported back into a deck. Invented
 * card text: structure only.
 */

let connection: DatabaseConnection;
let db: Database;
/** A second, empty server, for restoring a backup elsewhere. */
let elsewhere: DatabaseConnection;
let sequence = 0;

async function only<T>(rows: Promise<T[]>): Promise<T> {
  const [row] = await rows;
  if (row === undefined) throw new Error("expected a row");
  return row;
}

async function createAccount(on: Database = db) {
  const db = on;
  sequence += 1;
  const user = await only(
    db
      .insert(users)
      .values({ email: `imp-${sequence}@example.test`, displayName: "S" })
      .returning(),
  );
  const owned = { userId: user.id };
  const semester = await only(
    db
      .insert(semesters)
      .values({
        ...owned,
        slug: "2026-fall",
        name: "Fall 2026",
        label: "Semester 5",
        startsOn: "2026-09-28",
        endsOn: "2027-01-29",
      })
      .returning(),
  );
  const course = await only(
    db
      .insert(courses)
      .values({
        ...owned,
        semesterId: semester.id,
        slug: "pharmacology",
        name: "Pharmacology I",
        shortName: "Pharmacology",
      })
      .returning(),
  );
  const week = await only(
    db
      .insert(weeks)
      .values({ ...owned, courseId: course.id, number: 1 })
      .returning(),
  );
  const lecture = await only(
    db
      .insert(lectures)
      .values({ ...owned, courseId: course.id, weekId: week.id, number: 1, title: "Receptors" })
      .returning(),
  );
  return { user, course, lecture, scope: createUserScope(db, user.id) };
}

beforeAll(async () => {
  [connection, elsewhere] = await Promise.all([createTestDatabase(), createTestDatabase()]);
  db = connection.db;
});

afterAll(async () => {
  await Promise.all([connection.close(), elsewhere.close()]);
});

/** Restores a validated backup the way the settings page does: decks, then cards, then reviews. */
async function restoreAll(
  scope: ReturnType<typeof createUserScope>,
  text: string,
  limits = { cards: 2, reviews: 2 },
) {
  const checked = validateBackup(text);
  if (!checked.ok) throw new Error(JSON.stringify(checked.issues));
  const { decks, cards, reviews } = checked.snapshot.flashcards;
  const decksResult = await restoreBackupDecks(scope, decks);
  if (!decksResult.ok) throw new Error(decksResult.error);
  const totals = { created: 0, unchanged: 0, reviews: 0 };
  for (const batch of chunked(cards, limits.cards)) {
    const result = await restoreBackupCards(scope, {
      cards: batch,
      mapping: decksResult.value.mapping,
    });
    if (!result.ok) throw new Error(result.error);
    totals.created += result.value.created;
    totals.unchanged += result.value.unchanged;
  }
  for (const batch of chunked(reviews, limits.reviews)) {
    const result = await restoreBackupReviews(scope, batch);
    if (!result.ok) throw new Error(result.error);
    totals.reviews += result.value.created;
  }
  return { totals, summary: checked.summary };
}

describe("JSON backup → restore", () => {
  it("restores decks, cards, FSRS state and history on a new server", async () => {
    const source = await createAccount();
    const target = await createAccount(elsewhere.db);
    const lectureDeck = await source.scope.flashcards.decks.forLecture(source.lecture.id);
    const courseDeck = await source.scope.flashcards.decks.create(source.course.id, "Drug names");
    if (!lectureDeck || !courseDeck) throw new Error("no decks");
    const now = new Date();
    for (const [deckId, front] of [
      [lectureDeck.id, "Front one"],
      [lectureDeck.id, "Front two"],
      [courseDeck.id, "Front three"],
    ] as const) {
      const made = await source.scope.flashcards.cards.create(deckId, { front, back: "Back" });
      if (!made.ok) throw new Error("no card");
      await source.scope.flashcards.review.rate(made.card.id, "good", { now });
      await source.scope.flashcards.review.rate(made.card.id, "again", {
        now: new Date(now.getTime() + 60_000),
      });
    }

    const text = JSON.stringify(await source.scope.export.snapshot());
    const { totals, summary } = await restoreAll(target.scope, text);
    expect(summary).toMatchObject({ decks: 2, cards: 3, reviews: 6 });
    expect(totals).toEqual({ created: 3, unchanged: 0, reviews: 6 });

    const restored = await target.scope.export.snapshot();
    const view = (cards: typeof restored.flashcards.cards) =>
      cards
        .map((card) => ({ deck: card.deck, front: card.front, fsrs: card.fsrs }))
        .sort((a, b) => a.front.localeCompare(b.front));
    const original = JSON.parse(text) as typeof restored;
    expect(view(restored.flashcards.cards)).toEqual(view(original.flashcards.cards));
    expect(restored.flashcards.reviews).toHaveLength(6);
    // The lecture deck is the target's own lecture deck, in the target's course.
    const targetLectureDeck = await target.scope.flashcards.decks.forLecture(target.lecture.id);
    expect(await target.scope.flashcards.cards.list(targetLectureDeck!.id)).toHaveLength(2);

    // Restoring the same file again copies nothing.
    const again = await restoreAll(target.scope, text, { cards: 500, reviews: 2000 });
    expect(again.totals).toEqual({ created: 0, unchanged: 3, reviews: 0 });
  });

  it("refuses batches that do not pass the check", async () => {
    const { scope } = await createAccount();
    expect(await restoreBackupDecks(scope, [{ id: "x" }])).toEqual({
      ok: false,
      error: MESSAGES.backup,
    });
    expect(await restoreBackupCards(scope, { cards: [], mapping: {}, extra: true })).toEqual({
      ok: false,
      error: MESSAGES.backup,
    });
    expect(await restoreBackupReviews(scope, "nope")).toEqual({
      ok: false,
      error: MESSAGES.backup,
    });
  });
});

describe("Anki file → deck", () => {
  it("re-imports MedOS's own Anki export without duplicates, and adds cards from a CSV", async () => {
    const account = await createAccount();
    const deck = await only(
      db
        .insert(flashcardDecks)
        .values({ userId: account.user.id, courseId: account.course.id, name: "Imported" })
        .returning(),
    );
    const first = await importDeckCards(account.scope, {
      deckId: deck.id,
      cards: parseAnkiText("Front,Back\nAtropine,Muscarinic antagonist\n").cards.map(
        ({ front, back }) => ({ front, back }),
      ),
    });
    expect(first).toEqual({
      ok: true,
      value: { created: 2, updated: 0, unchanged: 0, skipped: 0 },
    });

    // Anki export of the deck, edited in Anki, imported back: the GUID updates the same card.
    const exported = await account.scope.export.snapshot();
    const edited = toAnkiText(exported).replace("Muscarinic antagonist", "Muscarinic blocker");
    const parsed = parseAnkiText(edited);
    expect(parsed.issues).toEqual([]);
    const second = await importDeckCards(account.scope, {
      deckId: deck.id,
      cards: parsed.cards.map(({ front, back, guid }) => ({ front, back, guid })),
    });
    expect(second).toEqual({
      ok: true,
      value: { created: 0, updated: 1, unchanged: 1, skipped: 0 },
    });
    const cards = await account.scope.flashcards.cards.list(deck.id);
    expect(cards.map((card) => card.back).sort()).toEqual(["Back", "Muscarinic blocker"]);
  });

  it("refuses the file's own fields the server does not take", async () => {
    const account = await createAccount();
    const deck = await account.scope.flashcards.decks.create(account.course.id, "Strict");
    const { cards } = parseAnkiText("q\ta");
    expect(await importDeckCards(account.scope, { deckId: deck!.id, cards })).toEqual({
      ok: false,
      error: MESSAGES.cards,
    });
  });

  it("refuses bad input, oversized batches and other users' decks", async () => {
    const owner = await createAccount();
    const stranger = await createAccount();
    const deck = await only(
      db
        .insert(flashcardDecks)
        .values({ userId: owner.user.id, courseId: owner.course.id, name: "Mine" })
        .returning(),
    );
    expect(await importDeckCards(owner.scope, { deckId: deck.id, cards: "x" })).toEqual({
      ok: false,
      error: MESSAGES.cards,
    });
    const tooMany = Array.from({ length: 501 }, (_, i) => ({ front: `f${i}`, back: "b" }));
    expect(await importDeckCards(owner.scope, { deckId: deck.id, cards: tooMany })).toEqual({
      ok: false,
      error: MESSAGES.cards,
    });
    expect(
      await importDeckCards(stranger.scope, {
        deckId: deck.id,
        cards: [{ front: "a", back: "b" }],
      }),
    ).toEqual({ ok: false, error: MESSAGES.deck });
  });
});
