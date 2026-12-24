import { describe, expect, it } from "vitest";

import { type DeckLecture, type DeckQuestion, type StudyDeck, deckQuestionId } from "./deck";
import {
  MAX_MINUTES,
  NO_TOPIC,
  SECONDS_PER_QUESTION,
  type SimulationConfig,
  type SimulationState,
  accuracy,
  clock,
  createSimulation,
  defaultTimeLimit,
  drillConfig,
  isExpired,
  matchingQuestions,
  remainingSeconds,
  scoreSimulation,
  selectSimulationQuestions,
  simulationReducer,
  weakDomains,
} from "./engine";

/* Invented questions: structure only. */
const text = (value: string) => [{ type: "text" as const, text: value }];

const lectures: DeckLecture[] = [
  { id: "L1", weekNumber: 1, number: 1, title: "One", label: "Week 1 · Lecture 1 · One" },
  { id: "L2", weekNumber: 2, number: 1, title: "Two", label: "Week 2 · Lecture 1 · Two" },
];

function question(
  lectureId: string,
  n: number,
  topic: string | null,
  answer: number | null,
): { entry: DeckQuestion; answer: number | null } {
  const id = deckQuestionId(`res-${lectureId}`, `q${n}`);
  return {
    entry: {
      id,
      resourceId: `res-${lectureId}`,
      lectureId,
      question: {
        key: `q${n}`,
        number: n,
        stem: text(`Stem ${n}`),
        options: ["A", "B", "C", "D"].map((label) => ({ label, text: text(label) })),
        topic,
        questionType: "recall",
        image: null,
      },
    },
    answer,
  };
}

const rows = [
  question("L1", 1, "Alpha", 0),
  question("L1", 2, "Alpha", 1),
  question("L1", 3, "Beta", 2),
  question("L2", 1, "Beta", 3),
  question("L2", 2, "Gamma", 0),
  question("L2", 3, null, null), // the source states no answer
];

const deck: StudyDeck = {
  version: 1,
  course: { slug: "pharmacology", name: "Pharmacology I", shortName: "Pharma" },
  generatedAt: "2026-12-24T00:00:00.000Z",
  lectures,
  questions: rows.map((row) => row.entry),
  answers: Object.fromEntries(
    rows.map((row) => [
      row.entry.id,
      {
        correctIndex: row.answer,
        explanation: null,
        optionExplanations: [null, null, null, null],
        sourceRef: null,
        revealImage: null,
      },
    ]),
  ),
  outdatedQuizzes: 0,
};

const ids = deck.questions.map((entry) => entry.id);
const config = (overrides: Partial<SimulationConfig> = {}): SimulationConfig => ({
  count: null,
  timeLimitSeconds: null,
  shuffle: false,
  label: "Exam simulation",
  ...overrides,
});

