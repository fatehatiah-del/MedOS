import { describe, expect, it } from "vitest";

import type { Bilingual } from "../clinical-reasoning/bilingual";
import { VERIFY_MARKER, hasUnmarkedFigure } from "../clinical-reasoning/bilingual";
import { VIGNETTES } from "../clinical-reasoning/ddx-vignettes";
import { SIM_CASES, SIM_SPECIALTY_LABELS } from "./cases";
import { allPaths, simReducer, startSim, stepById, summarizeSim, validateSimCase } from "./engine";
import type { SimCase } from "./types";

/** Names that contain a digit but are not figures to verify. */
const NAMES_WITH_DIGITS = /type 1 diabetes|Typ-1-Diabetes|SGLT2|HbA1c/g;
const unmarked = (text: string) => hasUnmarkedFigure(text.replaceAll(NAMES_WITH_DIGITS, ""));

function teachingTexts(simCase: SimCase): Bilingual[] {
  return [
    ...simCase.keyPoints,
    ...simCase.steps.flatMap((step) => [
      step.teaching,
      ...step.options.flatMap((option) => [option.text, option.feedback]),
    ]),
  ];
}

function allTexts(simCase: SimCase): Bilingual[] {
  return [
    simCase.title,
    simCase.stem,
    simCase.vitals,
    simCase.finalDiagnosis,
    ...teachingTexts(simCase),
    ...simCase.steps.flatMap((step) => [step.prompt, ...(step.info ? [step.info] : [])]),
  ];
}

/** Plays a case choosing the best options at every step. */
function playBest(simCase: SimCase) {
  const reduce = simReducer(simCase);
  let state = startSim(simCase);
  let guard = 0;
  while (state.phase !== "done" && guard++ < 50) {
    const step = stepById(simCase, state.stepId)!;
    const best = [...step.options]
      .filter((option) => option.points > 0 && !option.next)
      .sort((a, b) => b.points - a.points)
      .slice(0, step.select === "single" ? 1 : (step.maxPicks ?? step.options.length));
    for (const option of best) state = reduce(state, { type: "toggle", optionId: option.id });
    state = reduce(state, { type: "submit" });
    state = reduce(state, { type: "continue" });
  }
  return state;
}

describe("the seed cases", () => {
  it("ships six cases with unique ids, one per specialty", () => {
    expect(SIM_CASES).toHaveLength(6);
    expect(new Set(SIM_CASES.map((item) => item.id)).size).toBe(6);
    expect(new Set(SIM_CASES.map((item) => item.specialty))).toEqual(
      new Set(Object.keys(SIM_SPECIALTY_LABELS)),
    );
  });

  it("does not reuse a DDx trainer vignette", () => {
    const vignetteIds = new Set(VIGNETTES.map((vignette) => vignette.id));
    const vignetteTitles = new Set(VIGNETTES.map((vignette) => vignette.title.en));
    for (const simCase of SIM_CASES) {
      expect(vignetteIds.has(simCase.id)).toBe(false);
      expect(vignetteTitles.has(simCase.title.en)).toBe(false);
    }
  });

  it.each(SIM_CASES.map((item) => [item.id, item] as const))(
    "%s is structurally valid: every route visits all seven stages in order",
    (_id, simCase) => {
      expect(validateSimCase(simCase)).toEqual([]);
    },
  );

  it.each(SIM_CASES.map((item) => [item.id, item] as const))(
    "%s has at least one branch and every step is on some route",
    (_id, simCase) => {
      const paths = allPaths(simCase);
      expect(paths.length).toBeGreaterThan(1);
      const onRoute = new Set(paths.flat());
      expect(simCase.steps.every((step) => onRoute.has(step.id))).toBe(true);
    },
  );

  it.each(SIM_CASES.map((item) => [item.id, item] as const))(
    "%s is marked unverified and has no unmarked figure in its teaching text",
    (_id, simCase) => {
      expect(simCase.review).toBe("unverified");
      for (const text of teachingTexts(simCase)) {
        expect(unmarked(text.en), text.en).toBe(false);
        expect(unmarked(text.de), text.de).toBe(false);
      }
    },
  );

  it.each(SIM_CASES.map((item) => [item.id, item] as const))(
    "%s carries the same number of VERIFY markers in English and German",
    (_id, simCase) => {
      const count = (text: string) => text.split(VERIFY_MARKER).length - 1;
      for (const text of allTexts(simCase)) {
        expect(count(text.de), text.en).toBe(count(text.en));
      }
      const total = teachingTexts(simCase).reduce((sum, text) => sum + count(text.en), 0);
      expect(total).toBeGreaterThan(0);
    },
  );

  it.each(SIM_CASES.map((item) => [item.id, item] as const))(
    "%s has English and German text everywhere",
    (_id, simCase) => {
      for (const text of allTexts(simCase)) {
        expect(text.en.trim(), JSON.stringify(text)).not.toBe("");
        expect(text.de.trim(), JSON.stringify(text)).not.toBe("");
      }
    },
  );

  it.each(SIM_CASES.map((item) => [item.id, item] as const))(
    "%s marks every negative-scoring option it calls harmful, and every harmful option scores below zero",
    (_id, simCase) => {
      for (const option of simCase.steps.flatMap((step) => step.options)) {
        if (option.harmful) expect(option.points).toBeLessThan(0);
      }
    },
  );

  it.each(SIM_CASES.map((item) => [item.id, item] as const))(
    "%s scores 100 % with no harm when the best answer is chosen each time",
    (_id, simCase) => {
      const state = playBest(simCase);
      expect(state.phase).toBe("done");
      expect(summarizeSim(simCase, state)).toMatchObject({
        percent: 100,
        harmfulChoices: 0,
        branched: false,
      });
    },
  );
});
