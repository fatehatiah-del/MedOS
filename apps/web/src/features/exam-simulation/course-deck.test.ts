// @vitest-environment node
import {
  type Database,
  type DatabaseConnection,
  courses,
  createUserScope,
  lectures,
  resourceContents,
  resources,
  semesters,
  users,
  weeks,
} from "@medos/database";
import { createTestDatabase } from "@medos/database/testing";
import type { McqSet } from "@medos/parsers/model";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { deckResponse, loadCourseDeck } from "./course-deck";
import { isStudyDeck } from "./deck";
import { createSimulation, scoreSimulation, simulationReducer } from "./engine";

/*
 * The study deck as the API serves it, from a real (embedded) database: only
 * the signed-in user's quizzes, every lecture of the course in order, the
 * answer key kept apart from the questions, and private responses.
 */

let connection: DatabaseConnection;
let db: Database;

const text = (value: string) => [{ type: "text" as const, text: value }];

/* Invented questions: structure only. */
function quizSet(prefix: string, count: number, topic: string): McqSet {
  return {
    format: "mcq-set",
    title: `${prefix} quiz`,
    subtitle: null,
    questions: Array.from({ length: count }, (_, index) => {
      const number = index + 1;
      return {
        key: `q${number}`,
        number,
        fingerprint: `${number}`.repeat(16).slice(0, 16),
        stem: text(`${prefix} stem ${number}`),
        options: ["A", "B", "C"].map((label) => ({
          label,
          text: text(label),
          explanation: label === "C" ? text(`Why not C (${prefix} ${number})`) : null,
        })),
        answer:
          number === count && prefix === "L2"
            ? { status: "unresolved" as const, reason: "No answer stated." }
            : { status: "resolved" as const, optionIndex: 1 },
        explanation: text(`${prefix} explanation ${number}`),
        topic,
        questionType: "vignette",
        sourceRef: `S${number}`,
        image: null,
        revealImage: null,
      };
    }),
  };
}

async function only<T>(rows: Promise<T[]>): Promise<T> {
  const [row] = await rows;
  if (row === undefined) throw new Error("expected a row");
  return row;
}

let sequence = 0;

