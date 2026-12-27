import type { ReadinessCourse, ReadinessData } from "@medos/database";
import type { Weakness } from "@medos/study-engine";
import { describe, expect, it } from "vitest";

import {
  CONSISTENCY_DAYS,
  HEATMAP_WEEKS,
  buildReadinessView,
  drillTarget,
  totalCounts,
} from "./logic";

const NOW = new Date("2026-12-16T11:00:00Z");
const ZONE = "Europe/Berlin";

const course = (
  id: string,
  slug: string,
  counts: Partial<ReadinessCourse> = {},
): ReadinessCourse => ({
  id,
  slug,
  name: slug,
  shortName: slug,
  colorToken: null,
  lectures: 0,
  completedLectures: 0,
  mcqAnswered: 0,
  mcqCorrect: 0,
  reviews30: 0,
  remembered30: 0,
  recallRated: 0,
  recallGoodOrEasy: 0,
  reviewedCards: 0,
  overdueCards: 0,
  ...counts,
});

const weakness = (over: Partial<Weakness>): Weakness => ({
  key: "k",
  kind: "topic",
  label: "Receptors",
  courseId: "c1",
  lectureId: null,
  evidence: [{ signal: "mcq-accuracy", text: "MCQ accuracy: 25% (4 answers)" }],
  context: [],
  difficultId: null,
  ...over,
});

const data: ReadinessData = {
  since: new Date("2026-06-01T00:00:00Z"),
  courses: [
    course("c1", "pharmacology", {
      lectures: 4,
      completedLectures: 2,
      mcqAnswered: 20,
      mcqCorrect: 15,
      reviews30: 10,
      remembered30: 8,
      reviewedCards: 10,
      overdueCards: 2,
    }),
    course("c2", "pathology", { lectures: 6, completedLectures: 3 }),
  ],
  events: [
    { at: new Date("2026-12-15T09:00:00Z"), kind: "flashcard", courseId: "c1" },
    { at: new Date("2026-12-16T09:00:00Z"), kind: "mcq", courseId: "c1" },
    { at: new Date("2026-12-10T09:00:00Z"), kind: "recall", courseId: "c2" },
  ],
  questions: [
    {
      courseId: "c1",
      lectureId: "l1",
      resourceId: "r1",
      topic: "Asthma",
      answered: 10,
      correct: 4,
    },
    {
      courseId: "c1",
      lectureId: "l2",
      resourceId: "r2",
      topic: "Kinetics",
      answered: 10,
      correct: 9,
    },
  ],
};

describe("totalCounts", () => {
  it("adds every course's counts", () => {
    expect(totalCounts(data.courses)).toMatchObject({
      lectures: 10,
      completedLectures: 5,
      mcqAnswered: 20,
      overdueCards: 2,
    });
    expect(totalCounts([])).toMatchObject({ lectures: 0, reviews30: 0 });
  });
});

describe("drillTarget", () => {
  const link = { id: "c1", slug: "pharmacology", shortName: "Pharm", colorToken: null };

  it("opens Smart Study filtered to the weak topic, lecture or course", () => {
    expect(drillTarget({ kind: "topic", label: "Beta blockers", lectureId: "l1" }, link)).toEqual({
      href: "/smart-study?course=pharmacology&topic=Beta+blockers",
      action: "Drill topic",
    });
    expect(drillTarget({ kind: "lecture", label: "L1", lectureId: "l1" }, link)).toEqual({
      href: "/smart-study?course=pharmacology&lecture=l1",
      action: "Drill lecture",
    });
    expect(drillTarget({ kind: "concept", label: "Receptor", lectureId: "l2" }, link)).toEqual({
      href: "/smart-study?course=pharmacology&lecture=l2",
      action: "Drill lecture",
    });
    expect(drillTarget({ kind: "concept", label: "Receptor", lectureId: null }, link)).toEqual({
      href: "/smart-study?course=pharmacology",
      action: "Drill course",
    });
  });

  it("has nothing to link outside the semester's courses", () => {
    expect(drillTarget({ kind: "topic", label: "x", lectureId: null }, undefined)).toBeNull();
  });
});

describe("buildReadinessView", () => {
  const view = buildReadinessView(
    data,
    [
      weakness({ key: "a" }),
      weakness({ key: "b", courseId: "elsewhere" }),
      weakness({ key: "c", kind: "lecture", lectureId: "l1", label: "L1" }),
    ],
    NOW,
    ZONE,
  );

  it("builds the semester's readiness from all courses and all activity", () => {
    const value = (key: string) => view.semester.components.find((c) => c.key === key)?.value;
    expect(value("coverage")).toBe(50);
    expect(value("mcq")).toBe(75);
    expect(value("retention")).toBe(80);
    expect(value("backlog")).toBe(80);
    // Three days with activity in the last 14.
    expect(view.semester.components.find((c) => c.key === "consistency")?.evidence).toBe(
      `3 of the last ${CONSISTENCY_DAYS} days with study activity`,
    );
    expect(view.semester.index).not.toBeNull();
  });

  it("builds each course's readiness from its own activity only", () => {
    const [pharm, path] = view.specialties;
    expect(pharm).toMatchObject({ mcqAccuracy: 75, retention30: 80, overdueCards: 2 });
    expect(pharm!.readiness.components.find((c) => c.key === "consistency")?.value).toBe(14);
    expect(path).toMatchObject({ mcqAccuracy: null, retention30: null });
    // Coverage and consistency only: too little for an index.
    expect(path!.readiness.index).toBeNull();
  });

  it("lays out the heatmap and the organ systems", () => {
    expect(view.heatmap.weeks).toHaveLength(HEATMAP_WEEKS);
    expect(view.heatmap.total).toBe(3);
    expect(view.systems.map((system) => system.system)).toEqual([
      "Respiratory",
      "General and unclassified",
    ]);
    expect(view.systems[0]!.topics[0]).toMatchObject({ drillLectureId: "l1", drillCourseId: "c1" });
  });

  it("links each weak area in the semester to where to drill it", () => {
    expect(view.drills.map((drill) => [drill.key, drill.action, drill.href])).toEqual([
      ["a", "Drill topic", "/smart-study?course=pharmacology&topic=Receptors"],
      ["c", "Drill lecture", "/smart-study?course=pharmacology&lecture=l1"],
    ]);
    expect(view.drills[0]!.reason).toBe("MCQ accuracy: 25% (4 answers)");
  });

  it("limits the number of drill links", () => {
    const many = Array.from({ length: 20 }, (_, index) => weakness({ key: `w${index}` }));
    expect(buildReadinessView(data, many, NOW, ZONE, { drillLimit: 5 }).drills).toHaveLength(5);
  });
});
