import type { ExportCard, ExportCardReview, ExportDeck, ExportSource } from "@medos/export";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database, DatabaseConnection } from "../client";
import { flashcardDecks, flashcards, resources } from "../schema";
import {
  createCourse,
  createCourseForNewUser,
  createLecture,
  createWeek,
  first,
} from "../test-support";
import { createTestDatabase } from "../testing";

import { createUserScope } from "./user-scope";

/*
 * Importing and restoring flashcards at the trusted boundary: only into the
 * user's own decks and courses, safe to repeat, never losing newer progress,
 * and keeping courses apart.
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

async function createOwner() {
  const { user, semester, course } = await createCourseForNewUser(db);
  const other = await createCourse(db, semester, "pathology");
  const week = await createWeek(db, course, 2);
  const lecture = await createLecture(db, week, 3);
  const scope = createUserScope(db, user.id);
  const deck = first(
    await db
      .insert(flashcardDecks)
      .values({ userId: user.id, courseId: course.id, name: "Own deck" })
      .returning(),
  );
  return { user, semester, course, other, week, lecture, scope, deck };
}

type Owner = Awaited<ReturnType<typeof createOwner>>;

describe("importCards", () => {
  it("adds new cards, skips text already in the deck and updates cards by GUID", async () => {
    const owner = await createOwner();
    const made = await owner.scope.flashcards.cards.create(owner.deck.id, {
      front: "Existing",
      back: "Card",
    });
    if (!made.ok) throw new Error("no card");

    const result = await owner.scope.flashcardTransfer.importCards(owner.deck.id, [
      { front: "  New  ", back: "One\r\nTwo" },
      { front: "New", back: "One\nTwo" }, // same text again in the file
      { front: "Existing", back: "Card" },
      { front: "Existing edited", back: "Card", guid: made.card.id },
      { front: "", back: "empty front" },
      { front: "x".repeat(5001), back: "too long" },
    ]);
    expect(result).toEqual({ created: 1, updated: 1, unchanged: 2, skipped: 2 });

    const cards = await owner.scope.flashcards.cards.list(owner.deck.id);
    expect(cards.map((card) => [card.front, card.back, card.state, card.origin])).toEqual([
      ["Existing edited", "Card", "new", "manual"],
      ["New", "One\nTwo", "new", "manual"],
    ]);

    // Importing the same file again changes nothing.
    const again = await owner.scope.flashcardTransfer.importCards(owner.deck.id, [
      { front: "New", back: "One\nTwo" },
    ]);
    expect(again).toEqual({ created: 0, updated: 0, unchanged: 1, skipped: 0 });
  });

  it("refuses another user's deck and ignores GUIDs of cards elsewhere", async () => {
    const owner = await createOwner();
    const stranger = await createOwner();
    expect(
      await stranger.scope.flashcardTransfer.importCards(owner.deck.id, [
        { front: "a", back: "b" },
      ]),
    ).toBeNull();
    expect(await owner.scope.flashcardTransfer.importCards("not-an-id", [])).toBeNull();

    const theirs = await owner.scope.flashcards.cards.create(owner.deck.id, {
      front: "Theirs",
      back: "x",
    });
    if (!theirs.ok) throw new Error("no card");
    const result = await stranger.scope.flashcardTransfer.importCards(stranger.deck.id, [
      { front: "Overwrite?", back: "no", guid: theirs.card.id },
    ]);
    expect(result).toMatchObject({ created: 1, updated: 0 });
    const kept = await owner.scope.flashcards.cards.get(theirs.card.id);
    expect(kept?.front).toBe("Theirs");
  });
});

function sourceFor(owner: Owner, lecture: boolean): ExportSource {
  return {
    courseId: "99999999-9999-4999-8999-999999999999", // an id from another database
    course: owner.course.name,
    courseSlug: owner.course.slug,
    week: lecture ? 2 : null,
    lectureId: null,
    lecture: lecture ? 3 : null,
    lectureTitle: null,
    resourceId: null,
    resourceKind: null,
    file: null,
    fileContentHash: null,
  };
}

const ids = {
  lectureDeck: "aaaaaaaa-0000-4000-8000-000000000001",
  courseDeck: "aaaaaaaa-0000-4000-8000-000000000002",
  missingDeck: "aaaaaaaa-0000-4000-8000-000000000003",
};

function backupCard(deckId: string, id: string, overrides: Partial<ExportCard> = {}): ExportCard {
  return {
    id,
    deckId,
    deck: "deck",
    front: `Front ${id.slice(-2)}`,
    back: "Back",
    origin: "manual",
    sourceSection: null,
    sourceSectionId: null,
    sourceQuote: null,
    fsrs: {
      state: "review",
      due: "2026-12-30T08:00:00.000Z",
      stability: 12.5,
      difficulty: 5.1,
      scheduledDays: 12,
      learningSteps: 0,
      reps: 4,
      lapses: 1,
      lastReview: "2026-12-18T08:00:00.000Z",
    },
    deletedAt: null,
    createdAt: "2026-10-01T08:00:00.000Z",
    updatedAt: "2026-12-18T08:00:00.000Z",
    source: {
      courseId: "x",
      course: "c",
      courseSlug: "c",
      week: null,
      lectureId: null,
      lecture: null,
      lectureTitle: null,
      resourceId: null,
      resourceKind: null,
      file: null,
      fileContentHash: null,
    },
    ...overrides,
  };
}

function backupReview(cardId: string, id: string): ExportCardReview {
  return {
    id,
    cardId,
    rating: "good",
    reviewedAt: "2026-12-18T08:00:00.000Z",
    durationMs: 4000,
    stateBefore: "review",
    dueBefore: "2026-12-17T08:00:00.000Z",
    stateAfter: "review",
    dueAfter: "2026-12-30T08:00:00.000Z",
    stabilityAfter: 12.5,
    difficultyAfter: 5.1,
    scheduledDaysAfter: 12,
  };
}

describe("restore from a MedOS JSON backup", () => {
  it("maps decks to the user's own course and lecture by slug, week and number", async () => {
    const owner = await createOwner();
    const decks: ExportDeck[] = [
      {
        id: ids.lectureDeck,
        name: "Week 2 · Lecture",
        source: sourceFor(owner, true),
        createdAt: "2026-10-01T08:00:00.000Z",
      },
      {
        id: ids.courseDeck,
        name: "Own deck",
        source: sourceFor(owner, false),
        createdAt: "2026-10-01T08:00:00.000Z",
      },
      {
        id: ids.missingDeck,
        name: "Elsewhere",
        source: { ...sourceFor(owner, false), courseSlug: "no-such-course", course: "Nowhere" },
        createdAt: "2026-10-01T08:00:00.000Z",
      },
    ];
    const result = await owner.scope.flashcardTransfer.restoreDecks(decks);
    expect(result.created).toBe(1);
    expect(result.matched).toBe(1);
    expect(result.skipped).toEqual([
      expect.objectContaining({ id: ids.missingDeck, reason: expect.stringMatching(/Nowhere/) }),
    ]);
    // The course deck of the same name is reused; the lecture deck is the lecture's own.
    expect(result.mapping[ids.courseDeck]).toBe(owner.deck.id);
    const lectureDeck = await owner.scope.flashcards.decks.forLecture(owner.lecture.id);
    expect(result.mapping[ids.lectureDeck]).toBe(lectureDeck?.id);
    expect(lectureDeck?.id).toBe(ids.lectureDeck);

    // A second run finds the same decks.
    const again = await owner.scope.flashcardTransfer.restoreDecks(decks);
    expect(again.mapping).toEqual(result.mapping);
    expect(again.created).toBe(0);
  });

  it("restores cards with their schedule and history, safely when repeated", async () => {
    const owner = await createOwner();
    const { mapping } = await owner.scope.flashcardTransfer.restoreDecks([
      {
        id: ids.courseDeck,
        name: "Restored deck",
        source: sourceFor(owner, false),
        createdAt: "2026-10-01T08:00:00.000Z",
      },
    ]);
    const cardA = "bbbbbbbb-0000-4000-8000-0000000000a1";
    const cardB = "bbbbbbbb-0000-4000-8000-0000000000b2";
    const cards = [
      backupCard(ids.courseDeck, cardA),
      backupCard(ids.courseDeck, cardB, { deletedAt: "2026-12-01T08:00:00.000Z" }),
      backupCard(ids.missingDeck, "bbbbbbbb-0000-4000-8000-0000000000c3"),
      backupCard(ids.courseDeck, "bbbbbbbb-0000-4000-8000-0000000000d4", { front: " " }),
    ];
    const restored = await owner.scope.flashcardTransfer.restoreCards(cards, mapping);
    expect(restored).toEqual({ created: 2, updated: 0, unchanged: 0, skipped: 2, unlinked: 0 });

    const card = await owner.scope.flashcards.cards.get(cardA);
    expect(card).toMatchObject({
      state: "review",
      stability: 12.5,
      reps: 4,
      lapses: 1,
      deckId: mapping[ids.courseDeck],
    });
    expect(card?.due.toISOString()).toBe("2026-12-30T08:00:00.000Z");
    // The deleted card is restored as deleted, so its history still makes sense.
    expect(await owner.scope.flashcards.cards.get(cardB)).toBeNull();

    const reviews = await owner.scope.flashcardTransfer.restoreReviews([
      backupReview(cardA, "cccccccc-0000-4000-8000-000000000001"),
      backupReview(cardB, "cccccccc-0000-4000-8000-000000000002"),
      backupReview("dddddddd-0000-4000-8000-000000000001", "cccccccc-0000-4000-8000-000000000003"),
    ]);
    expect(reviews).toEqual({ created: 2, existing: 0, skipped: 1 });
    expect(await owner.scope.flashcards.review.history(cardA)).toHaveLength(1);

    // Repeating the whole restore changes nothing.
    expect(await owner.scope.flashcardTransfer.restoreCards(cards, mapping)).toMatchObject({
      created: 0,
      unchanged: 2,
    });
    expect(
      await owner.scope.flashcardTransfer.restoreReviews([
        backupReview(cardA, "cccccccc-0000-4000-8000-000000000001"),
      ]),
    ).toEqual({ created: 0, existing: 1, skipped: 0 });
  });

  it("keeps progress made after the backup, and takes a newer backup's version", async () => {
    const owner = await createOwner();
    const { mapping } = await owner.scope.flashcardTransfer.restoreDecks([
      {
        id: ids.courseDeck,
        name: "Own deck",
        source: sourceFor(owner, false),
        createdAt: "2026-10-01T08:00:00.000Z",
      },
    ]);
    const id = "eeeeeeee-0000-4000-8000-000000000001";
    await owner.scope.flashcardTransfer.restoreCards([backupCard(ids.courseDeck, id)], mapping);
    // The user reviews the card today: it is newer than the backup.
    await owner.scope.flashcards.review.rate(id, "again", { now: new Date() });
    const reviewed = await owner.scope.flashcards.cards.get(id);

    const older = await owner.scope.flashcardTransfer.restoreCards(
      [backupCard(ids.courseDeck, id, { front: "Old text" })],
      mapping,
    );
    expect(older).toMatchObject({ unchanged: 1, updated: 0 });
    expect(await owner.scope.flashcards.cards.get(id)).toMatchObject({
      front: reviewed?.front,
      state: reviewed?.state,
    });

    const newer = await owner.scope.flashcardTransfer.restoreCards(
      [
        backupCard(ids.courseDeck, id, {
          front: "Newer text",
          updatedAt: new Date(Date.now() + 60_000).toISOString(),
        }),
      ],
      mapping,
    );
    expect(newer).toMatchObject({ updated: 1 });
    expect((await owner.scope.flashcards.cards.get(id))?.front).toBe("Newer text");
  });

  it("never touches another user's cards or decks, whatever ids the file holds", async () => {
    const owner = await createOwner();
    const stranger = await createOwner();
    const theirs = await owner.scope.flashcards.cards.create(owner.deck.id, {
      front: "Owner's",
      back: "card",
    });
    if (!theirs.ok) throw new Error("no card");

    // The stranger's backup names the owner's deck id and card id.
    const { mapping } = await stranger.scope.flashcardTransfer.restoreDecks([
      {
        id: owner.deck.id,
        name: "Stolen",
        source: sourceFor(stranger, false),
        createdAt: "2026-10-01T08:00:00.000Z",
      },
    ]);
    expect(mapping[owner.deck.id]).not.toBe(owner.deck.id);
    const result = await stranger.scope.flashcardTransfer.restoreCards(
      [
        backupCard(owner.deck.id, theirs.card.id, {
          front: "Hijacked",
          updatedAt: "2030-01-01T00:00:00.000Z",
        }),
      ],
      { ...mapping, forged: owner.deck.id },
    );
    expect(result).toMatchObject({ created: 0, updated: 0, skipped: 1 });
    expect((await owner.scope.flashcards.cards.get(theirs.card.id))?.front).toBe("Owner's");

    // A forged mapping straight to the owner's deck is refused too.
    const forged = await stranger.scope.flashcardTransfer.restoreCards(
      [backupCard("forged", "ffffffff-0000-4000-8000-000000000001")],
      { forged: owner.deck.id },
    );
    expect(forged).toMatchObject({ created: 0, skipped: 1 });
    expect(
      await stranger.scope.flashcardTransfer.restoreReviews([
        backupReview(theirs.card.id, "ffffffff-0000-4000-8000-000000000002"),
      ]),
    ).toEqual({ created: 0, existing: 0, skipped: 1 });
  });

  it("relinks Study Guide cards to the guide by its content hash, or keeps them as manual", async () => {
    const owner = await createOwner();
    const hash = "ab".repeat(32);
    const guide = first(
      await db
        .insert(resources)
        .values({
          userId: owner.user.id,
          lectureId: owner.lecture.id,
          kind: "study-guide",
          originalFilename: "StudyGuide.docx",
          mimeType: "application/octet-stream",
          sizeBytes: 1,
          contentHash: hash,
          storageKey: `sha256/${hash}`,
          status: "parsed",
        })
        .returning(),
    );
    const { mapping } = await owner.scope.flashcardTransfer.restoreDecks([
      {
        id: ids.courseDeck,
        name: "Own deck",
        source: sourceFor(owner, false),
        createdAt: "2026-10-01T08:00:00.000Z",
      },
    ]);
    const fromGuide = (id: string, fileContentHash: string): ExportCard =>
      backupCard(ids.courseDeck, id, {
        origin: "study-guide",
        sourceSectionId: "1-alpha",
        sourceQuote: "Ligand binds receptor.",
        source: { ...backupCard(ids.courseDeck, id).source, fileContentHash },
      });
    const result = await owner.scope.flashcardTransfer.restoreCards(
      [
        fromGuide("abababab-0000-4000-8000-000000000001", hash),
        fromGuide("abababab-0000-4000-8000-000000000002", "cd".repeat(32)),
      ],
      mapping,
    );
    expect(result).toMatchObject({ created: 2, unlinked: 1 });
    const [linked] = await db
      .select()
      .from(flashcards)
      .where(eq(flashcards.id, "abababab-0000-4000-8000-000000000001"));
    expect(linked).toMatchObject({
      origin: "study-guide",
      sourceResourceId: guide.id,
      sourceSectionId: "1-alpha",
    });
    expect(
      (await owner.scope.flashcards.cards.get("abababab-0000-4000-8000-000000000002"))?.origin,
    ).toBe("manual");
  });
});
