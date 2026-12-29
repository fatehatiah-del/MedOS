import { describe, expect, it } from "vitest";

import { bi } from "../clinical-reasoning/bilingual";
import {
  allPaths,
  mainPathIds,
  maxPoints,
  nextStepId,
  pickLimit,
  scoreStep,
  simReducer,
  startSim,
  summarizeSim,
  validateSimCase,
} from "./engine";
import { SIM_STAGES, type SimCase, type SimOption, type SimStage, type SimStep } from "./types";

/*
 * A synthetic case with placeholder text, not medical content. The main path
 * walks the seven stages; option "detour" on the first step branches to an
 * extra presenting step before rejoining.
 */

const t = (text: string) => bi(text, `${text} (de)`);

function option(id: string, points: number, extras: Partial<SimOption> = {}): SimOption {
  return { id, points, text: t(id), feedback: t(`why ${id}`), ...extras };
}

function step(
  id: string,
  stage: SimStage,
  next: string | null,
  extras: Partial<SimStep> = {},
): SimStep {
  return {
    id,
    stage,
    prompt: t(`prompt ${id}`),
    select: "single",
    options: [option("good", 3), option("ok", 1), option("bad", -2, { harmful: true })],
    next,
    teaching: t(`teaching ${id}`),
    ...extras,
  };
}

function makeCase(steps: SimStep[] = defaultSteps()): SimCase {
  return {
    id: "synthetic",
    specialty: "emergency",
    title: t("Synthetic"),
    stem: t("Stem"),
    vitals: t("Vitals"),
    start: "s1",
    steps,
    finalDiagnosis: t("Diagnosis"),
    keyPoints: [t("point")],
    review: "unverified",
  };
}

function defaultSteps(): SimStep[] {
  return [
    step("s1", "presenting", "s2", {
      options: [option("good", 3), option("detour", -2, { harmful: true, next: "s1b" })],
    }),
    step("s1b", "presenting", "s2"),
    step("s2", "history", "s3", {
      select: "multiple",
      maxPicks: 2,
      options: [
        option("a", 2),
        option("b", 2),
        option("c", 1),
        option("d", 0),
        option("e", -2, { harmful: true }),
      ],
    }),
    step("s3", "examination", "s4"),
    step("s4", "investigations", "s5"),
    step("s5", "differential", "s6"),
    step("s6", "diagnosis", "s7"),
    step("s7", "management", null),
  ];
}

const sample = makeCase();
const reduce = simReducer(sample);
const historyStep = sample.steps.find((item) => item.id === "s2")!;

function play(choices: string[][]) {
  let state = startSim(sample);
  for (const picks of choices) {
    for (const pick of picks) state = reduce(state, { type: "toggle", optionId: pick });
    state = reduce(state, { type: "submit" });
    state = reduce(state, { type: "continue" });
  }
  return state;
}

const PERFECT = [["good"], ["a", "b"], ["good"], ["good"], ["good"], ["good"], ["good"]];

describe("step scoring", () => {
  it("caps a multiple-choice step at its best picks", () => {
    expect(pickLimit(historyStep)).toBe(2);
    expect(maxPoints(historyStep)).toBe(4);
    expect(scoreStep(historyStep, ["a", "b"])).toMatchObject({
      earned: 4,
      max: 4,
      verdict: "best",
    });
  });

  it("gives partial credit, lists missed options and flags harmful picks", () => {
    const result = scoreStep(historyStep, ["a", "e"]);
    expect(result).toMatchObject({ earned: 0, verdict: "miss", harmful: ["e"] });
    expect(result.missed).toEqual(["b", "c"]);
    expect(scoreStep(historyStep, ["a", "c"])).toMatchObject({ earned: 3, verdict: "partial" });
  });

  it("never scores below zero on a single-choice step", () => {
    const first = sample.steps[0]!;
    expect(scoreStep(first, ["detour"])).toMatchObject({ earned: 0, max: 3, verdict: "miss" });
  });

  it("follows a single choice's branch, else the default next step", () => {
    const first = sample.steps[0]!;
    expect(nextStepId(first, ["detour"])).toBe("s1b");
    expect(nextStepId(first, ["good"])).toBe("s2");
    expect(nextStepId(historyStep, ["a"])).toBe("s3");
  });
});

