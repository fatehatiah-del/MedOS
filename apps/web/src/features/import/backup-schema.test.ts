// @vitest-environment node
import { EXPORT_FORMAT, EXPORT_SCHEMA_VERSION, type ExportSnapshot } from "@medos/export";
import { describe, expect, it } from "vitest";

import { cardsChunk, validateBackup } from "./backup-schema";
import { chunked } from "./chunks";

/* Invented content: structure only. */
const COURSE = "11111111-1111-4111-8111-111111111111";
const DECK = "22222222-2222-4222-8222-222222222222";
const CARD = "33333333-3333-4333-8333-333333333333";
const REVIEW = "44444444-4444-4444-8444-444444444444";
const SESSION = "55555555-5555-4555-8555-555555555555";
const AT = "2026-12-20T08:00:00.000Z";

const source = {
  courseId: COURSE,
  course: "Pharmacology I",
  courseSlug: "pharmacology",
  week: 1,
  lectureId: null,
  lecture: 1,
  lectureTitle: "Receptors",
  resourceId: null,
  resourceKind: null,
  file: null,
  fileContentHash: null,
};

function snapshot(): ExportSnapshot {
  return {
    format: EXPORT_FORMAT,
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: AT,
    generator: "MedOS",
    user: { email: "student@example.test", displayName: "Student" },
    semesters: [],
    courses: [],
    annotations: [],
    flashcards: {
      decks: [{ id: DECK, name: "Week 1 · Receptors", source, createdAt: AT }],
      cards: [
        {
          id: CARD,
          deckId: DECK,
          deck: "Week 1 · Receptors",
          front: "Front",
          back: "Back",
          origin: "manual",
          sourceSection: null,
          sourceSectionId: null,
          sourceQuote: null,
          fsrs: {
            state: "review",
            due: AT,
            stability: 3.2,
            difficulty: 5.5,
            scheduledDays: 3,
            learningSteps: 0,
            reps: 2,
            lapses: 0,
            lastReview: AT,
          },
          deletedAt: null,
          createdAt: AT,
          updatedAt: AT,
          source,
        },
      ],
      reviews: [
        {
          id: REVIEW,
          cardId: CARD,
          rating: "good",
          reviewedAt: AT,
          durationMs: 3000,
          stateBefore: "learning",
          dueBefore: AT,
          stateAfter: "review",
          dueAfter: AT,
          stabilityAfter: 3.2,
          difficultyAfter: 5.5,
          scheduledDaysAfter: 3,
        },
      ],
    },
    mcq: { sessions: [], attempts: [] },
    questionBank: { attempts: [] },
    reviewLater: [],
    progress: { studyGuides: [], originalLectures: [] },
    studySessions: [],
    calendar: [],
    planner: { availability: { weekdayMinutes: 150, weekendMinutes: 240 }, days: [] },
    difficultConcepts: [],
    notebooks: [
      {
        id: SESSION,
        text: "notes",
        document: { type: "doc" },
        revision: 1,
        createdAt: AT,
        updatedAt: AT,
        source,
      },
    ],
  };
}

const check = (value: unknown) => validateBackup(JSON.stringify(value));

