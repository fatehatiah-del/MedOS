import { SIM_STAGES, type SimCase, type SimOption, type SimStage, type SimStep } from "./types";

/*
 * The simulator as a pure reducer, so the branching and scoring rules are
 * testable without a browser. A run moves through three phases per step:
 * choosing options, reading the feedback, then continuing to the next step
 * (the chosen option's branch, or the step's default). The run ends when a
 * step has no next step.
 */

export type SimPhase = "choosing" | "feedback" | "done";
export type StepVerdict = "best" | "partial" | "miss";

export interface StepResult {
  stepId: string;
  stage: SimStage;
  chosen: string[];
  earned: number;
  max: number;
  verdict: StepVerdict;
  /** Ids of the harmful options that were chosen. */
  harmful: string[];
  /** Ids of the point-scoring options that were left out. */
  missed: string[];
}

export interface SimState {
  caseId: string;
  stepId: string;
  phase: SimPhase;
  selected: string[];
  results: StepResult[];
}

export type SimAction =
  | { type: "toggle"; optionId: string }
  | { type: "submit" }
  | { type: "continue" }
  | { type: "restart" };

export function stepById(simCase: SimCase, stepId: string): SimStep | undefined {
  return simCase.steps.find((step) => step.id === stepId);
}

export function startSim(simCase: SimCase): SimState {
  return {
    caseId: simCase.id,
    stepId: simCase.start,
    phase: "choosing",
    selected: [],
    results: [],
  };
}

/** How many options the student may pick at a step. */
export function pickLimit(step: SimStep): number {
  return step.select === "single" ? 1 : (step.maxPicks ?? step.options.length);
}

/** The best score a step allows: the best option, or the best `maxPicks` options together. */
export function maxPoints(step: SimStep): number {
  const positive = step.options
    .map((option) => option.points)
    .filter((points) => points > 0)
    .sort((a, b) => b - a);
  return positive.slice(0, pickLimit(step)).reduce((sum, points) => sum + points, 0);
}

export function scoreStep(step: SimStep, chosen: readonly string[]): StepResult {
  const picked = step.options.filter((option) => chosen.includes(option.id));
  const max = maxPoints(step);
  const raw = picked.reduce((sum, option) => sum + option.points, 0);
  const earned = Math.max(0, Math.min(max, raw));
  const verdict: StepVerdict = max > 0 && earned === max ? "best" : earned > 0 ? "partial" : "miss";
  return {
    stepId: step.id,
    stage: step.stage,
    chosen: picked.map((option) => option.id),
    earned,
    max,
    verdict,
    harmful: picked.filter((option) => option.harmful).map((option) => option.id),
    missed: step.options
      .filter((option) => option.points > 0 && !chosen.includes(option.id))
      .map((option) => option.id),
  };
}

/** The step after this one: a single choice's branch, else the step's default. */
export function nextStepId(step: SimStep, chosen: readonly string[]): string | null {
  if (step.select === "single") {
    const option = step.options.find((item) => item.id === chosen[0]);
    if (option?.next) return option.next;
  }
  return step.next;
}

export function simReducer(simCase: SimCase) {
  return function reduce(state: SimState, action: SimAction): SimState {
    if (action.type === "restart") return startSim(simCase);
    const step = stepById(simCase, state.stepId);
    if (!step) return state;

    switch (action.type) {
      case "toggle": {
        if (state.phase !== "choosing") return state;
        if (!step.options.some((option) => option.id === action.optionId)) return state;
        if (step.select === "single") return { ...state, selected: [action.optionId] };
        if (state.selected.includes(action.optionId)) {
          return { ...state, selected: state.selected.filter((id) => id !== action.optionId) };
        }
        if (state.selected.length >= pickLimit(step)) return state;
        return { ...state, selected: [...state.selected, action.optionId] };
      }
      case "submit":
        if (state.phase !== "choosing" || state.selected.length === 0) return state;
        return {
          ...state,
          phase: "feedback",
          results: [...state.results, scoreStep(step, state.selected)],
        };
      case "continue": {
        if (state.phase !== "feedback") return state;
        const next = nextStepId(step, state.selected);
        if (next === null || !stepById(simCase, next)) return { ...state, phase: "done" };
        return { ...state, stepId: next, phase: "choosing", selected: [] };
      }
    }
  };
}

export interface SimSummary {
  earned: number;
  max: number;
  percent: number;
  harmfulChoices: number;
  bestSteps: number;
  steps: number;
  /** Earned and available points per stage, in stage order, for the stages visited. */
  byStage: { stage: SimStage; earned: number; max: number }[];
  /** True when the run left the main path at least once. */
  branched: boolean;
}

