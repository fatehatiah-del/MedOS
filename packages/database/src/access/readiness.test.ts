import type { McqSet } from "@medos/parsers/model";
import { activityHeatmap, readinessOf } from "@medos/study-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database, DatabaseConnection } from "../client";
import {
  flashcardDecks,
  flashcards,
  lectureProgress,
  questionBankAttempts,
  resourceContents,
  resources,
} from "../schema";
import { createCourseForNewUser, createLecture, createWeek, first } from "../test-support";
import { createTestDatabase } from "../testing";

import { createUserScope } from "./user-scope";

/*
 * The readiness dashboard's data: real counts per course, every graded event
 * in the window with its course, and nothing from another user.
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
    topic: number === 1 ? "Cardiac receptors" : "Kinetics",
    questionType: "mechanism",
    sourceRef: null,
    image: null,
    revealImage: null,
  })),
};

async function createOwner() {
  sequence += 1;
  const { user, course } = await createCourseForNewUser(db);
  const week = await createWeek(db, course, 1);
  const lecture = await createLecture(db, week, 1);
  const second = await createLecture(db, week, 2);
  const hash = String(sequence).repeat(64).slice(0, 64);
  const resource = (kind: "mcq" | "question-bank", suffix: string) => ({
    userId: user.id,
    lectureId: lecture.id,
    kind,
    originalFilename: `File-${suffix}`,
    mimeType: "text/html",
    sizeBytes: 1,
    contentHash: `${hash.slice(0, 63)}${suffix}`,
    storageKey: `sha256/${hash.slice(0, 63)}${suffix}`,
    status: "parsed" as const,
  });
  const quiz = first(await db.insert(resources).values(resource("mcq", "a")).returning());
  const bank = first(await db.insert(resources).values(resource("question-bank", "b")).returning());
  await db.insert(resourceContents).values({
    userId: user.id,
    resourceId: quiz.id,
    format: "mcq-set",
    parser: "html-mcq",
    parserVersion: 1,
    sourceContentHash: quiz.contentHash,
    content: set,
    extractedAt: new Date(),
  });
  return { user, course, lecture, second, quiz, bank, scope: createUserScope(db, user.id) };
}

beforeAll(async () => {
  connection = await createTestDatabase();
  db = connection.db;
});

afterAll(async () => {
  await connection.close();
});

describe("readiness overview", () => {
  it("reports empty courses as zero counts and no events", async () => {
    const { scope, course } = await createOwner();
    const data = await scope.readiness.overview(new Date());
    expect(data.events).toEqual([]);
    expect(data.questions).toEqual([]);
    expect(data.courses).toEqual([
      expect.objectContaining({
        id: course.id,
        lectures: 2,
        completedLectures: 0,
        mcqAnswered: 0,
        reviews30: 0,
        recallRated: 0,
        reviewedCards: 0,
      }),
    ]);
    const readiness = readinessOf({
      ...data.courses[0]!,
      activeDays: 0,
      consistencyDays: 14,
    });
    // Coverage, backlog (no reviewed cards → null) and consistency: not enough for an index.
    expect(readiness.components.find((c) => c.key === "backlog")?.value).toBeNull();
    expect(readiness.measured).toBe(2);
    expect(readiness.index).toBeNull();
  });

  describe("with activity", () => {
    let owner: Awaited<ReturnType<typeof createOwner>>;
    const now = new Date(Date.now() + 60_000);

    beforeAll(async () => {
      owner = await createOwner();
      const session = await owner.scope.mcq.sessions.start(owner.quiz.id, {
        mode: "learn",
        keys: ["q1", "q2", "q3"],
        shuffled: false,
        timeLimitSeconds: null,
      });
      if (!session) throw new Error("no session");
      for (const [key, right] of [
        ["q1", false],
        ["q2", true],
        ["q3", true],
      ] as const) {
        await owner.scope.mcq.sessions.answer(session.id, {
          key,
          optionIndex: right ? 1 : 0,
          timeMs: 1000,
        });
      }

      await db
        .insert(lectureProgress)
        .values({ userId: owner.user.id, lectureId: owner.lecture.id, completedAt: new Date() });

      const deck = first(
        await db
          .insert(flashcardDecks)
          .values({ userId: owner.user.id, courseId: owner.course.id, name: "Deck" })
          .returning(),
      );
      const yesterday = new Date(now.getTime() - 86_400_000);
      const [a, b] = await db
        .insert(flashcards)
        .values(
          [0, 1].map((index) => ({
            userId: owner.user.id,
            deckId: deck.id,
            front: `F${index}`,
            back: `B${index}`,
            due: yesterday,
          })),
        )
        .returning();
      await owner.scope.flashcards.review.rate(a!.id, "good", { now: yesterday });
      await owner.scope.flashcards.review.rate(b!.id, "again", { now: yesterday });

      await db.insert(questionBankAttempts).values(
        ["q1", "q2"].map((key, index) => ({
          userId: owner.user.id,
          resourceId: owner.bank.id,
          itemKey: key,
          itemFingerprint: (index === 0 ? "a" : "b").repeat(16),
          revealedAt: new Date(),
          rating: index === 0 ? ("easy" as const) : ("hard" as const),
          ratedAt: new Date(),
          attemptNumber: 1,
        })),
      );
    });

    it("counts each component per course", async () => {
      const data = await owner.scope.readiness.overview(now);
      expect(data.courses).toEqual([
        expect.objectContaining({
          lectures: 2,
          completedLectures: 1,
          mcqAnswered: 3,
          mcqCorrect: 2,
          reviews30: 2,
          remembered30: 1,
          recallRated: 2,
          recallGoodOrEasy: 1,
          reviewedCards: 2,
        }),
      ]);
      // A card rated Again yesterday is due again by now.
      expect(data.courses[0]!.overdueCards).toBeGreaterThanOrEqual(1);
    });

    it("lists every graded event with its kind and course, oldest first", async () => {
      const data = await owner.scope.readiness.overview(now);
      const kinds = data.events.map((event) => event.kind);
      expect(kinds.filter((kind) => kind === "flashcard")).toHaveLength(2);
      expect(kinds.filter((kind) => kind === "mcq")).toHaveLength(3);
      expect(kinds.filter((kind) => kind === "recall")).toHaveLength(2);
      expect(data.events.every((event) => event.courseId === owner.course.id)).toBe(true);
      const times = data.events.map((event) => event.at.getTime());
      expect([...times].sort((x, y) => x - y)).toEqual(times);

      const heatmap = activityHeatmap(data.events, now, { weeks: 4, timeZone: "UTC" });
      expect(heatmap.total).toBe(7);
      expect(heatmap.activeDays).toBe(2);
    });

    it("carries each answered question's topic and lecture for drilling", async () => {
      const data = await owner.scope.readiness.overview(now);
      expect(data.questions).toHaveLength(3);
      expect(data.questions.find((q) => q.topic === "Cardiac receptors")).toMatchObject({
        lectureId: owner.lecture.id,
        answered: 1,
        correct: 0,
      });
    });

    it("shows another user nothing of it", async () => {
      const other = await createOwner();
      const data = await other.scope.readiness.overview(now);
      expect(data.events).toEqual([]);
      expect(data.questions).toEqual([]);
      expect(data.courses.map((course) => course.id)).toEqual([other.course.id]);
    });
  });
});
