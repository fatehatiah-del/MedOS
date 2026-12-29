import type { McqSet, StudyGuideDocument } from "@medos/parsers/model";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database, DatabaseConnection } from "../client";
import {
  flashcardDecks,
  flashcardSettings,
  flashcards,
  resourceContents,
  resources,
  studyGuideAnnotations,
} from "../schema";
import {
  createCourse,
  createCourseForNewUser,
  createLecture,
  createWeek,
  first,
  violation,
} from "../test-support";
import { createTestDatabase } from "../testing";

import { forecastDayStarts } from "./smart-study";
import { createUserScope } from "./user-scope";

/*
 * Smart study at the trusted boundary: the desired retention is stored per
 * user and used when rating; the forecast and weak-topic queue are built from
 * the user's own cards and answers only; the clinical catalogue carries the
 * facets search filters on, and nothing of another user.
 */

let connection: DatabaseConnection;
let db: Database;
let sequence = 0;
const DAY = 86_400_000;

const text = (value: string) => [{ type: "text" as const, text: value }];

/* Invented content: structure only. Correct option is always the second. */
const quiz: McqSet = {
  format: "mcq-set",
  title: "Synthetic quiz",
  subtitle: null,
  questions: [1, 2, 3].map((number) => ({
    key: `q${number}`,
    number,
    fingerprint: `${number}`.repeat(16),
    stem: text(
      number === 1
        ? "Which drug is first line in heart failure?"
        : `Welche Aussage über die Niere ${number} ist richtig?`,
    ),
    options: ["A", "B"].map((label) => ({ label, text: text(label), explanation: null })),
    answer: { status: "resolved" as const, optionIndex: 1 },
    explanation: null,
    topic: "Cardiac drugs",
    questionType: null,
    sourceRef: null,
    image: null,
    revealImage: null,
  })),
};

const guide: StudyGuideDocument = {
  format: "study-guide",
  title: "Synthetic guide",
  subtitle: null,
  preamble: [],
  sections: [
    {
      id: "1-asthma",
      level: 1,
      heading: text("1 Asthma"),
      semanticKind: null,
      blocks: [{ type: "paragraph", inlines: text("Bronchodilators relieve the airway.") }],
    },
    {
      id: "2-kinetics",
      level: 1,
      heading: text("2 Kinetics"),
      semanticKind: null,
      blocks: [{ type: "paragraph", inlines: text("Half-life and clearance.") }],
    },
  ],
};

async function addResource(
  owner: { user: { id: string } },
  lectureId: string,
  kind: "mcq" | "study-guide",
  content: McqSet | StudyGuideDocument,
) {
  sequence += 1;
  const hash = sequence.toString(16).padStart(64, "a");
  const resource = first(
    await db
      .insert(resources)
      .values({
        userId: owner.user.id,
        lectureId,
        kind,
        originalFilename: kind === "mcq" ? "Quiz.html" : "StudyGuide.docx",
        mimeType: "application/octet-stream",
        sizeBytes: 1,
        contentHash: hash,
        storageKey: `sha256/${hash}`,
        status: "parsed",
      })
      .returning(),
  );
  await db.insert(resourceContents).values({
    userId: owner.user.id,
    resourceId: resource.id,
    format: content.format,
    parser: kind === "mcq" ? "html-mcq" : "docx-study-guide",
    parserVersion: 1,
    sourceContentHash: hash,
    content,
    extractedAt: new Date(),
  });
  return { resource, hash };
}

async function createOwner() {
  const { user, semester, course } = await createCourseForNewUser(db);
  const other = await createCourse(db, semester, "pathology");
  const lecture = await createLecture(db, await createWeek(db, course, 1), 1);
  const otherLecture = await createLecture(db, await createWeek(db, other, 1), 1);
  const scope = createUserScope(db, user.id);
  const owner = { user, course, other, lecture, otherLecture, scope };
  const mcq = await addResource(owner, lecture.id, "mcq", quiz);
  const studyGuide = await addResource(owner, otherLecture.id, "study-guide", guide);
  const deck = first(
    await db
      .insert(flashcardDecks)
      .values({ userId: user.id, courseId: course.id, lectureId: lecture.id, name: "L1" })
      .returning(),
  );
  return { ...owner, quiz: mcq.resource, guide: studyGuide, deck };
}

async function practise(
  owner: Awaited<ReturnType<typeof createOwner>>,
  answers: Record<string, boolean>,
) {
  const keys = Object.keys(answers);
  const session = await owner.scope.mcq.sessions.start(owner.quiz.id, {
    mode: "learn",
    keys,
    shuffled: false,
    timeLimitSeconds: null,
  });
  if (!session) throw new Error("no session");
  for (const key of keys) {
    await owner.scope.mcq.sessions.answer(session.id, {
      key,
      optionIndex: answers[key] ? 1 : 0,
      timeMs: 1000,
    });
  }
}

beforeAll(async () => {
  connection = await createTestDatabase();
  db = connection.db;
});

afterAll(async () => {
  await connection.close();
});

