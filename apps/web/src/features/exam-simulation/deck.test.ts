import type { McqSetView } from "@medos/database";
import type { McqSet } from "@medos/parsers/model";
import { describe, expect, it } from "vitest";

import { buildStudyDeck, isStudyDeck, lectureLabel } from "./deck";
import { plainStem } from "./plain-stem";

/* Building a deck: course order, answers apart from questions, lectures without quizzes left out. */

const text = (value: string) => [{ type: "text" as const, text: value }];
const set: McqSet = {
  format: "mcq-set",
  title: "Synthetic",
  subtitle: null,
  questions: [
    {
      key: "q1",
      number: 1,
      fingerprint: "1".repeat(16),
      stem: [...text("First line"), { type: "break" }, ...text("  second   line ")],
      options: ["A", "B"].map((label) => ({ label, text: text(label), explanation: null })),
      answer: { status: "resolved", optionIndex: 1 },
      explanation: text("Because."),
      topic: "Topic",
      questionType: null,
      sourceRef: "S2",
      image: null,
      revealImage: null,
    },
  ],
};
const quiz = (resourceId: string, current = true): McqSetView => ({
  resourceId,
  lectureId: "L",
  originalFilename: "Quiz.html",
  set,
  current,
});
const course = { slug: "c", name: "Course", shortName: "C" };
const lecture = (id: string, weekNumber: number) => ({ id, weekNumber, number: 1, title: id });

describe("study decks", () => {
  it("labels lectures by week and number", () => {
    expect(lectureLabel({ id: "x", weekNumber: 4, number: 2, title: "Opioids" })).toBe(
      "Week 4 · Lecture 2 · Opioids",
    );
  });

  it("keeps lectures with quizzes, in the order given, with namespaced ids", () => {
    const deck = buildStudyDeck(
      course,
      [
        { lecture: lecture("A", 1), quizzes: [quiz("r1"), quiz("r2", false)] },
        { lecture: lecture("B", 2), quizzes: [] },
      ],
      new Date("2026-12-24T00:00:00Z"),
    );
    expect(deck.lectures.map((entry) => entry.id)).toEqual(["A"]);
    expect(deck.questions.map((entry) => entry.id)).toEqual(["r1:q1", "r2:q1"]);
    expect(deck.outdatedQuizzes).toBe(1);
    expect(deck.answers["r1:q1"]).toEqual({
      correctIndex: 1,
      explanation: text("Because."),
      optionExplanations: [null, null],
      sourceRef: "S2",
      revealImage: null,
    });
    expect(JSON.stringify(deck.questions)).not.toContain("Because.");
    expect(isStudyDeck(JSON.parse(JSON.stringify(deck)))).toBe(true);
  });

  it("rejects anything that is not a deck of this version", () => {
    const deck = buildStudyDeck(course, []);
    expect(isStudyDeck(deck)).toBe(true);
    expect(isStudyDeck({ ...deck, version: 2 })).toBe(false);
    expect(isStudyDeck({ ...deck, questions: [{ id: 1 }] })).toBe(false);
    expect(isStudyDeck({ ...deck, answers: null })).toBe(false);
    expect(isStudyDeck(null)).toBe(false);
    expect(isStudyDeck("deck")).toBe(false);
  });

  it("flattens a stem to one line for lists", () => {
    expect(plainStem(set.questions[0]?.stem ?? [])).toBe("First line second line");
  });
});
