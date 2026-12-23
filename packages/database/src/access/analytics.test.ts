import type { McqSet } from "@medos/parsers/model";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database, DatabaseConnection } from "../client";
import { flashcardDecks, resourceContents, resources } from "../schema";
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
 * The analytics dashboard's data at the trusted boundary: it reads only the
 * user's own reviews, answers and cards, keeps courses apart, and leaves new
 * cards out of the forecast.
 */

let connection: DatabaseConnection;
let db: Database;
let sequence = 0;

const text = (value: string) => [{ type: "text" as const, text: value }];

/* Invented questions: structure only. The correct option is always the second. */
const set: McqSet = {
  format: "mcq-set",
  title: "Synthetic quiz",
  subtitle: null,
  questions: [1, 2, 3].map((number) => ({
    key: `q${number}`,
    number,
    fingerprint: `${number}`.repeat(16),
    stem: text(`Question ${number}`),
    options: ["A", "B"].map((label) => ({ label, text: text(label), explanation: null })),
    answer: { status: "resolved" as const, optionIndex: 1 },
    explanation: null,
    topic: number <= 2 ? "Heart failure" : "Pharmacokinetics",
    questionType: "mechanism",
    sourceRef: null,
    image: null,
    revealImage: null,
  })),
};

async function createOwner() {
  sequence += 1;
  const { user, semester, course } = await createCourseForNewUser(db);
  const other = await createCourse(db, semester, "pathology");
  const lecture = await createLecture(db, await createWeek(db, course, 1), 1);
  const hash = `a${sequence}`.repeat(64).slice(0, 64);
  const quiz = first(
    await db
      .insert(resources)
      .values({
        userId: user.id,
        lectureId: lecture.id,
        kind: "mcq",
        originalFilename: "Quiz.html",
        mimeType: "text/html",
        sizeBytes: 1,
        contentHash: hash,
        storageKey: `sha256/${hash}`,
        status: "parsed",
      })
      .returning(),
  );
  await db.insert(resourceContents).values({
    userId: user.id,
    resourceId: quiz.id,
    format: "mcq-set",
    parser: "html-mcq",
    parserVersion: 1,
    sourceContentHash: hash,
    content: set,
    extractedAt: new Date(),
  });
  const scope = createUserScope(db, user.id);
  const deck = first(
    await db
      .insert(flashcardDecks)
      .values({ userId: user.id, courseId: course.id, name: "Cardio" })
      .returning(),
  );
  const otherDeck = first(
    await db
      .insert(flashcardDecks)
      .values({ userId: user.id, courseId: other.id, name: "Other" })
      .returning(),
  );
  return { user, course, other, quiz, scope, deck, otherDeck };
}

beforeAll(async () => {
  connection = await createTestDatabase();
  db = connection.db;
});

afterAll(async () => {
  await connection.close();
});

describe("analytics.study", () => {
  it("is empty, not zero, without activity", async () => {
    const { scope, course } = await createOwner();
    const analytics = await scope.analytics.study({ courseId: course.id });
    expect(analytics).not.toBeNull();
    expect(analytics!.flashcardAccuracy.all).toEqual({ total: 0, success: 0, share: null });
    expect(analytics!.mcqAccuracy.last7.share).toBeNull();
    expect(analytics!.streak.current).toBe(0);
    expect(analytics!.forecast.total).toBe(0);
    expect(analytics!.mastery).toEqual([]);
  });

  it("measures reviews, answers, topics and due cards, one course at a time", async () => {
    const owner = await createOwner();
    const { scope } = owner;
    const now = new Date();

    // MCQ: Heart failure 1 of 2 correct, Pharmacokinetics 1 of 1.
    const session = await scope.mcq.sessions.start(owner.quiz.id, {
      mode: "learn",
      keys: ["q1", "q2", "q3"],
      shuffled: false,
      timeLimitSeconds: null,
    });
    if (!session) throw new Error("no session");
    for (const [key, optionIndex] of [
      ["q1", 1],
      ["q2", 0],
      ["q3", 1],
    ] as const) {
      await scope.mcq.sessions.answer(session.id, { key, optionIndex, timeMs: 1000 });
    }

    // Flashcards: one card rated Good, one rated Again, one left new; one in another course.
    const cards = [];
    for (const front of ["A", "B", "C"]) {
      const made = await scope.flashcards.cards.create(owner.deck.id, { front, back: "x" });
      if (!made.ok) throw new Error("no card");
      cards.push(made.card);
    }
    const elsewhere = await scope.flashcards.cards.create(owner.otherDeck.id, {
      front: "D",
      back: "x",
    });
    if (!elsewhere.ok) throw new Error("no card");
    await scope.flashcards.review.rate(cards[0]!.id, "good", { now });
    await scope.flashcards.review.rate(cards[1]!.id, "again", { now });
    await scope.flashcards.review.rate(elsewhere.card.id, "again", { now });

    // Measured from after every answer was recorded.
    const later = new Date(Date.now() + 1000);
    const course = await scope.analytics.study({ courseId: owner.course.id, now: later });
    expect(course!.flashcardAccuracy.last7).toEqual({ total: 2, success: 1, share: 50 });
    expect(course!.mcqAccuracy.all).toEqual({ total: 3, success: 2, share: 67 });
    expect(course!.streak).toMatchObject({ current: 1, studiedToday: true });
    // Two introduced cards are scheduled; the new one is not forecast.
    expect(course!.forecast.total).toBe(2);
    expect(course!.mastery.map((system) => system.system)).toEqual([
      "Cardiovascular",
      "General and unclassified",
    ]);
    expect(course!.mastery[0]!.topics[0]).toMatchObject({
      topic: "Heart failure",
      answered: 2,
      correct: 1,
      band: "too-few",
    });

    const other = await scope.analytics.study({ courseId: owner.other.id, now: later });
    expect(other!.flashcardAccuracy.all.total).toBe(1);
    expect(other!.mcqAccuracy.all.total).toBe(0);
    expect(other!.forecast.total).toBe(1);

    const all = await scope.analytics.study({ now: later });
    expect(all!.flashcardAccuracy.all.total).toBe(3);
    expect(all!.forecast.total).toBe(3);

    // Deleted cards leave the forecast but keep their reviews.
    await scope.flashcards.cards.remove(cards[0]!.id);
    const afterDelete = await scope.analytics.study({ courseId: owner.course.id, now: later });
    expect(afterDelete!.forecast.total).toBe(1);
    expect(afterDelete!.flashcardAccuracy.all.total).toBe(2);
  });

  it("never reads another user's data or course", async () => {
    const owner = await createOwner();
    const stranger = await createOwner();
    await owner.scope.flashcards.cards.create(owner.deck.id, { front: "A", back: "x" });
    expect(await stranger.scope.analytics.study({ courseId: owner.course.id })).toBeNull();
    expect(await stranger.scope.analytics.study({ courseId: "not-an-id" })).toBeNull();
    const own = await stranger.scope.analytics.study();
    expect(own!.flashcardAccuracy.all.total).toBe(0);
    expect(own!.forecast.total).toBe(0);
  });
});