describe("flashcard settings", () => {
  it("defaults to 90 %, stores a valid choice in whole percent and refuses others", async () => {
    const { scope } = await createOwner();
    expect(await scope.flashcardSettings.get()).toEqual({ desiredRetention: 0.9, custom: false });
    expect(await scope.flashcardSettings.setDesiredRetention(0.851)).toBe(true);
    expect(await scope.flashcardSettings.get()).toEqual({ desiredRetention: 0.85, custom: true });
    expect(await scope.flashcardSettings.setDesiredRetention(0.95)).toBe(true);
    expect((await scope.flashcardSettings.get()).desiredRetention).toBe(0.95);
    for (const bad of [0.5, 0.99, Number.NaN]) {
      expect(await scope.flashcardSettings.setDesiredRetention(bad)).toBe(false);
    }
    expect((await scope.flashcardSettings.get()).desiredRetention).toBe(0.95);
  });

  it("keeps each user's choice to themselves", async () => {
    const one = await createOwner();
    const two = await createOwner();
    await one.scope.flashcardSettings.setDesiredRetention(0.8);
    expect((await two.scope.flashcardSettings.get()).custom).toBe(false);
  });

  it("is held to its range by the database too", async () => {
    const { user } = await createOwner();
    expect(
      await violation(() =>
        db.insert(flashcardSettings).values({ userId: user.id, desiredRetention: 0.5 }),
      ),
    ).toContain("flashcard_settings_retention_range");
  });

  it("schedules ratings for the user's desired retention", async () => {
    const start = new Date("2026-10-05T09:00:00Z");
    const due = async (retention: number | null) => {
      const owner = await createOwner();
      if (retention !== null) await owner.scope.flashcardSettings.setDesiredRetention(retention);
      const card = first(
        await db
          .insert(flashcards)
          .values({
            userId: owner.user.id,
            deckId: owner.deck.id,
            front: "F",
            back: "B",
            due: start,
            state: "review",
            stability: 10,
            difficulty: 5,
            scheduledDays: 10,
            reps: 3,
            lastReview: new Date(start.getTime() - 10 * DAY),
          })
          .returning(),
      );
      const rated = await owner.scope.flashcards.review.rate(card.id, "good", { now: start });
      expect(rated?.desiredRetention).toBe(retention ?? 0.9);
      return rated!.card.due.getTime();
    };
    const standard = await due(null);
    expect(await due(0.8)).toBeGreaterThan(standard);
    expect(await due(0.95)).toBeLessThan(standard);
  });
});

describe("smart study overview", () => {
  it("is empty for a user with no cards or answers", async () => {
    const { scope } = await createOwner();
    const overview = await scope.smartStudy.overview();
    expect(overview.queue).toEqual([]);
    expect(overview.items).toEqual([]);
    expect(overview.courseForecasts).toEqual([]);
    expect(overview.forecast).toMatchObject({ overdue: 0, fresh: 0, averageRetrievability: null });
    expect(overview.forecast.days).toHaveLength(14);
  });

  it("forecasts the user's cards per course and queues weak lectures and topics with evidence", async () => {
    const owner = await createOwner();
    const now = new Date();
    const learnt = (dueInDays: number, lapses = 0) => ({
      userId: owner.user.id,
      deckId: owner.deck.id,
      front: "Beta blockers in heart failure",
      back: "Reduce mortality",
      due: new Date(now.getTime() + dueInDays * DAY),
      state: "review" as const,
      stability: 5,
      difficulty: 6,
      scheduledDays: 5,
      reps: 4,
      lapses,
      lastReview: new Date(now.getTime() - 20 * DAY),
    });
    await db
      .insert(flashcards)
      .values([
        learnt(-3, 2),
        learnt(-1, 1),
        learnt(2),
        { ...learnt(30), lastReview: now, stability: 40 },
      ]);
    await db.insert(flashcards).values({
      userId: owner.user.id,
      deckId: owner.deck.id,
      front: "New",
      back: "Card",
      due: now,
    });
    await practise(owner, { q1: false, q2: false, q3: true });
    await practise(owner, { q1: false });

    // Another user's activity must not appear.
    const stranger = await createOwner();
    await practise(stranger, { q1: false, q2: false, q3: false });

    const overview = await owner.scope.smartStudy.overview({ now });
    expect(overview.forecast).toMatchObject({ overdue: 2, fresh: 1 });
    expect(
      overview.forecast.days.reduce((sum, day) => sum + day.due, 0) + overview.forecast.later,
    ).toBe(2);
    expect(overview.forecast.belowTarget).toBe(3);
    expect(overview.courseForecasts.map((row) => row.course.id)).toEqual([owner.course.id]);

    const lecture = overview.queue.find((entry) => entry.kind === "lecture");
    expect(lecture).toMatchObject({
      courseId: owner.course.id,
      lectureId: owner.lecture.id,
      action: "both",
      lecture: { id: owner.lecture.id, number: 1 },
      course: { slug: "pharmacology" },
    });
    const signals = lecture!.reasons.map((reason) => reason.signal);
    expect(signals).toEqual(
      expect.arrayContaining([
        "overdue-cards",
        "fading-memory",
        "flashcard-lapses",
        "mcq-accuracy",
      ]),
    );
    const topic = overview.queue.find((entry) => entry.kind === "topic");
    expect(topic).toMatchObject({
      label: "Cardiac drugs",
      lectureId: owner.lecture.id,
      action: "practise-mcq",
    });
    expect(topic!.reasons.map((reason) => reason.text)).toContain("MCQ accuracy: 25% (4 answers)");
    expect(overview.queue.every((entry) => entry.courseId === owner.course.id)).toBe(true);
    expect((await owner.scope.smartStudy.overview({ now, limit: 1 })).queue).toHaveLength(1);

    // The evidence behind the queue, for the weak-topic heatmap: the user's own items only.
    expect(overview.items.map((item) => item.kind).sort()).toEqual(["lecture", "topic"]);
    expect(overview.items.find((item) => item.kind === "lecture")!.cards).toMatchObject({
      learnt: 4,
      overdue: 2,
      lapses: 3,
    });
    expect(overview.items.find((item) => item.kind === "topic")).toMatchObject({
      label: "Cardiac drugs",
      mcq: { answered: 4, correct: 1 },
    });
  });

  it("raises the queue for a course with an exam close by", async () => {
    const owner = await createOwner();
    await practise(owner, { q1: false, q2: false, q3: false });
    const before = await owner.scope.smartStudy.overview({ now: new Date("2027-01-02T10:00:00Z") });
    // The final examination period starts on 18 January: 16 days away.
    expect(before.queue[0]!.reasons.at(-1)).toEqual({
      signal: "exam-soon",
      text: "Exam in 16 days",
    });
  });

  it("starts each forecast day at midnight in the semester's time zone", () => {
    const starts = forecastDayStarts(new Date("2026-12-24T10:00:00Z"), 2);
    expect(starts.map((day) => day.toISOString())).toEqual([
      "2026-12-23T23:00:00.000Z",
      "2026-12-24T23:00:00.000Z",
      "2026-12-25T23:00:00.000Z",
    ]);
  });
});

