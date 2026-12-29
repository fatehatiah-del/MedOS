import { describe, expect, it } from "vitest";

import type { QueueItemInput } from "./smart-queue";
import {
  HEATMAP_SYSTEMS,
  cardBand,
  combineBands,
  mcqBand,
  systemOfQueueItem,
  weakTopicHeatmap,
} from "./weak-topic-heatmap";

/* Weak-topic heatmap aggregation: bands, organ-system placement and per-course cells. */

const topic = (courseId: string, label: string, answered: number, correct: number) =>
  ({
    key: `topic:${courseId}|${label.toLowerCase()}`,
    kind: "topic",
    label,
    courseId,
    lectureId: null,
    cards: null,
    mcq: { answered, correct, repeatedErrors: 0 },
  }) satisfies QueueItemInput;

const lecture = (
  courseId: string,
  label: string,
  cards: { learnt: number; belowTarget: number; lapses?: number; overdue?: number },
  mcq: QueueItemInput["mcq"] = null,
) =>
  ({
    key: `lecture:${label}`,
    kind: "lecture",
    label,
    courseId,
    lectureId: label,
    cards: {
      learnt: cards.learnt,
      belowTarget: cards.belowTarget,
      lapses: cards.lapses ?? 0,
      overdue: cards.overdue ?? 0,
      maxOverdueDays: 0,
    },
    mcq,
  }) satisfies QueueItemInput;

describe("bands", () => {
  it("bands MCQ evidence by the mastery thresholds", () => {
    expect(mcqBand(0, 0)).toBe("none");
    expect(mcqBand(4, 0)).toBe("too-few");
    expect(mcqBand(10, 6)).toBe("weak"); // 60 %
    expect(mcqBand(5, 4)).toBe("developing"); // 80 %
    expect(mcqBand(9, 9)).toBe("developing"); // 100 % but under 10 answers
    expect(mcqBand(20, 17)).toBe("secure"); // 85 %
  });

  it("bands flashcards by the share below target recall", () => {
    expect(cardBand(0, 0)).toBe("none");
    expect(cardBand(4, 4)).toBe("too-few");
    expect(cardBand(8, 2)).toBe("weak"); // 25 %
    expect(cardBand(10, 1)).toBe("developing"); // 10 %
    expect(cardBand(20, 1)).toBe("secure"); // 5 %
  });

  it("is weak when either is weak, secure only when all measured evidence is", () => {
    expect(combineBands("weak", "secure")).toBe("weak");
    expect(combineBands("secure", "developing")).toBe("developing");
    expect(combineBands("secure", "too-few")).toBe("secure");
    expect(combineBands("none", "secure")).toBe("secure");
    expect(combineBands("too-few", "none")).toBe("too-few");
    expect(combineBands("none", "none")).toBe("none");
  });
});

describe("systemOfQueueItem", () => {
  it("places topics and lecture titles with the shared keyword taxonomy", () => {
    expect(systemOfQueueItem({ label: "Heart failure drugs" })).toBe("Cardiovascular");
    expect(systemOfQueueItem({ label: "Lecture 3: Asthma and COPD" })).toBe("Respiratory");
    expect(systemOfQueueItem({ label: "Pharmacokinetics" })).toBe("General and unclassified");
  });
});

describe("weakTopicHeatmap", () => {
  const items: QueueItemInput[] = [
    topic("pharm", "Antiarrhythmics", 10, 5), // cardio, 50 % -> weak
    topic("pharm", "Heart failure", 10, 9), // cardio
    topic("pharm", "Asthma", 20, 18), // respiratory, 90 % -> secure
    lecture("pharm", "Lecture 5: Bronchodilators", { learnt: 10, belowTarget: 3, lapses: 2 }), // respiratory, 30 % -> weak
    topic("path", "Glomerulonephritis", 3, 1), // renal, too few
    topic("micro", "Pneumonia", 0, 0), // nothing answered: ignored
    topic("other-course", "Myocarditis", 10, 0), // not a wanted course
  ];

  it("keeps only systems and courses with evidence, in taxonomy and course order", () => {
    const heatmap = weakTopicHeatmap(items, ["path", "pharm", "micro"]);
    expect(heatmap.systems).toEqual(["Cardiovascular", "Respiratory", "Renal and urinary"]);
    expect(heatmap.rows.map((row) => row.courseId)).toEqual(["path", "pharm"]);
    expect(heatmap.rows.every((row) => row.cells.length === heatmap.systems.length)).toBe(true);
    expect(HEATMAP_SYSTEMS).toHaveLength(10);
  });

  it("adds MCQ topics in a system and lists the most-missed topics first", () => {
    const pharm = weakTopicHeatmap(items, ["pharm"]).rows[0]!;
    const cardio = pharm.cells.find((cell) => cell.system === "Cardiovascular")!;
    expect(cardio.mcq).toEqual({
      answered: 20,
      correct: 14,
      misses: 6,
      accuracy: 70,
      band: "developing",
    });
    expect(cardio.topics).toEqual(["Antiarrhythmics", "Heart failure"]);
    expect(cardio.band).toBe("developing");
  });

  it("marks a cell weak when its flashcards fade even with secure MCQs", () => {
    const pharm = weakTopicHeatmap(items, ["pharm"]).rows[0]!;
    const resp = pharm.cells.find((cell) => cell.system === "Respiratory")!;
    expect(resp.mcq.band).toBe("secure");
    expect(resp.cards).toMatchObject({
      learnt: 10,
      belowTarget: 3,
      lapses: 2,
      fadingShare: 30,
      band: "weak",
    });
    expect(resp.band).toBe("weak");
  });

  it("does not count a lecture's MCQ answers again on top of its topics", () => {
    const heatmap = weakTopicHeatmap(
      [
        topic("pharm", "Hypertension", 10, 10),
        lecture(
          "pharm",
          "Lecture 1: Hypertension",
          { learnt: 0, belowTarget: 0 },
          {
            answered: 10,
            correct: 10,
            repeatedErrors: 0,
          },
        ),
      ],
      ["pharm"],
    );
    expect(heatmap.rows[0]!.cells[0]!.mcq.answered).toBe(10);
  });

  it("gives empty cells the none band and counts weak cells", () => {
    const heatmap = weakTopicHeatmap(items, ["path", "pharm"]);
    const pathCardio = heatmap.rows[0]!.cells.find((cell) => cell.system === "Cardiovascular")!;
    expect(pathCardio).toMatchObject({ band: "none", topics: [] });
    expect(pathCardio.mcq.accuracy).toBeNull();
    expect(pathCardio.cards.fadingShare).toBeNull();
    expect(heatmap.rows[0]!.cells.find((cell) => cell.system === "Renal and urinary")!.band).toBe(
      "too-few",
    );
    expect(heatmap.weakCells).toBe(1);
  });

  it("is empty without evidence", () => {
    expect(weakTopicHeatmap([], ["pharm"])).toEqual({ systems: [], rows: [], weakCells: 0 });
  });

  it("caps below-target cards and correct answers at their totals", () => {
    const heatmap = weakTopicHeatmap(
      [
        topic("pharm", "Angina", 5, 9),
        lecture("pharm", "Lecture 2: Angina", { learnt: 5, belowTarget: 9 }),
      ],
      ["pharm"],
    );
    const cell = heatmap.rows[0]!.cells[0]!;
    expect(cell.mcq).toMatchObject({ correct: 5, misses: 0 });
    expect(cell.cards).toMatchObject({ belowTarget: 5, fadingShare: 100 });
  });
});