async function createOwner(email: string) {
  const user = await only(db.insert(users).values({ email, displayName: "S" }).returning());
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

  async function lecture(weekNumber: number, number: number, title: string) {
    const week =
      (await db.query.weeks.findFirst({
        where: (table, { and, eq }) =>
          and(eq(table.courseId, course.id), eq(table.number, weekNumber)),
      })) ??
      (await only(
        db
          .insert(weeks)
          .values({ ...owned, courseId: course.id, number: weekNumber })
          .returning(),
      ));
    return only(
      db
        .insert(lectures)
        .values({ ...owned, courseId: course.id, weekId: week.id, number, title })
        .returning(),
    );
  }

  async function quiz(lectureId: string, set: McqSet, { current = true } = {}) {
    sequence += 1;
    const hash = sequence.toString(16).padStart(64, "0");
    const row = await only(
      db
        .insert(resources)
        .values({
          ...owned,
          lectureId,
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
      ...owned,
      resourceId: row.id,
      format: "mcq-set",
      parser: "html-mcq",
      parserVersion: 1,
      sourceContentHash: current ? hash : "f".repeat(64),
      content: set,
      extractedAt: new Date(),
    });
    return row;
  }

  return { user, semester, course, lecture, quiz, scope: createUserScope(db, user.id) };
}

let a: Awaited<ReturnType<typeof createOwner>>;
let b: Awaited<ReturnType<typeof createOwner>>;
const ids: Record<string, string> = {};

beforeAll(async () => {
  connection = await createTestDatabase();
  db = connection.db;
  a = await createOwner("deck-a@example.test");
  b = await createOwner("deck-b@example.test");

  // Week 2 is created first, to check the deck follows course order.
  const second = await a.lecture(2, 1, "Antibiotics");
  const first = await a.lecture(1, 1, "Receptors");
  await a.lecture(1, 2, "No quiz here");
  ids.l1 = first.id;
  ids.l2 = second.id;
  ids.q1 = (await a.quiz(first.id, quizSet("L1", 3, "Receptors"))).id;
  ids.q2 = (await a.quiz(second.id, quizSet("L2", 2, "Antibiotics"), { current: false })).id;

  // Someone else's course with the same slug, and a quiz of theirs.
  const theirs = await b.lecture(1, 1, "Their lecture");
  await b.quiz(theirs.id, quizSet("B", 4, "Theirs"));
});

afterAll(async () => {
  await connection.close();
});

const NOW = new Date("2026-12-24T08:00:00.000Z");

describe("loading a course's study deck", () => {
  it("collects every quiz of the course's lectures, in course order", async () => {
    const deck = await loadCourseDeck(a.scope, a.semester.id, "pharmacology", NOW);
    expect(deck).not.toBeNull();
    if (!deck) return;
    expect(isStudyDeck(deck)).toBe(true);
    expect(deck.course).toEqual({
      slug: "pharmacology",
      name: "Pharmacology I",
      shortName: "Pharmacology",
    });
    expect(deck.generatedAt).toBe(NOW.toISOString());
    expect(deck.lectures.map((lecture) => lecture.label)).toEqual([
      "Week 1 · Lecture 1 · Receptors",
      "Week 2 · Lecture 1 · Antibiotics",
    ]);
    expect(deck.questions.map((entry) => entry.id)).toEqual([
      `${ids.q1}:q1`,
      `${ids.q1}:q2`,
      `${ids.q1}:q3`,
      `${ids.q2}:q1`,
      `${ids.q2}:q2`,
    ]);
    expect(deck.outdatedQuizzes).toBe(1);
  });

  it("keeps the answer key and explanations out of the questions", async () => {
    const deck = await loadCourseDeck(a.scope, a.semester.id, "pharmacology", NOW);
    const entry = deck?.questions[0];
    expect(entry?.question).not.toHaveProperty("answer");
    expect(entry?.question).not.toHaveProperty("explanation");
    expect(entry?.question.options[2]).toEqual({ label: "C", text: text("C") });
    expect(deck?.answers[`${ids.q1}:q1`]).toEqual({
      correctIndex: 1,
      explanation: text("L1 explanation 1"),
      optionExplanations: [null, null, text("Why not C (L1 1)")],
      sourceRef: "S1",
      revealImage: null,
    });
    expect(deck?.answers[`${ids.q2}:q2`]?.correctIndex).toBeNull();
  });

  it("never includes another user's quizzes, and finds no course that is not theirs", async () => {
    const deck = await loadCourseDeck(b.scope, b.semester.id, "pharmacology", NOW);
    expect(deck?.questions).toHaveLength(4);
    expect(deck?.questions.every((entry) => !entry.id.startsWith(ids.q1 as string))).toBe(true);
    // A's semester id with B's scope behaves like a course that does not exist.
    expect(await loadCourseDeck(b.scope, a.semester.id, "pharmacology", NOW)).toBeNull();
    expect(await loadCourseDeck(a.scope, a.semester.id, "pathology", NOW)).toBeNull();
  });

  it("runs a whole simulation on the loaded deck", async () => {
    const deck = await loadCourseDeck(a.scope, a.semester.id, "pharmacology", NOW);
    if (!deck) throw new Error("expected a deck");
    let state = createSimulation(
      deck,
      { count: null, timeLimitSeconds: 600, shuffle: false, label: "Exam simulation" },
      NOW.getTime(),
    );
    if (!state) throw new Error("expected a simulation");
    for (const [position, option] of [1, 1, 0, 1, 2].entries()) {
      state = simulationReducer(state, {
        type: "answer",
        id: state.questionIds[position] as string,
        optionIndex: option,
      });
    }
    state = simulationReducer(state, { type: "submit", now: NOW.getTime() + 60_000, spentMs: 0 });
    const result = scoreSimulation(state, deck);
    expect(result).toMatchObject({ total: 5, scored: 4, correct: 3, percent: 75 });
    expect(result.byLecture.map((d) => [d.label, d.correct, d.scored])).toEqual([
      ["Week 1 · Lecture 1 · Receptors", 2, 3],
      ["Week 2 · Lecture 1 · Antibiotics", 1, 1],
    ]);
  });
});

describe("the study deck response", () => {
  it("answers 401 without a session", async () => {
    const response = await deckResponse(null, "pharmacology", NOW);
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("answers 404 for a course that is not the user's", async () => {
    const response = await deckResponse({ scope: a.scope, semester: a.semester }, "nope", NOW);
    expect(response.status).toBe(404);
  });

  it("serves the deck as private JSON", async () => {
    const response = await deckResponse(
      { scope: a.scope, semester: a.semester },
      "pharmacology",
      NOW,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Content-Type")).toContain("application/json");
    const body: unknown = await response.json();
    expect(isStudyDeck(body)).toBe(true);
  });
});