export function summarizeSim(simCase: SimCase, state: SimState): SimSummary {
  const earned = state.results.reduce((sum, result) => sum + result.earned, 0);
  const max = state.results.reduce((sum, result) => sum + result.max, 0);
  const byStage = SIM_STAGES.flatMap((stage) => {
    const inStage = state.results.filter((result) => result.stage === stage);
    if (inStage.length === 0) return [];
    return [
      {
        stage,
        earned: inStage.reduce((sum, result) => sum + result.earned, 0),
        max: inStage.reduce((sum, result) => sum + result.max, 0),
      },
    ];
  });
  const mainPath = new Set(mainPathIds(simCase));
  return {
    earned,
    max,
    percent: max === 0 ? 0 : Math.round((earned / max) * 100),
    harmfulChoices: state.results.reduce((sum, result) => sum + result.harmful.length, 0),
    bestSteps: state.results.filter((result) => result.verdict === "best").length,
    steps: state.results.length,
    byStage,
    branched: state.results.some((result) => !mainPath.has(result.stepId)),
  };
}

/** The ids on the path that follows each step's default next step. */
export function mainPathIds(simCase: SimCase): string[] {
  const ids: string[] = [];
  let current: string | null = simCase.start;
  while (current !== null && !ids.includes(current)) {
    ids.push(current);
    current = stepById(simCase, current)?.next ?? null;
  }
  return ids;
}

/** Every route from the start to an end, as lists of step ids. Assumes a valid (acyclic) case. */
export function allPaths(simCase: SimCase): string[][] {
  const paths: string[][] = [];
  const walk = (stepId: string, trail: string[]) => {
    const step = stepById(simCase, stepId);
    if (!step || trail.includes(stepId)) return;
    const here = [...trail, stepId];
    const targets = new Set<string | null>([step.next]);
    for (const option of step.options) if (option.next) targets.add(option.next);
    for (const target of targets) {
      if (target === null) paths.push(here);
      else walk(target, here);
    }
  };
  walk(simCase.start, []);
  return paths;
}

function optionTargets(step: SimStep): string[] {
  return step.options.flatMap((option: SimOption) => (option.next ? [option.next] : []));
}

/**
 * Structural checks for a case: ids are unique, every link resolves, the graph
 * has no loops, every step is reachable, and every route visits all seven
 * stages in order and ends at management. Returns the problems found.
 */
export function validateSimCase(simCase: SimCase): string[] {
  const problems: string[] = [];
  const ids = simCase.steps.map((step) => step.id);
  const known = new Set(ids);
  if (known.size !== ids.length) problems.push("duplicate step ids");
  if (!known.has(simCase.start)) problems.push(`start step "${simCase.start}" does not exist`);

  for (const step of simCase.steps) {
    const optionIds = step.options.map((option) => option.id);
    if (new Set(optionIds).size !== optionIds.length) {
      problems.push(`${step.id}: duplicate option ids`);
    }
    if (step.options.length < 2) problems.push(`${step.id}: needs at least two options`);
    if (maxPoints(step) <= 0) problems.push(`${step.id}: no option scores points`);
    if (step.select === "multiple") {
      if (optionTargets(step).length > 0) {
        problems.push(`${step.id}: only single-choice options may branch`);
      }
      if (
        step.maxPicks !== undefined &&
        (step.maxPicks < 1 || step.maxPicks > step.options.length)
      ) {
        problems.push(`${step.id}: maxPicks out of range`);
      }
    }
    for (const target of [step.next, ...optionTargets(step)]) {
      if (target !== null && !known.has(target)) {
        problems.push(`${step.id}: links to missing step "${target}"`);
      }
    }
  }
  if (problems.length > 0) return problems;

  // Loops: depth-first search with a stack of steps on the current route.
  const onRoute = new Set<string>();
  const done = new Set<string>();
  let loop = false;
  const visit = (stepId: string) => {
    if (onRoute.has(stepId)) {
      loop = true;
      return;
    }
    if (done.has(stepId)) return;
    onRoute.add(stepId);
    const step = stepById(simCase, stepId);
    if (step) for (const target of [step.next, ...optionTargets(step)]) if (target) visit(target);
    onRoute.delete(stepId);
    done.add(stepId);
  };
  visit(simCase.start);
  if (loop) return [...problems, "the steps form a loop"];

  for (const id of ids) if (!done.has(id)) problems.push(`${id}: cannot be reached`);

  for (const path of allPaths(simCase)) {
    const stages = path.map((id) => stepById(simCase, id)!.stage);
    const order = stages.map((stage) => SIM_STAGES.indexOf(stage));
    const label = path.join(" → ");
    if (order.some((value, index) => index > 0 && value < order[index - 1]!)) {
      problems.push(`route goes back a stage: ${label}`);
    }
    for (const stage of SIM_STAGES) {
      if (!stages.includes(stage)) problems.push(`route skips ${stage}: ${label}`);
    }
  }
  return problems;
}
