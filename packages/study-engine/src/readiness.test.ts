import { describe, expect, it } from "vitest";

import {
  type ActivityEvent,
  READINESS_RULES,
  type ReadinessInput,
  UNCLASSIFIED_SYSTEM,
  accuracyBySystem,
  activeDaysWithin,
  activityHeatmap,
  heatLevel,
  readinessBand,
  readinessOf,
  readinessSystemOf,
  weekdayIndex,
} from "./readiness";

const ZONE = "Europe/Berlin";
// A Wednesday, midday in Frankfurt.
const NOW = new Date("2026-12-16T11:00:00Z");
const at = (iso: string, kind: ActivityEvent["kind"] = "flashcard"): ActivityEvent => ({
  at: new Date(iso),
  kind,
});

describe("weekdayIndex", () => {
  it("counts Monday as 0 and Sunday as 6", () => {
    expect(weekdayIndex("2026-12-14")).toBe(0);
    expect(weekdayIndex("2026-12-16")).toBe(2);
    expect(weekdayIndex("2026-12-20")).toBe(6);
  });
});

describe("heatLevel", () => {
  it("is 0 without activity and steps in quarters of the busiest day", () => {
    expect(heatLevel(0, 10)).toBe(0);
    expect(heatLevel(3, 0)).toBe(0);
    expect(heatLevel(1, 10)).toBe(1);
    expect(heatLevel(3, 10)).toBe(2);
    expect(heatLevel(6, 10)).toBe(3);
    expect(heatLevel(10, 10)).toBe(4);
  });
});

