import { describe, expect, it } from "vitest";

import {
  QUEUE_RULES,
  type QueueCardStats,
  type QueueItemInput,
  type QueueMcqStats,
  smartQueue,
} from "./smart-queue";

const noCards: QueueCardStats = {
  overdue: 0,
  belowTarget: 0,
  learnt: 0,
  lapses: 0,
  maxOverdueDays: 0,
};
const noMcq: QueueMcqStats = { answered: 0, correct: 0, repeatedErrors: 0 };

function lecture(
  id: string,
  cards: Partial<QueueCardStats> = {},
  mcq: Partial<QueueMcqStats> = {},
  courseId = "pharma",
): QueueItemInput {
  return {
    key: `lecture:${id}`,
    kind: "lecture",
    label: `Lecture ${id}`,
    courseId,
    lectureId: id,
    cards: { ...noCards, ...cards },
    mcq: { ...noMcq, ...mcq },
  };
}

function topic(label: string, mcq: Partial<QueueMcqStats>, courseId = "pharma"): QueueItemInput {
  return {
    key: `topic:${courseId}|${label.toLowerCase()}`,
    kind: "topic",
    label,
    courseId,
    lectureId: null,
    cards: null,
    mcq: { ...noMcq, ...mcq },
  };
}

describe("smart study queue", () => {
  it("leaves out items that meet no rule", () => {
    expect(
      smartQueue([
        lecture("a", { learnt: 10, belowTarget: 1, lapses: 2 }, { answered: 10, correct: 9 }),
        topic("Antibiotics", { answered: 2, correct: 0 }), // too few answers
      ]),
    ).toEqual([]);
  });

  it("admits overdue cards, fading memory, lapses, low accuracy and repeated errors with their facts", () => {
    const [entry] = smartQueue([
      lecture(
        "a",
        { overdue: 4, maxOverdueDays: 3.6, learnt: 8, belowTarget: 4, lapses: 3 },
        { answered: 10, correct: 5, repeatedErrors: 2 },
      ),
    ]);
    expect(entry).toBeDefined();
    expect(entry!.action).toBe("both");
    expect(entry!.reasons.map((reason) => reason.signal).sort()).toEqual([
      "fading-memory",
      "flashcard-lapses",
      "mcq-accuracy",
      "overdue-cards",
      "repeated-errors",
    ]);
    const texts = entry!.reasons.map((reason) => reason.text);
    expect(texts).toContain("4 flashcards overdue, up to 3 days late");
    expect(texts).toContain("4 of 8 learnt cards below your target recall");
    expect(texts).toContain("MCQ accuracy: 50% (10 answers)");
    expect(texts).toContain("2 questions answered wrong more than once");
    expect(texts).toContain("Flashcard lapses: 3");
  });

  it("orders reasons strongest first and items most urgent first", () => {
    const queue = smartQueue([
      lecture("mild", { overdue: 1 }),
      topic("Beta blockers", { answered: 10, correct: 2 }),
      lecture("heavy", { overdue: 20, maxOverdueDays: 14, learnt: 20, belowTarget: 15 }),
    ]);
    expect(queue.map((entry) => entry.key)).toEqual([
      "lecture:heavy",
      "topic:pharma|beta blockers",
      "lecture:mild",
    ]);
    expect(queue[0]!.reasons[0]!.signal).toBe("overdue-cards");
    expect(queue[1]!.action).toBe("practise-mcq");
    expect(queue[2]!.action).toBe("review-cards");
  });

  it("uses the stated thresholds exactly", () => {
    const at = QUEUE_RULES.accuracyBelow;
    const answered = 20;
    const justBelow = Math.ceil(at * answered) - 1;
    expect(smartQueue([topic("T", { answered, correct: justBelow })])).toHaveLength(1);
    expect(smartQueue([topic("T", { answered, correct: at * answered })])).toHaveLength(0);
    expect(
      smartQueue([lecture("f", { learnt: 4, belowTarget: 1 })]), // 25 %: fading
    ).toHaveLength(1);
    expect(
      smartQueue([lecture("f", { learnt: 2, belowTarget: 2 })]), // too few cards
    ).toHaveLength(0);
  });

  it("raises a course with an exam close by and says so last", () => {
    const items = [
      lecture("a", { overdue: 5 }, {}, "pharma"),
      lecture("b", { overdue: 6 }, {}, "patho"),
    ];
    const plain = smartQueue(items);
    expect(plain[0]!.courseId).toBe("patho");
    const withExam = smartQueue(items, { examDays: new Map([["pharma", 2]]) });
    expect(withExam[0]!.courseId).toBe("pharma");
    expect(withExam[0]!.reasons.at(-1)).toEqual({ signal: "exam-soon", text: "Exam in 2 days" });
    // An exam beyond the window, or already past, changes nothing.
    const far = smartQueue(items, { examDays: new Map([["pharma", 40]]) });
    expect(far).toEqual(plain);
    expect(smartQueue(items, { examDays: new Map([["pharma", -1]]) })).toEqual(plain);
    expect(smartQueue(items, { examDays: new Map([["pharma", 0]]) })[0]!.reasons.at(-1)!.text).toBe(
      "Exam today",
    );
  });

  it("keeps courses apart when asked, and limits the length", () => {
    const items = [
      lecture("a", { overdue: 5 }, {}, "pharma"),
      lecture("b", { overdue: 6 }, {}, "patho"),
      lecture("c", { overdue: 7 }, {}, "pharma"),
    ];
    expect(smartQueue(items, { courseId: "pharma" }).map((e) => e.courseId)).toEqual([
      "pharma",
      "pharma",
    ]);
    expect(smartQueue(items, { limit: 1 })).toHaveLength(1);
    expect(smartQueue(items, { limit: -3 })).toEqual([]);
  });

  it("is stable for ties: label, then key", () => {
    const queue = smartQueue([lecture("b", { overdue: 2 }), lecture("a", { overdue: 2 })]);
    expect(queue.map((entry) => entry.label)).toEqual(["Lecture a", "Lecture b"]);
  });

  it("is deterministic and does not change its input", () => {
    const items = [lecture("a", { overdue: 2, learnt: 4, belowTarget: 2 })];
    const copy = JSON.parse(JSON.stringify(items)) as typeof items;
    expect(smartQueue(items)).toEqual(smartQueue(items));
    expect(items).toEqual(copy);
  });
});
