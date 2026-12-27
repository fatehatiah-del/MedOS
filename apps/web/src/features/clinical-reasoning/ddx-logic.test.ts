import { describe, expect, it } from "vitest";

import {
  DdxAnswerError,
  gradeDifferentials,
  gradeRedFlags,
  gradeVignette,
  gradeWorkup,
  isAnswerComplete,
} from "./ddx-logic";
import type { Vignette } from "./ddx-types";
import { bi } from "./bilingual";

const t = bi("x", "x");

/** A small fixture so the arithmetic is easy to follow. */
const vignette: Vignette = {
  id: "fixture",
  specialty: "cardiology",
  title: t,
  stem: t,
  vitals: t,
  findings: [
    { id: "f1", text: t, redFlag: true, why: t },
    { id: "f2", text: t, redFlag: true, why: t },
    { id: "f3", text: t, redFlag: false, why: t },
    { id: "f4", text: t, redFlag: false, why: t },
  ],
  diagnoses: [
    { id: "a", name: t, mustNotMiss: true },
    { id: "b", name: t, mustNotMiss: true },
    { id: "c", name: t },
    { id: "d", name: t },
  ],
  topThree: ["a", "b", "c"],
  workup: [
    { id: "w1", name: t, rationale: t },
    { id: "w2", name: t, rationale: t },
  ],
  firstLineWorkupId: "w1",
  explanation: t,
  pearls: [t],
  sourceIds: ["msd-acs"],
};

describe("gradeRedFlags", () => {
  it("scores all hits as full marks", () => {
    expect(gradeRedFlags(vignette, ["f1", "f2"])).toEqual({
      hits: ["f1", "f2"],
      missed: [],
      falseAlarms: [],
      score: 1,
    });
  });

  it("takes a false alarm off a hit and never goes below zero", () => {
    expect(gradeRedFlags(vignette, ["f1", "f3"]).score).toBe(0);
    expect(gradeRedFlags(vignette, ["f3", "f4"]).score).toBe(0);
    expect(gradeRedFlags(vignette, ["f1"])).toMatchObject({ missed: ["f2"], score: 0.5 });
  });

  it("ignores duplicate ticks and rejects unknown findings", () => {
    expect(gradeRedFlags(vignette, ["f1", "f1", "f2"]).score).toBe(1);
    expect(() => gradeRedFlags(vignette, ["nope"])).toThrow(DdxAnswerError);
  });
});

describe("gradeDifferentials", () => {
  it("gives 2 points per exact position", () => {
    const result = gradeDifferentials(vignette, ["a", "b", "c"]);
    expect(result.points).toBe(6);
    expect(result.score).toBe(1);
    expect(result.missedMustNotMiss).toEqual([]);
  });

  it("gives 1 point for a key diagnosis in another position", () => {
    const result = gradeDifferentials(vignette, ["b", "a", "c"]);
    expect(result.picks.map((pick) => pick.verdict)).toEqual(["in-key", "in-key", "exact"]);
    expect(result.points).toBe(4);
  });

  it("reports a must-not-miss diagnosis that was left out", () => {
    const result = gradeDifferentials(vignette, ["a", "c", "d"]);
    expect(result.points).toBe(2 + 0 + 0 + 1);
    expect(result.missedMustNotMiss).toEqual(["b"]);
    expect(result.picks[2]).toMatchObject({ diagnosisId: "d", verdict: "not-in-key", points: 0 });
  });

  it("skips empty slots and rejects duplicates or unknown ids", () => {
    expect(gradeDifferentials(vignette, ["a", "", ""]).points).toBe(2);
    expect(() => gradeDifferentials(vignette, ["a", "a", "b"])).toThrow(DdxAnswerError);
    expect(() => gradeDifferentials(vignette, ["zzz", "a", "b"])).toThrow(DdxAnswerError);
  });
});

describe("gradeWorkup", () => {
  it("is all or nothing", () => {
    expect(gradeWorkup(vignette, "w1")).toMatchObject({ correct: true, score: 1 });
    expect(gradeWorkup(vignette, "w2")).toMatchObject({
      correct: false,
      score: 0,
      correctId: "w1",
    });
    expect(gradeWorkup(vignette, null).score).toBe(0);
    expect(() => gradeWorkup(vignette, "w9")).toThrow(DdxAnswerError);
  });
});

describe("gradeVignette", () => {
  it("weights red flags 35 %, differentials 40 %, workup 25 %", () => {
    expect(
      gradeVignette(vignette, { redFlagIds: ["f1", "f2"], ranked: ["a", "b", "c"], workupId: "w1" })
        .percent,
    ).toBe(100);
    // 0.5 × 35 + (4/6) × 40 + 0 × 25 = 17.5 + 26.67 = 44.17 → 44
    expect(
      gradeVignette(vignette, { redFlagIds: ["f1"], ranked: ["b", "a", "c"], workupId: "w2" })
        .percent,
    ).toBe(44);
  });
});

describe("isAnswerComplete", () => {
  it("needs three different diagnoses and a workup", () => {
    expect(isAnswerComplete({ redFlagIds: [], ranked: ["a", "b", "c"], workupId: "w1" })).toBe(
      true,
    );
    expect(isAnswerComplete({ redFlagIds: [], ranked: ["a", "b", ""], workupId: "w1" })).toBe(
      false,
    );
    expect(isAnswerComplete({ redFlagIds: [], ranked: ["a", "a", "b"], workupId: "w1" })).toBe(
      false,
    );
    expect(isAnswerComplete({ redFlagIds: [], ranked: ["a", "b", "c"], workupId: null })).toBe(
      false,
    );
  });
});
