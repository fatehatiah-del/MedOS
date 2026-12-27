// @vitest-environment node
import {
  type Database,
  type DatabaseConnection,
  courses,
  createUserScope,
  flashcardReviews,
  semesters,
  users,
} from "@medos/database";
import { createTestDatabase } from "@medos/database/testing";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { rateCard } from "@/features/flashcards/logic";

import { RESTORE_MESSAGES, deckState, restoreSnapshotBatch } from "./logic";
import { createSnapshot, diffSnapshot, readSnapshotText, restoreBatches } from "./snapshot";

/* A whole snapshot cycle against a real database: take, edit, restore. */

let connection: DatabaseConnection;
let db: Database;

async function only<T>(rows: Promise<T[]>): Promise<T> {
  const [row] = await rows;
  if (row === undefined) throw new Error("expected a row");
  return row;
}

let sequence = 0;
async function createOwner() {
  sequence += 1;
  const user = await only(
    db
      .insert(users)
      .values({ email: `snap-${sequence}@example.test`, displayName: "S" })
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
  const scope = createUserScope(db, user.id);
  const deck = await scope.flashcards.decks.create(course.id, "Snapshot deck");
  if (!deck) throw new Error("deck");
  return { user, course, deck, scope };
}

let a: Awaited<ReturnType<typeof createOwner>>;
let b: Awaited<ReturnType<typeof createOwner>>;

beforeAll(async () => {
  connection = await createTestDatabase();
  db = connection.db;
  a = await createOwner();
  b = await createOwner();
});

afterAll(async () => {
  await connection.close();
});

async function addCard(owner: typeof a, front: string, back: string) {
  const made = await owner.scope.flashcards.cards.create(owner.deck.id, { front, back });
  if (!made.ok) throw new Error("card");
  return made.card;
}

describe("restoring a deck snapshot", () => {
  it("puts back edited text and deleted cards, keeps new cards and review history", async () => {
    const kept = await addCard(a, "Front A", "Back A");
    const edited = await addCard(a, "Front B", "Back B");
    const deleted = await addCard(a, "Front C", "Back C");
    const rated = await rateCard(a.scope, { cardId: edited.id, rating: "good", durationMs: 1000 });
    expect(rated.ok).toBe(true);

    const before = await deckState(a.scope, a.deck.id);
    if (!before) throw new Error("state");
    const snapshot = await createSnapshot({
      deck: { id: a.deck.id, name: a.deck.name, course: a.course.slug },
      cards: before.cards,
      createdAt: new Date("2026-12-25T09:00:00Z"),
    });
    // The file survives a trip through JSON with its checksum.
    const file = await readSnapshotText(JSON.stringify(snapshot));
    expect(file.ok).toBe(true);

    await a.scope.flashcards.cards.update(edited.id, { front: "Front B changed", back: "Back B" });
    await a.scope.flashcards.cards.remove(deleted.id);
    const added = await addCard(a, "Front D", "Back D");

    const now = await deckState(a.scope, a.deck.id);
    if (!now) throw new Error("state");
    const diff = diffSnapshot(now.cards, snapshot);
    expect(diff.changed.map((entry) => entry.id)).toEqual([edited.id]);
    expect(diff.missing.map((card) => card.id)).toEqual([deleted.id]);
    expect(diff.added.map((card) => card.id)).toEqual([added.id]);
    expect(diff.unchanged).toBe(1);

    const [batch] = restoreBatches(
      diff.changed.map((entry) => entry.snapshot),
      diff.missing,
    );
    const result = await restoreSnapshotBatch(a.scope, {
      deckId: a.deck.id,
      expectedFingerprint: now.fingerprint,
      ...batch,
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.value.updated).toBe(1);
    expect(result.value.created).toBe(1);

    const after = await a.scope.flashcards.cards.list(a.deck.id);
    expect(after.map((card) => card.front)).toEqual(["Front A", "Front B", "Front D", "Front C"]);
    expect(result.value.fingerprint).toBe((await deckState(a.scope, a.deck.id))?.fingerprint);
    // The rewritten card keeps its schedule and history; the re-added one starts fresh.
    const restored = after.find((card) => card.id === edited.id);
    expect(restored?.reps).toBe(1);
    const reviews = await db
      .select()
      .from(flashcardReviews)
      .where(eq(flashcardReviews.cardId, edited.id));
    expect(reviews).toHaveLength(1);
    const readded = after.find((card) => card.front === "Front C");
    expect(readded?.id).not.toBe(deleted.id);
    expect(readded?.reps).toBe(0);
    expect(after.some((card) => card.id === kept.id)).toBe(true);
  });

  it("refuses a restore previewed against an older deck, changing nothing", async () => {
    const card = await addCard(a, "Stale front", "Stale back");
    const previewed = await deckState(a.scope, a.deck.id);
    if (!previewed) throw new Error("state");
    // Meanwhile, the deck changes (another tab, another device).
    await a.scope.flashcards.cards.update(card.id, {
      front: "Edited elsewhere",
      back: "Stale back",
    });

    const result = await restoreSnapshotBatch(a.scope, {
      deckId: a.deck.id,
      expectedFingerprint: previewed.fingerprint,
      restore: [{ id: card.id, front: "Stale front", back: "Stale back" }],
      recreate: [{ front: "New", back: "New" }],
    });
    expect(result).toEqual({ ok: false, error: RESTORE_MESSAGES.stale });
    const cards = await a.scope.flashcards.cards.list(a.deck.id);
    expect(cards.find((entry) => entry.id === card.id)?.front).toBe("Edited elsewhere");
    expect(cards.some((entry) => entry.front === "New")).toBe(false);
  });

  it("will not apply the same preview twice", async () => {
    const state = await deckState(a.scope, a.deck.id);
    if (!state) throw new Error("state");
    const input = {
      deckId: a.deck.id,
      expectedFingerprint: state.fingerprint,
      restore: [],
      recreate: [{ front: "Once", back: "Once" }],
    };
    expect((await restoreSnapshotBatch(a.scope, input)).ok).toBe(true);
    expect(await restoreSnapshotBatch(a.scope, input)).toEqual({
      ok: false,
      error: RESTORE_MESSAGES.stale,
    });
  });

  it("treats another user's deck and cards as not found", async () => {
    const theirs = await addCard(b, "Their front", "Their back");
    const mine = await deckState(a.scope, a.deck.id);
    if (!mine) throw new Error("state");
    expect(await deckState(a.scope, b.deck.id)).toBeNull();
    expect(
      await restoreSnapshotBatch(a.scope, {
        deckId: b.deck.id,
        expectedFingerprint: mine.fingerprint,
        restore: [],
        recreate: [{ front: "X", back: "Y" }],
      }),
    ).toEqual({ ok: false, error: RESTORE_MESSAGES.notFound });
    // Naming their card while restoring into my deck is refused whole.
    expect(
      await restoreSnapshotBatch(a.scope, {
        deckId: a.deck.id,
        expectedFingerprint: mine.fingerprint,
        restore: [{ id: theirs.id, front: "Taken", back: "Over" }],
        recreate: [{ front: "Not", back: "Added" }],
      }),
    ).toEqual({ ok: false, error: RESTORE_MESSAGES.invalid });
    expect((await b.scope.flashcards.cards.get(theirs.id))?.front).toBe("Their front");
    expect((await deckState(a.scope, a.deck.id))?.fingerprint).toBe(mine.fingerprint);
  });

  it("rejects malformed input", async () => {
    const state = await deckState(a.scope, a.deck.id);
    if (!state) throw new Error("state");
    const base = { deckId: a.deck.id, expectedFingerprint: state.fingerprint, restore: [] };
    const invalid = { ok: false, error: RESTORE_MESSAGES.invalid };
    expect(await restoreSnapshotBatch(a.scope, null)).toEqual(invalid);
    expect(await restoreSnapshotBatch(a.scope, { ...base, deckId: "x", recreate: [] })).toEqual(
      invalid,
    );
    expect(
      await restoreSnapshotBatch(a.scope, { ...base, expectedFingerprint: "abc", recreate: [] }),
    ).toEqual(invalid);
    expect(
      await restoreSnapshotBatch(a.scope, { ...base, recreate: [{ front: "  ", back: "B" }] }),
    ).toEqual(invalid);
    expect(
      await restoreSnapshotBatch(a.scope, {
        ...base,
        recreate: Array.from({ length: 201 }, () => ({ front: "F", back: "B" })),
      }),
    ).toEqual(invalid);
    const card = (await a.scope.flashcards.cards.list(a.deck.id))[0]!;
    expect(
      await restoreSnapshotBatch(a.scope, {
        ...base,
        restore: [
          { id: card.id, front: "1", back: "1" },
          { id: card.id, front: "2", back: "2" },
        ],
        recreate: [],
      }),
    ).toEqual(invalid);
    expect((await deckState(a.scope, a.deck.id))?.fingerprint).toBe(state.fingerprint);
  });
});