describe("activityHeatmap", () => {
  it("lays out whole Monday-first weeks ending with this week", () => {
    const map = activityHeatmap([], NOW, { weeks: 3, timeZone: ZONE });
    expect(map.weeks).toHaveLength(3);
    expect(map.weeks.every((week) => week.length === 7)).toBe(true);
    expect(map.weeks[0]![0]!.date).toBe("2026-11-30");
    expect(map.weeks[2]![6]!.date).toBe("2026-12-20");
    // Thursday to Sunday of this week are still to come.
    expect(map.weeks[2]!.filter((day) => day.future).map((day) => day.date)).toEqual([
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
    expect(map).toMatchObject({ total: 0, activeDays: 0, peak: 0 });
  });

  it("counts events per campus day and kind, ignoring the future and the out-of-range", () => {
    const events = [
      at("2026-12-15T22:30:00Z"), // 23:30 in Frankfurt: still the 15th
      at("2026-12-15T23:30:00Z", "mcq"), // 00:30 on the 16th in Frankfurt
      at("2026-12-16T09:00:00Z", "recall"),
      at("2026-12-16T12:00:00Z"), // after now
      at("2026-01-01T12:00:00Z"), // before the window
    ];
    const map = activityHeatmap(events, NOW, { weeks: 2, timeZone: ZONE });
    const days = map.weeks.flat();
    expect(days.find((day) => day.date === "2026-12-15")).toMatchObject({
      total: 1,
      flashcard: 1,
      level: 2,
    });
    expect(days.find((day) => day.date === "2026-12-16")).toMatchObject({
      total: 2,
      mcq: 1,
      recall: 1,
      level: 4,
    });
    expect(map).toMatchObject({ total: 3, activeDays: 2, peak: 2 });
  });

  it("keeps the number of weeks between 1 and 53", () => {
    expect(activityHeatmap([], NOW, { weeks: 0, timeZone: ZONE }).weeks).toHaveLength(1);
    expect(activityHeatmap([], NOW, { weeks: 99, timeZone: ZONE }).weeks).toHaveLength(53);
    expect(activityHeatmap([], NOW, { timeZone: ZONE }).weeks).toHaveLength(26);
  });
});

describe("activeDaysWithin", () => {
  it("counts distinct campus days in the window ending today", () => {
    const events = [
      at("2026-12-16T08:00:00Z"),
      at("2026-12-16T09:00:00Z"),
      at("2026-12-10T09:00:00Z"),
      at("2026-12-03T09:00:00Z"), // 13 days back: inside 14
      at("2026-12-02T09:00:00Z"), // 14 days back: outside
      at("2026-12-17T09:00:00Z"), // future
    ];
    expect(activeDaysWithin(events, NOW, 14, ZONE)).toBe(3);
    expect(activeDaysWithin(events, NOW, 1, ZONE)).toBe(1);
  });
});

describe("readinessSystemOf", () => {
  it("matches keyword stems at the start of a word, first system first", () => {
    expect(readinessSystemOf("Antihypertensive drugs")).toBe("Cardiovascular");
    expect(readinessSystemOf("Community-acquired pneumonia")).toBe("Respiratory");
    expect(readinessSystemOf("Loop diuretics")).toBe("Renal and urinary");
    expect(readinessSystemOf("Thyroid disorders")).toBe("Endocrine and metabolic");
    expect(readinessSystemOf("Iron deficiency anaemia")).toBe("Blood and immune system");
  });

  it("does not match a stem inside a word, and leaves unknown topics unclassified", () => {
    // "scardi" is not a word start for "cardi".
    expect(readinessSystemOf("Biscardine")).toBe(UNCLASSIFIED_SYSTEM);
    expect(readinessSystemOf("Pharmacokinetics")).toBe(UNCLASSIFIED_SYSTEM);
  });
});

describe("accuracyBySystem", () => {
  const question = (topic: string | null, answered: number, correct: number, lectureId = "l1") => ({
    courseId: "c1",
    lectureId,
    topic,
    answered,
    correct,
  });

  it("groups topics by system, weakest first, unclassified last", () => {
    const systems = accuracyBySystem([
      question("Heart failure", 10, 9),
      question("Asthma", 10, 4),
      question("Kinetics", 10, 1),
      question(null, 5, 0),
    ]);
    expect(systems.map((row) => [row.system, row.accuracy])).toEqual([
      ["Respiratory", 40],
      ["Cardiovascular", 90],
      [UNCLASSIFIED_SYSTEM, 10],
    ]);
  });

  it("merges a topic across letter case and points drilling at the lecture with most wrong answers", () => {
    const [cardio] = accuracyBySystem([
      question("Angina", 4, 3, "l1"),
      question("angina", 6, 1, "l2"),
      question("Heart failure", 2, 2, "l3"),
    ]);
    expect(cardio).toMatchObject({
      system: "Cardiovascular",
      answered: 12,
      correct: 6,
      accuracy: 50,
    });
    expect(cardio!.topics.map((topic) => topic.topic)).toEqual(["Angina", "Heart failure"]);
    expect(cardio!.topics[0]).toMatchObject({
      answered: 10,
      correct: 4,
      accuracy: 40,
      drillLectureId: "l2",
      drillCourseId: "c1",
    });
    // All correct: nothing to drill.
    expect(cardio!.topics[1]!.drillLectureId).toBeNull();
  });

  it("never counts more correct answers than answers, or empty topics", () => {
    const [row] = accuracyBySystem([question("Asthma", 2, 5), question("  ", 3, 1)]);
    expect(row).toMatchObject({ answered: 2, correct: 2, accuracy: 100 });
    expect(accuracyBySystem([question("Asthma", 0, 0)])).toEqual([]);
  });
});

describe("readinessOf", () => {
  const full: ReadinessInput = {
    lectures: 10,
    completedLectures: 6,
    mcqAnswered: 40,
    mcqCorrect: 30,
    reviews30: 50,
    remembered30: 45,
    recallRated: 10,
    recallGoodOrEasy: 7,
    reviewedCards: 20,
    overdueCards: 5,
    activeDays: 7,
    consistencyDays: 14,
  };

  it("averages every component with its evidence", () => {
    const readiness = readinessOf(full);
    expect(readiness.components.map((c) => [c.key, c.value])).toEqual([
      ["coverage", 60],
      ["mcq", 75],
      ["retention", 90],
      ["recall", 70],
      ["backlog", 75],
      ["consistency", 50],
    ]);
    expect(readiness.measured).toBe(6);
    expect(readiness.index).toBe(70);
    expect(readiness.components.find((c) => c.key === "mcq")?.evidence).toBe(
      "30 of 40 answers correct",
    );
    expect(readiness.components.find((c) => c.key === "backlog")?.evidence).toBe(
      "5 cards overdue of 20 reviewed",
    );
  });

  it("leaves out components below their minimum data instead of counting them as zero", () => {
    const readiness = readinessOf({
      ...full,
      mcqAnswered: READINESS_RULES.minMcqAnswers - 1,
      mcqCorrect: 0,
      reviews30: 0,
      remembered30: 0,
      recallRated: 1,
      recallGoodOrEasy: 0,
    });
    expect(readiness.components.filter((c) => c.value === null).map((c) => c.key)).toEqual([
      "mcq",
      "retention",
      "recall",
    ]);
    // Coverage 60, backlog 75, consistency 50.
    expect(readiness.index).toBe(62);
  });

  it("gives no index with fewer than the minimum measured components", () => {
    const readiness = readinessOf({
      ...full,
      lectures: 0,
      completedLectures: 0,
      mcqAnswered: 0,
      reviews30: 0,
      recallRated: 0,
      reviewedCards: 0,
      overdueCards: 0,
    });
    expect(readiness.measured).toBe(1);
    expect(readiness.index).toBeNull();
    expect(readiness.components.find((c) => c.key === "coverage")?.evidence).toBe(
      "0 of 0 lectures marked complete",
    );
  });

  it("caps overdue cards at the reviewed ones", () => {
    const backlog = readinessOf({ ...full, reviewedCards: 2, overdueCards: 9 }).components.find(
      (c) => c.key === "backlog",
    );
    expect(backlog).toMatchObject({ value: 0, evidence: "2 cards overdue of 2 reviewed" });
  });
});

describe("readinessBand", () => {
  it("names the band of an index", () => {
    expect(readinessBand(null)).toBeNull();
    expect(readinessBand(49)).toBe("low");
    expect(readinessBand(50)).toBe("building");
    expect(readinessBand(74)).toBe("building");
    expect(readinessBand(75)).toBe("strong");
  });
});