describe("study catalogue", () => {
  it("lists sections, questions and cards with their facets, the user's own only", async () => {
    const owner = await createOwner();
    await practise(owner, { q1: false, q2: true });
    await practise(owner, { q2: true });
    await db.insert(studyGuideAnnotations).values({
      userId: owner.user.id,
      resourceId: owner.guide.resource.id,
      kind: "bookmark",
      sectionId: "1-asthma",
      quote: "1 Asthma",
      sourceContentHash: owner.guide.hash,
    });
    await db.insert(flashcards).values({
      userId: owner.user.id,
      deckId: owner.deck.id,
      front: "Herzinsuffizienz: Therapie",
      back: "ACE-Hemmer und Betablocker für die Behandlung",
      due: new Date(),
      state: "review",
      stability: 30,
      difficulty: 2,
      scheduledDays: 30,
      reps: 5,
      lastReview: new Date(),
    });
    const stranger = await createOwner();
    await practise(stranger, { q3: false });

    const items = await owner.scope.studyCatalog.list();
    expect(items.map((item) => item.kind).sort()).toEqual([
      "flashcard",
      "mcq",
      "mcq",
      "mcq",
      "study-guide",
      "study-guide",
    ]);
    const byId = new Map(items.map((item) => [item.id, item]));

    const q1 = byId.get(`mcq:${owner.quiz.id}:q1`)!;
    expect(q1).toMatchObject({
      difficulty: "hard",
      mastery: "shaky",
      organSystems: ["cardiovascular"],
      languages: ["en"],
      courseId: owner.course.id,
      lectureId: owner.lecture.id,
      target: { kind: "mcq", resourceId: owner.quiz.id },
    });
    expect(byId.get(`mcq:${owner.quiz.id}:q2`)).toMatchObject({
      difficulty: "easy",
      mastery: "mastered",
      // The question's topic ("Cardiac drugs") is part of its text.
      organSystems: ["cardiovascular", "renal"],
      languages: ["de"],
    });
    // The stranger's wrong answer to q3 does not count for this user.
    expect(byId.get(`mcq:${owner.quiz.id}:q3`)).toMatchObject({ difficulty: null, mastery: "new" });

    const asthma = byId.get(`study-guide:${owner.guide.resource.id}:1-asthma`)!;
    expect(asthma).toMatchObject({
      bookmarked: true,
      mastery: null,
      organSystems: ["respiratory"],
      courseId: owner.other.id,
      target: { kind: "study-guide", sectionId: "1-asthma" },
    });
    expect(byId.get(`study-guide:${owner.guide.resource.id}:2-kinetics`)).toMatchObject({
      bookmarked: false,
      organSystems: [],
    });

    const card = items.find((item) => item.kind === "flashcard")!;
    expect(card).toMatchObject({
      difficulty: "easy",
      mastery: "mastered",
      organSystems: ["cardiovascular"],
      languages: ["de"],
      target: { kind: "flashcard", deckId: owner.deck.id },
    });
    expect(items.every((item) => item.text.length <= 2001)).toBe(true);
  });
});