/** A deterministic "random" source. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

const NOW = Date.UTC(2026, 11, 24, 8, 0, 0);

function started(overrides: Partial<SimulationConfig> = {}): SimulationState {
  const state = createSimulation(deck, config(overrides), NOW, seeded(1));
  if (!state) throw new Error("expected a simulation");
  return state;
}

describe("selecting questions", () => {
  it("takes every question across lectures in course order by default", () => {
    expect(selectSimulationQuestions(deck, config())).toEqual(ids);
  });

  it("limits the count and filters by lecture and topic", () => {
    expect(selectSimulationQuestions(deck, config({ count: 2 }))).toEqual(ids.slice(0, 2));
    expect(selectSimulationQuestions(deck, config({ lectureIds: ["L2"] }))).toEqual(ids.slice(3));
    expect(selectSimulationQuestions(deck, config({ topics: ["Beta"] }))).toEqual([ids[2], ids[3]]);
    expect(matchingQuestions(deck, config({ lectureIds: [], topics: [] }))).toHaveLength(6);
  });

  it("shuffles reproducibly with an injected random source, without losing questions", () => {
    const first = selectSimulationQuestions(deck, config({ shuffle: true }), seeded(7));
    const again = selectSimulationQuestions(deck, config({ shuffle: true }), seeded(7));
    expect(first).toEqual(again);
    expect(first).not.toEqual(ids);
    expect([...first].sort()).toEqual([...ids].sort());
  });

  it("asks prioritised questions first, even when shuffled", () => {
    const prioritise = [ids[4] as string, ids[1] as string];
    const order = selectSimulationQuestions(deck, config({ shuffle: true, prioritise }), seeded(3));
    expect(new Set(order.slice(0, 2))).toEqual(new Set(prioritise));
    expect(selectSimulationQuestions(deck, config({ prioritise, count: 1 }))).toEqual([ids[1]]);
  });

  it("returns nothing (and no simulation) when nothing matches", () => {
    expect(selectSimulationQuestions(deck, config({ topics: ["Delta"] }))).toEqual([]);
    expect(createSimulation(deck, config({ topics: ["Delta"] }), NOW)).toBeNull();
  });
});

describe("timing", () => {
  it("defaults to 90 seconds a question, capped at the maximum", () => {
    expect(defaultTimeLimit(20)).toBe(20 * SECONDS_PER_QUESTION);
    expect(defaultTimeLimit(10_000)).toBe(MAX_MINUTES * 60);
  });

  it("counts down from an absolute deadline", () => {
    const state = started({ timeLimitSeconds: 600 });
    expect(state.deadline).toBe(NOW + 600_000);
    expect(remainingSeconds(state, NOW + 1_500)).toBe(598.5);
    expect(remainingSeconds(state, NOW + 700_000)).toBe(0);
    expect(isExpired(state, NOW + 599_999)).toBe(false);
    expect(isExpired(state, NOW + 600_000)).toBe(true);
  });

  it("leaves an untimed exam without a deadline", () => {
    const state = started();
    expect(state.deadline).toBeNull();
    expect(remainingSeconds(state, NOW + 10_000_000)).toBeNull();
    expect(isExpired(state, Number.MAX_SAFE_INTEGER)).toBe(false);
    expect(started({ timeLimitSeconds: 0 }).deadline).toBeNull();
  });

  it("formats the clock", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(59.2)).toBe("1:00");
    expect(clock(247)).toBe("4:07");
    expect(clock(3909)).toBe("1:05:09");
    expect(clock(-4)).toBe("0:00");
  });
});

describe("the exam's state", () => {
  it("records answers, flags and time on the question being left", () => {
    let state = started();
    state = simulationReducer(state, { type: "answer", id: ids[0] as string, optionIndex: 2 });
    state = simulationReducer(state, { type: "answer", id: ids[0] as string, optionIndex: 0 });
    state = simulationReducer(state, { type: "toggle-flag", id: ids[0] as string });
    state = simulationReducer(state, { type: "go", index: 3, now: NOW, spentMs: 4_200 });
    state = simulationReducer(state, { type: "go", index: 0, now: NOW, spentMs: 1_000 });
    state = simulationReducer(state, { type: "go", index: 3, now: NOW, spentMs: 800 });
    expect(state.answers).toEqual({ [ids[0] as string]: 0 });
    expect(state.flagged).toEqual([ids[0]]);
    expect(state.timeMs).toEqual({ [ids[0] as string]: 5_000, [ids[3] as string]: 1_000 });
    expect(state.index).toBe(3);
    state = simulationReducer(state, { type: "toggle-flag", id: ids[0] as string });
    expect(state.flagged).toEqual([]);
  });

  it("ignores questions outside the exam and moves outside its range", () => {
    const state = started({ count: 2 });
    expect(simulationReducer(state, { type: "answer", id: ids[5] as string, optionIndex: 0 })).toBe(
      state,
    );
    expect(simulationReducer(state, { type: "toggle-flag", id: "nope" })).toBe(state);
    expect(simulationReducer(state, { type: "go", index: 2, now: NOW, spentMs: 1 })).toBe(state);
    expect(simulationReducer(state, { type: "go", index: -1, now: NOW, spentMs: 1 })).toBe(state);
  });

  it("freezes once submitted, and never records a submission after the deadline", () => {
    const state = started({ timeLimitSeconds: 60 });
    const submitted = simulationReducer(state, {
      type: "submit",
      now: NOW + 90_000,
      spentMs: 2_000,
    });
    expect(submitted.status).toBe("submitted");
    expect(submitted.submittedAt).toBe(NOW + 60_000);
    expect(
      simulationReducer(submitted, { type: "answer", id: ids[0] as string, optionIndex: 1 }),
    ).toBe(submitted);
  });
});

describe("marking and the domain breakdown", () => {
  function finished(answers: Record<number, number>, flags: number[] = []) {
    let state = started();
    for (const [position, option] of Object.entries(answers)) {
      state = simulationReducer(state, {
        type: "answer",
        id: ids[Number(position)] as string,
        optionIndex: option,
      });
    }
    for (const position of flags) {
      state = simulationReducer(state, { type: "toggle-flag", id: ids[position] as string });
    }
    return simulationReducer(state, { type: "submit", now: NOW + 125_000, spentMs: 0 });
  }

  it("scores against the answer key; unanswered counts as wrong, no stated answer is unscored", () => {
    // Right: q1 (A). Wrong: q2. Unanswered: q3, L2 q1. Right: L2 q2. Unscored: L2 q3.
    const result = scoreSimulation(finished({ 0: 0, 1: 3, 4: 0, 5: 2 }, [1]), deck);
    expect(result).toMatchObject({
      total: 6,
      answered: 4,
      correct: 2,
      scored: 5,
      percent: 40,
      elapsedSeconds: 125,
    });
    expect(result.missed).toEqual([ids[1], ids[2], ids[3]]);
    expect(result.flagged).toEqual([ids[1]]);
    expect(result.items.find((item) => item.id === ids[5])).toMatchObject({
      selected: 2,
      correct: null,
    });
  });

  it("breaks the score down by lecture and by topic", () => {
    const result = scoreSimulation(finished({ 0: 0, 1: 3, 4: 0 }), deck);
    expect(result.byLecture).toEqual([
      {
        kind: "lecture",
        key: "L1",
        label: "Week 1 · Lecture 1 · One",
        correct: 1,
        scored: 3,
        total: 3,
      },
      {
        kind: "lecture",
        key: "L2",
        label: "Week 2 · Lecture 1 · Two",
        correct: 1,
        scored: 2,
        total: 3,
      },
    ]);
    expect(result.byTopic.map((d) => [d.key, d.correct, d.scored, d.total])).toEqual([
      ["Alpha", 1, 2, 2],
      ["Beta", 0, 2, 2],
      ["Gamma", 1, 1, 1],
      [NO_TOPIC, 0, 0, 1],
    ]);
    expect(accuracy({ correct: 0, scored: 0 })).toBeNull();
  });

  it("skips questions no longer in the deck", () => {
    const state = { ...finished({ 0: 0 }), questionIds: [ids[0] as string, "gone:q9"] };
    expect(scoreSimulation(state, deck).total).toBe(1);
  });

  it("finds weak domains, weakest first, ignoring small and untagged groups", () => {
    const result = scoreSimulation(finished({ 0: 0, 1: 3, 4: 0 }), deck);
    expect(weakDomains(result.byTopic).map((d) => d.key)).toEqual(["Beta", "Alpha"]);
    expect(weakDomains(result.byTopic, { threshold: 0.4 }).map((d) => d.key)).toEqual(["Beta"]);
    expect(weakDomains(result.byLecture, { minScored: 3 }).map((d) => d.key)).toEqual(["L1"]);
  });

  it("builds a drill on weak topics with missed questions first", () => {
    const result = scoreSimulation(finished({ 0: 0, 1: 3, 4: 0 }), deck);
    const drill = drillConfig(result, { count: 3 });
    expect(drill).toMatchObject({
      count: 3,
      timeLimitSeconds: null,
      topics: ["Beta", "Alpha"],
      lectureIds: null,
      label: "Weak-topic drill",
    });
    const state = createSimulation(deck, drill as SimulationConfig, NOW, seeded(5));
    // Missed in Alpha/Beta: q2 (L1), q3 (L1), L2 q1. All three come first.
    expect(new Set(state?.questionIds)).toEqual(new Set([ids[1], ids[2], ids[3]]));
    expect(drillConfig(result, { count: 4, timed: true })?.timeLimitSeconds).toBe(360);
  });

  it("falls back to weak lectures, and offers no drill when nothing is weak", () => {
    const allRight = scoreSimulation(finished({ 0: 0, 1: 1, 2: 2, 3: 3, 4: 0 }), deck);
    expect(drillConfig(allRight)).toBeNull();

    const lectureOnly = {
      ...allRight,
      byTopic: [],
      byLecture: [
        { kind: "lecture" as const, key: "L2", label: "L2", correct: 0, scored: 2, total: 2 },
      ],
    };
    expect(drillConfig(lectureOnly)).toMatchObject({ lectureIds: ["L2"], topics: null });
  });
});
