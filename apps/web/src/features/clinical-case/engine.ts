import {
  type CaseStage,
  type ClinicalCase,
  type RubricItem,
  STAGE_LABELS,
  rubricTotal,
} from "./case-file";

/*
 * The case runner as a pure reducer, so every rule is testable without a
 * browser. Practice mode lets the student move back and reveal each stage's
 * model answer as they go. OSCE mode is timed against the station's minutes,
 * moves forward only, keeps model answers hidden until the station ends, and
 * then asks for the rubric to be marked (by the student or a peer examiner).
 * Time always comes in as an argument; the reducer never reads the clock.
 */

export type RunMode = "practice" | "osce";
export type RunPhase = "stages" | "marking" | "summary";
export type EndReason = "completed" | "time-up";

export interface StageProgress {
  hintsShown: number;
  answerShown: boolean;
  response: string;
  /** Time spent in the stage, not counting the current visit. */
  timeMs: number;
}

export interface RunState {
  caseId: string;
  mode: RunMode;
  phase: RunPhase;
  /** The stage on screen while phase is "stages". */
  stage: number;
  startedAt: number;
  /** When the current stage was entered. */
  stageEnteredAt: number;
  endedAt: number | null;
  endReason: EndReason | null;
  stages: StageProgress[];
  /** Rubric item id → achieved. */
  marks: Record<string, boolean>;
}

export type RunAction =
  | { type: "hint"; now: number }
  | { type: "reveal-answer"; now: number }
  | { type: "respond"; text: string; now: number }
  | { type: "next"; now: number }
  | { type: "back"; now: number }
  | { type: "end-stages"; now: number }
  | { type: "tick"; now: number }
  | { type: "mark"; itemId: string; achieved: boolean }
  | { type: "finish"; now: number };

export const MAX_RESPONSE = 4000;

export function startRun(clinicalCase: ClinicalCase, mode: RunMode, now: number): RunState {
  const timed = mode === "osce" && clinicalCase.osce !== null;
  return {
    caseId: clinicalCase.id,
    mode: timed ? "osce" : "practice",
    phase: "stages",
    stage: 0,
    startedAt: now,
    stageEnteredAt: now,
    endedAt: null,
    endReason: null,
    stages: clinicalCase.stages.map(() => ({
      hintsShown: 0,
      answerShown: false,
      response: "",
      timeMs: 0,
    })),
    marks: {},
  };
}

/** Milliseconds left on an OSCE station, or null when the run is untimed. */
export function remainingMs(
  clinicalCase: ClinicalCase,
  state: RunState,
  now: number,
): number | null {
  if (state.mode !== "osce" || !clinicalCase.osce) return null;
  const end = state.endedAt ?? now;
  return Math.max(0, clinicalCase.osce.minutes * 60_000 - (end - state.startedAt));
}

export function elapsedMs(state: RunState, now: number): number {
  return (state.endedAt ?? now) - state.startedAt;
}

function updateStage(state: RunState, update: (stage: StageProgress) => StageProgress): RunState {
  return {
    ...state,
    stages: state.stages.map((stage, index) => (index === state.stage ? update(stage) : stage)),
  };
}

/** Closes the visit to the current stage, adding its time. */
function leaveStage(state: RunState, now: number): RunState {
  const spent = Math.max(0, now - state.stageEnteredAt);
  return {
    ...updateStage(state, (stage) => ({ ...stage, timeMs: stage.timeMs + spent })),
    stageEnteredAt: now,
  };
}

/** Ends the stages: marking if the case has a rubric, else the summary. */
function endStages(clinicalCase: ClinicalCase, state: RunState, now: number, reason: EndReason) {
  const left = leaveStage(state, now);
  return {
    ...left,
    phase: clinicalCase.osce ? ("marking" as const) : ("summary" as const),
    endedAt: now,
    endReason: reason,
  };
}

export function runReducer(clinicalCase: ClinicalCase) {
  return function reduce(state: RunState, action: RunAction): RunState {
    if (action.type === "mark") {
      if (state.phase !== "marking") return state;
      if (!clinicalCase.osce?.rubric.some((item) => item.id === action.itemId)) return state;
      return { ...state, marks: { ...state.marks, [action.itemId]: action.achieved } };
    }
    if (action.type === "finish") {
      return state.phase === "marking" ? { ...state, phase: "summary" } : state;
    }
    if (state.phase !== "stages") return state;

    const limit = remainingMs(clinicalCase, state, action.now);
    if (limit === 0 && clinicalCase.osce) {
      // The station ends at its deadline, however late the clock noticed.
      const deadline = state.startedAt + clinicalCase.osce.minutes * 60_000;
      return endStages(clinicalCase, state, Math.min(action.now, deadline), "time-up");
    }

    const current = clinicalCase.stages[state.stage];
    if (!current) return state;
    const last = state.stage === clinicalCase.stages.length - 1;

    switch (action.type) {
      case "tick":
        return state;
      case "hint":
        return updateStage(state, (stage) => ({
          ...stage,
          hintsShown: Math.min(current.hints.length, stage.hintsShown + 1),
        }));
      case "reveal-answer":
        // In an OSCE the model answers wait until the station is over.
        return state.mode === "osce"
          ? state
          : updateStage(state, (stage) => ({ ...stage, answerShown: true }));
      case "respond":
        return updateStage(state, (stage) => ({
          ...stage,
          response: action.text.slice(0, MAX_RESPONSE),
        }));
      case "next":
        if (last) return endStages(clinicalCase, state, action.now, "completed");
        return { ...leaveStage(state, action.now), stage: state.stage + 1 };
      case "back":
        if (state.mode === "osce" || state.stage === 0) return state;
        return { ...leaveStage(state, action.now), stage: state.stage - 1 };
      case "end-stages":
        return endStages(clinicalCase, state, action.now, "completed");
    }
  };
}

