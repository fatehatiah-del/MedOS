/*
 * The 8-minute OSCE station clock: 2 minutes history, 4 minutes examination,
 * 2 minutes management. Time is derived from timestamps, never from counting
 * ticks, so a busy tab or a sleeping laptop cannot make the clock drift.
 */

export type OscePhase = "history" | "examination" | "management";

export interface PhaseDefinition {
  id: OscePhase;
  minutes: number;
}

export const OSCE_PHASES: readonly PhaseDefinition[] = [
  { id: "history", minutes: 2 },
  { id: "examination", minutes: 4 },
  { id: "management", minutes: 2 },
];

const MINUTE = 60_000;

export const STATION_MS = OSCE_PHASES.reduce((sum, phase) => sum + phase.minutes * MINUTE, 0);

export interface PhaseStatus {
  phase: OscePhase;
  index: number;
  phaseElapsedMs: number;
  phaseRemainingMs: number;
  totalRemainingMs: number;
  finished: boolean;
}

/** Where the station stands after `elapsedMs`. Past the end, it stays in the last phase. */
export function phaseAt(elapsedMs: number): PhaseStatus {
  const elapsed = Math.min(Math.max(0, elapsedMs), STATION_MS);
  let start = 0;
  for (const [index, phase] of OSCE_PHASES.entries()) {
    const end = start + phase.minutes * MINUTE;
    const isLast = index === OSCE_PHASES.length - 1;
    if (elapsed < end || isLast) {
      return {
        phase: phase.id,
        index,
        phaseElapsedMs: elapsed - start,
        phaseRemainingMs: end - elapsed,
        totalRemainingMs: STATION_MS - elapsed,
        finished: elapsed >= STATION_MS,
      };
    }
    start = end;
  }
  throw new Error("OSCE phases are empty.");
}

/** Start and end of each phase in milliseconds from the start of the station. */
export function phaseBounds(): { id: OscePhase; startMs: number; endMs: number }[] {
  let start = 0;
  return OSCE_PHASES.map((phase) => {
    const bounds = { id: phase.id, startMs: start, endMs: start + phase.minutes * MINUTE };
    start = bounds.endMs;
    return bounds;
  });
}

export type TimerStatus = "idle" | "running" | "paused" | "finished";

export interface TimerState {
  status: TimerStatus;
  /** When the current running stretch began; null unless running. */
  runningSince: number | null;
  /** Time banked from earlier running stretches. */
  bankedMs: number;
}

export type TimerAction =
  | { type: "start"; now: number }
  | { type: "pause"; now: number }
  | { type: "resume"; now: number }
  | { type: "finish"; now: number }
  | { type: "tick"; now: number }
  | { type: "reset" };

export const INITIAL_TIMER: TimerState = { status: "idle", runningSince: null, bankedMs: 0 };

export function elapsedMs(state: TimerState, now: number): number {
  const running = state.runningSince === null ? 0 : Math.max(0, now - state.runningSince);
  return Math.min(STATION_MS, state.bankedMs + running);
}

function stopped(state: TimerState, now: number, status: TimerStatus): TimerState {
  return { status, runningSince: null, bankedMs: elapsedMs(state, now) };
}

export function timerReducer(state: TimerState, action: TimerAction): TimerState {
  switch (action.type) {
    case "start":
      if (state.status !== "idle") return state;
      return { status: "running", runningSince: action.now, bankedMs: 0 };
    case "pause":
      if (state.status !== "running") return state;
      return stopped(state, action.now, "paused");
    case "resume":
      if (state.status !== "paused") return state;
      return { ...state, status: "running", runningSince: action.now };
    case "finish":
      if (state.status === "idle" || state.status === "finished") return state;
      return stopped(state, action.now, "finished");
    case "tick":
      if (state.status !== "running" || elapsedMs(state, action.now) < STATION_MS) return state;
      return stopped(state, action.now, "finished");
    case "reset":
      return INITIAL_TIMER;
  }
}

/** m:ss, rounding up so the display reads 0:00 only when time is really up. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