describe("validateBackup", () => {
  it("accepts a complete backup and summarises what it will restore", () => {
    const result = check(snapshot());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.summary).toEqual({
      exportedAt: AT,
      courses: 0,
      decks: 1,
      cards: 1,
      reviews: 1,
      notRestored: [{ label: "Lecture notebooks", count: 1 }],
    });
  });

  it("tolerates a byte order mark", () => {
    expect(validateBackup(`\uFEFF${JSON.stringify(snapshot())}`).ok).toBe(true);
  });

  it("rejects text that is not JSON, or JSON that is not a MedOS export", () => {
    expect(validateBackup("{not json")).toMatchObject({
      ok: false,
      issues: [{ path: "", message: expect.stringMatching(/not a JSON file/) }],
    });
    expect(check({ format: "anki" })).toMatchObject({
      ok: false,
      issues: [{ path: "format" }],
    });
    expect(check([1, 2])).toMatchObject({ ok: false });
  });

  it("names the version it cannot read", () => {
    expect(check({ ...snapshot(), schemaVersion: 2 })).toMatchObject({
      ok: false,
      issues: [{ path: "schemaVersion", message: expect.stringMatching(/version 2/) }],
    });
  });

  it("rejects a wrong type, a missing field or an unknown field, with its path", () => {
    const wrongType = snapshot();
    (wrongType.flashcards.cards[0]!.fsrs as { due: unknown }).due = "next Tuesday";
    expect(check(wrongType)).toMatchObject({
      ok: false,
      issues: [{ path: "flashcards.cards.0.fsrs.due" }],
    });

    const missing = snapshot() as unknown as Record<string, unknown>;
    delete missing.planner;
    expect(check(missing)).toMatchObject({ ok: false, issues: [{ path: "planner" }] });

    const unknown = snapshot();
    (unknown.flashcards.decks[0] as unknown as Record<string, unknown>).colour = "red";
    expect(check(unknown)).toMatchObject({ ok: false, issues: [{ path: "flashcards.decks.0" }] });

    const negative = snapshot();
    negative.flashcards.cards[0]!.fsrs.reps = -1;
    expect(check(negative).ok).toBe(false);

    const badState = snapshot();
    (badState.flashcards.reviews[0] as { stateAfter: string }).stateAfter = "mastered";
    expect(check(badState).ok).toBe(false);
  });

  it("rejects broken references and repeated ids", () => {
    const orphan = snapshot();
    orphan.flashcards.cards[0]!.deckId = "66666666-6666-4666-8666-666666666666";
    expect(check(orphan)).toMatchObject({
      ok: false,
      issues: [{ path: "flashcards.cards.0.deckId", message: expect.stringMatching(/deck/) }],
    });

    const lostReview = snapshot();
    lostReview.flashcards.reviews[0]!.cardId = "66666666-6666-4666-8666-666666666666";
    expect(check(lostReview)).toMatchObject({
      ok: false,
      issues: [{ path: "flashcards.reviews.0.cardId" }],
    });

    const twice = snapshot();
    twice.flashcards.decks.push({ ...twice.flashcards.decks[0]! });
    expect(check(twice)).toMatchObject({
      ok: false,
      issues: [{ path: "flashcards.decks.1.id", message: expect.stringMatching(/twice/) }],
    });

    const strayAnswer = snapshot();
    strayAnswer.mcq.attempts.push({
      id: REVIEW,
      sessionId: SESSION,
      mode: "learn",
      questionKey: "q1",
      questionFingerprint: "f",
      question: null,
      selectedOption: "B",
      correct: true,
      flagged: false,
      timeSpentMs: 1000,
      attemptNumber: 1,
      answeredAt: AT,
      source,
    });
    expect(check(strayAnswer)).toMatchObject({
      ok: false,
      issues: [{ path: "mcq.attempts.0.sessionId" }],
    });
  });

  it("lists at most 25 problems, then says how many more", () => {
    const many = snapshot();
    many.flashcards.cards = Array.from({ length: 40 }, (_, index) => ({
      ...many.flashcards.cards[0]!,
      id: `${String(index).padStart(8, "0")}-0000-4000-8000-000000000000`,
      front: 7 as unknown as string,
    }));
    const result = check(many);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues).toHaveLength(26);
    expect(result.issues[25]!.message).toBe("…and 15 more problems.");
  });

  it("refuses a file over 50 MB without parsing it", () => {
    const result = validateBackup(" ".repeat(50 * 1024 * 1024 + 1));
    expect(result).toMatchObject({
      ok: false,
      issues: [{ message: expect.stringMatching(/50 MB/) }],
    });
  });
});

describe("cardsChunk", () => {
  it("checks the batches the browser sends, mapping included", () => {
    const { cards } = snapshot().flashcards;
    expect(cardsChunk.safeParse({ cards, mapping: { [DECK]: DECK } }).success).toBe(true);
    expect(cardsChunk.safeParse({ cards, mapping: { nope: DECK } }).success).toBe(false);
    expect(cardsChunk.safeParse({ cards, mapping: {}, extra: 1 }).success).toBe(false);
    const tooMany = Array.from({ length: 501 }, () => cards[0]!);
    expect(cardsChunk.safeParse({ cards: tooMany, mapping: {} }).success).toBe(false);
  });
});

describe("chunked", () => {
  it("splits by count and by size, never splitting or losing an item", () => {
    expect(chunked([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunked([], 10)).toEqual([]);
    const big = ["a".repeat(400), "b".repeat(400), "c".repeat(400)];
    expect(chunked(big, 100, 1000).map((batch) => batch.length)).toEqual([2, 1]);
    // An item larger than the size limit still travels, alone.
    expect(chunked(["x".repeat(2000), "y"], 100, 1000)).toEqual([["x".repeat(2000)], ["y"]]);
  });
});