export interface RunScore {
  achieved: number;
  total: number;
  percent: number;
  /** Only when the station's source gives a pass mark. */
  passed: boolean | null;
}

export function scoreRun(clinicalCase: ClinicalCase, state: RunState): RunScore | null {
  const station = clinicalCase.osce;
  if (!station) return null;
  const total = rubricTotal(station);
  const achieved = station.rubric.reduce(
    (sum, item) => sum + (state.marks[item.id] ? item.points : 0),
    0,
  );
  const percent = total === 0 ? 0 : Math.round((achieved / total) * 1000) / 10;
  return {
    achieved,
    total,
    percent,
    passed: station.passPercent === null ? null : percent >= station.passPercent,
  };
}

export interface RunSummary {
  format: "medos-case-attempt";
  version: 1;
  caseId: string;
  title: string;
  source: string;
  mode: RunMode;
  startedAt: string;
  endedAt: string;
  endReason: EndReason;
  elapsedSeconds: number;
  timeLimitMinutes: number | null;
  hintsUsed: number;
  stages: {
    kind: CaseStage["kind"];
    title: string;
    seconds: number;
    hintsUsed: number;
    hintsAvailable: number;
    modelAnswerViewedEarly: boolean;
    response: string;
  }[];
  score: RunScore | null;
  rubric: (Pick<RubricItem, "id" | "criterion" | "points" | "stage"> & { achieved: boolean })[];
}

const seconds = (ms: number) => Math.round(ms / 1000);

export function summarizeRun(clinicalCase: ClinicalCase, state: RunState): RunSummary {
  const endedAt = state.endedAt ?? state.startedAt;
  return {
    format: "medos-case-attempt",
    version: 1,
    caseId: clinicalCase.id,
    title: clinicalCase.title,
    source: clinicalCase.source,
    mode: state.mode,
    startedAt: new Date(state.startedAt).toISOString(),
    endedAt: new Date(endedAt).toISOString(),
    endReason: state.endReason ?? "completed",
    elapsedSeconds: seconds(endedAt - state.startedAt),
    timeLimitMinutes: state.mode === "osce" ? (clinicalCase.osce?.minutes ?? null) : null,
    hintsUsed: state.stages.reduce((sum, stage) => sum + stage.hintsShown, 0),
    stages: clinicalCase.stages.map((stage, index) => {
      const progress = state.stages[index];
      return {
        kind: stage.kind,
        title: stage.title,
        seconds: seconds(progress?.timeMs ?? 0),
        hintsUsed: progress?.hintsShown ?? 0,
        hintsAvailable: stage.hints.length,
        modelAnswerViewedEarly: progress?.answerShown ?? false,
        response: progress?.response ?? "",
      };
    }),
    score: scoreRun(clinicalCase, state),
    rubric: (clinicalCase.osce?.rubric ?? []).map((item) => ({
      id: item.id,
      criterion: item.criterion,
      points: item.points,
      stage: item.stage,
      achieved: state.marks[item.id] === true,
    })),
  };
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/** The summary as Markdown, for notes or a tutor. */
export function summaryMarkdown(summary: RunSummary): string {
  const lines = [
    `# ${summary.title}`,
    "",
    `- Source: ${summary.source}`,
    `- Mode: ${summary.mode === "osce" ? "OSCE station (timed)" : "Practice"}`,
    `- Started: ${summary.startedAt}`,
    `- Time: ${formatDuration(summary.elapsedSeconds)}${
      summary.timeLimitMinutes === null ? "" : ` of ${summary.timeLimitMinutes}:00`
    }${summary.endReason === "time-up" ? " (time ran out)" : ""}`,
    `- Hints used: ${summary.hintsUsed}`,
  ];
  if (summary.score) {
    const { achieved, total, percent, passed } = summary.score;
    lines.push(
      `- Score: ${achieved}/${total} (${percent}%)${
        passed === null ? "" : passed ? " · pass mark met" : " · below the pass mark"
      }`,
    );
  }
  for (const stage of summary.stages) {
    lines.push(
      "",
      `## ${STAGE_LABELS[stage.kind]}: ${stage.title}`,
      "",
      `- Time: ${formatDuration(stage.seconds)}`,
      `- Hints: ${stage.hintsUsed} of ${stage.hintsAvailable}`,
    );
    if (stage.modelAnswerViewedEarly) lines.push("- Model answer viewed before moving on");
    lines.push("", stage.response.trim() ? stage.response.trim() : "_No answer written._");
  }
  if (summary.rubric.length > 0) {
    lines.push("", "## Rubric", "");
    for (const item of summary.rubric) {
      lines.push(`- [${item.achieved ? "x" : " "}] ${item.criterion} (${item.points})`);
    }
  }
  return `${lines.join("\n")}\n`;
}