describe("the simulator reducer", () => {
  it("starts on the first step with nothing chosen", () => {
    expect(startSim(sample)).toEqual({
      caseId: "synthetic",
      stepId: "s1",
      phase: "choosing",
      selected: [],
      results: [],
    });
  });

  it("replaces the pick on a single-choice step and ignores unknown options", () => {
    let state = reduce(startSim(sample), { type: "toggle", optionId: "good" });
    state = reduce(state, { type: "toggle", optionId: "detour" });
    expect(state.selected).toEqual(["detour"]);
    expect(reduce(state, { type: "toggle", optionId: "nope" })).toBe(state);
  });

  it("will not submit an empty answer", () => {
    const state = startSim(sample);
    expect(reduce(state, { type: "submit" })).toBe(state);
    expect(reduce(state, { type: "continue" })).toBe(state);
  });

  it("respects the pick limit and lets a pick be undone", () => {
    let state = play([["good"]]);
    expect(state.stepId).toBe("s2");
    for (const pick of ["a", "b", "c"]) state = reduce(state, { type: "toggle", optionId: pick });
    expect(state.selected).toEqual(["a", "b"]);
    state = reduce(state, { type: "toggle", optionId: "a" });
    expect(state.selected).toEqual(["b"]);
  });

  it("locks the answer while the feedback is shown", () => {
    let state = reduce(startSim(sample), { type: "toggle", optionId: "good" });
    state = reduce(state, { type: "submit" });
    expect(state.phase).toBe("feedback");
    expect(reduce(state, { type: "toggle", optionId: "detour" })).toBe(state);
    expect(reduce(state, { type: "submit" })).toBe(state);
  });

  it("runs the main path to the end with full marks", () => {
    const state = play(PERFECT);
    expect(state.phase).toBe("done");
    expect(state.results.map((result) => result.stepId)).toEqual(mainPathIds(sample));
    const summary = summarizeSim(sample, state);
    expect(summary).toMatchObject({
      percent: 100,
      harmfulChoices: 0,
      branched: false,
      steps: 7,
      bestSteps: 7,
    });
    expect(summary.byStage.map((row) => row.stage)).toEqual([...SIM_STAGES]);
  });

  it("takes the branch and counts it in the summary", () => {
    const state = play([["detour"], ["good"], ...PERFECT.slice(1)]);
    expect(state.results.map((result) => result.stepId).slice(0, 3)).toEqual(["s1", "s1b", "s2"]);
    const summary = summarizeSim(sample, state);
    expect(summary.branched).toBe(true);
    expect(summary.harmfulChoices).toBe(1);
    // 22 of 25: the detour scored 0 of 3.
    expect(summary).toMatchObject({ earned: 22, max: 25, percent: 88 });
    expect(summary.byStage[0]).toEqual({ stage: "presenting", earned: 3, max: 6 });
  });

  it("restarts from the beginning", () => {
    const state = play(PERFECT);
    expect(reduce(state, { type: "restart" })).toEqual(startSim(sample));
  });

  it("reports a score of zero when nothing was answered", () => {
    expect(summarizeSim(sample, startSim(sample)).percent).toBe(0);
  });
});

describe("case validation", () => {
  it("accepts a well-formed case and lists both routes", () => {
    expect(validateSimCase(sample)).toEqual([]);
    expect(allPaths(sample)).toHaveLength(2);
  });

  it("reports missing links, duplicate ids and branching multiple-choice steps", () => {
    const steps = defaultSteps();
    steps[2] = { ...steps[2]!, options: [option("a", 2, { next: "s3" }), option("b", 1)] };
    steps[3] = { ...steps[3]!, next: "nowhere" };
    steps.push(step("s7", "management", null));
    const problems = validateSimCase(makeCase(steps));
    expect(problems).toContain("duplicate step ids");
    expect(problems).toContain("s2: only single-choice options may branch");
    expect(problems).toContain('s3: links to missing step "nowhere"');
  });

  it("reports a step without scoring options or with too few options", () => {
    const steps = defaultSteps();
    steps[3] = { ...steps[3]!, options: [option("only", 0)] };
    const problems = validateSimCase(makeCase(steps));
    expect(problems).toContain("s3: needs at least two options");
    expect(problems).toContain("s3: no option scores points");
  });

  it("reports loops and unreachable steps", () => {
    const looped = defaultSteps();
    looped[3] = { ...looped[3]!, next: "s2" };
    expect(validateSimCase(makeCase(looped))).toContain("the steps form a loop");

    const orphan = [...defaultSteps(), step("orphan", "management", null)];
    expect(validateSimCase(makeCase(orphan))).toContain("orphan: cannot be reached");
  });

  it("reports routes that skip a stage or go backwards", () => {
    const skipped = defaultSteps().filter((item) => item.id !== "s5");
    skipped[4] = { ...skipped[4]!, next: "s6" };
    expect(
      validateSimCase(makeCase(skipped)).some((p) => p.startsWith("route skips differential")),
    ).toBe(true);

    const backwards = defaultSteps();
    backwards[1] = { ...backwards[1]!, stage: "history", next: "s2" };
    backwards[2] = { ...backwards[2]!, stage: "presenting" };
    expect(
      validateSimCase(makeCase(backwards)).some((p) => p.startsWith("route goes back a stage")),
    ).toBe(true);
  });

  it("reports a missing start step and an out-of-range pick limit", () => {
    const steps = defaultSteps();
    steps[2] = { ...steps[2]!, maxPicks: 9 };
    const problems = validateSimCase({ ...makeCase(steps), start: "missing" });
    expect(problems).toContain('start step "missing" does not exist');
    expect(problems).toContain("s2: maxPicks out of range");
  });
});
