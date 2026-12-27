// @vitest-environment node
import { describe, expect, it } from "vitest";

import { ECG_PATTERNS } from "./patterns";
import {
  OPTIONS_PER_QUESTION,
  answerQuestion,
  buildQuiz,
  itemAccuracy,
  percent,
  quizResult,
} from "./quiz";

const items = ECG_PATTERNS.map(({ id, category }) => ({ id, category }));
const categoryOf = new Map(items.map((item) => [item.id, item.category]));

describe("buildQuiz", () => {
  it("asks distinct patterns, each with four distinct options including the answer", () => {
    const quiz = buildQuiz(items, 10, 42);
    expect(quiz).toHaveLength(10);
    expect(new Set(quiz.map((q) => q.answerId)).size).toBe(10);
    for (const question of quiz) {
      expect(question.options).toHaveLength(OPTIONS_PER_QUESTION);
      expect(new Set(question.options).size).toBe(OPTIONS_PER_QUESTION);
      expect(question.options).toContain(question.answerId);
    }
  });

  it("prefers distractors from the same category", () => {
    for (const question of buildQuiz(items, 20, 7)) {
      const category = categoryOf.get(question.answerId);
      const sameCount = items.filter((i) => i.category === category).length - 1;
      const same = question.options.filter(
        (id) => id !== question.answerId && categoryOf.get(id) === category,
      ).length;
      expect(same).toBe(Math.min(OPTIONS_PER_QUESTION - 1, sameCount));
    }
  });

  it("covers every pattern before repeating one", () => {
    const quiz = buildQuiz(items, 25, 3);
    expect(new Set(quiz.slice(0, 20).map((q) => q.answerId)).size).toBe(20);
  });

  it("is deterministic for a seed and varies between seeds", () => {
    expect(buildQuiz(items, 10, 1)).toEqual(buildQuiz(items, 10, 1));
    expect(buildQuiz(items, 10, 1)).not.toEqual(buildQuiz(items, 10, 2));
  });

  it("works with a small set and refuses one with fewer than two items", () => {
    const small = [
      { id: "a", category: "x" },
      { id: "b", category: "y" },
    ];
    expect(buildQuiz(small, 3, 1).every((q) => q.options.length === 2)).toBe(true);
    expect(() => buildQuiz([small[0]!], 1, 1)).toThrow();
  });
});

describe("answers and history", () => {
  const question = { answerId: "lbbb", options: ["rbbb", "lbbb", "wpw", "mobitz-i"] };

  it("marks an answer and refuses one that is not an option", () => {
    expect(answerQuestion(question, "lbbb")).toEqual({
      itemId: "lbbb",
      chosenId: "lbbb",
      correct: true,
    });
    expect(answerQuestion(question, "rbbb").correct).toBe(false);
    expect(() => answerQuestion(question, "vf")).toThrow();
  });

  it("summarises a quiz and finds the weakest patterns across quizzes", () => {
    const now = new Date("2026-12-27T08:00:00Z");
    const first = quizResult(
      "ecg",
      [answerQuestion(question, "rbbb"), { itemId: "wpw", chosenId: "wpw", correct: true }],
      now,
    );
    expect(first).toMatchObject({
      set: "ecg",
      total: 2,
      correct: 1,
      finishedAt: now.toISOString(),
    });
    const second = quizResult("ecg", [answerQuestion(question, "lbbb")], now);
    expect(itemAccuracy([first, second])).toEqual([
      { itemId: "lbbb", seen: 2, correct: 1 },
      { itemId: "wpw", seen: 1, correct: 1 },
    ]);
  });

  it("rounds percentages and handles an empty quiz", () => {
    expect(percent(2, 3)).toBe(67);
    expect(percent(0, 0)).toBe(0);
  });
});
