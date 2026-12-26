import { describe, expect, it } from "vitest";

import {
  INITIAL_TIMER,
  STATION_MS,
  elapsedMs,
  formatClock,
  phaseAt,
  phaseBounds,
  timerReducer,
} from "./osce-timer";

const MIN = 60_000;

describe("the station plan", () => {
  it("is 8 minutes: 2 history, 4 examination, 2 management", () => {
    expect(STATION_MS).toBe(8 * MIN);
    expect(phaseBounds()).toEqual([
      { id: "history", startMs: 0, endMs: 2 * MIN },
      { id: "examination", startMs: 2 * MIN, endMs: 6 * MIN },
      { id: "management", startMs: 6 * MIN, endMs: 8 * MIN },
    ]);
  });
});

describe("phaseAt", () => {
  it("starts in history", () => {
    expect(phaseAt(0)).toEqual({
      phase: "history",
      index: 0,
      phaseElapsedMs: 0,
      phaseRemainingMs: 2 * MIN,
      totalRemainingMs: 8 * MIN,
      finished: false,
    });
  });

  it("switches phase exactly at the boundaries", () => {
    expect(phaseAt(2 * MIN - 1).phase).toBe("history");
    expect(phaseAt(2 * MIN).phase).toBe("examination");
    expect(phaseAt(6 * MIN - 1).phase).toBe("examination");
    expect(phaseAt(6 * MIN)).toMatchObject({ phase: "management", phaseRemainingMs: 2 * MIN });
  });

  it("stays in management and reports finished at and after the end", () => {
    expect(phaseAt(8 * MIN)).toMatchObject({
      phase: "management",
      finished: true,
      totalRemainingMs: 0,
      phaseRemainingMs: 0,
    });
    expect(phaseAt(20 * MIN).totalRemainingMs).toBe(0);
    expect(phaseAt(-5).totalRemainingMs).toBe(8 * MIN);
  });
});

describe("timerReducer", () => {
  it("runs, pauses and resumes from timestamps", () => {
    let state = timerReducer(INITIAL_TIMER, { type: "start", now: 1000 });
    expect(state.status).toBe("running");
    expect(elapsedMs(state, 31_000)).toBe(30_000);

    state = timerReducer(state, { type: "pause", now: 31_000 });
    expect(state).toEqual({ status: "paused", runningSince: null, bankedMs: 30_000 });
    expect(elapsedMs(state, 999_999)).toBe(30_000);

    state = timerReducer(state, { type: "resume", now: 100_000 });
    expect(elapsedMs(state, 110_000)).toBe(40_000);
  });

  it("finishes on a tick at the end of the station, not before", () => {
    const running = timerReducer(INITIAL_TIMER, { type: "start", now: 0 });
    expect(timerReducer(running, { type: "tick", now: STATION_MS - 1 })).toBe(running);
    const finished = timerReducer(running, { type: "tick", now: STATION_MS + 5000 });
    expect(finished).toEqual({ status: "finished", runningSince: null, bankedMs: STATION_MS });
  });

  it("can end early and keeps the time used", () => {
    const running = timerReducer(INITIAL_TIMER, { type: "start", now: 0 });
    const ended = timerReducer(running, { type: "finish", now: 3 * MIN });
    expect(ended).toMatchObject({ status: "finished", bankedMs: 3 * MIN });
  });

  it("ignores actions that do not fit the current status", () => {
    expect(timerReducer(INITIAL_TIMER, { type: "pause", now: 5 })).toBe(INITIAL_TIMER);
    expect(timerReducer(INITIAL_TIMER, { type: "resume", now: 5 })).toBe(INITIAL_TIMER);
    expect(timerReducer(INITIAL_TIMER, { type: "finish", now: 5 })).toBe(INITIAL_TIMER);
    const running = timerReducer(INITIAL_TIMER, { type: "start", now: 0 });
    expect(timerReducer(running, { type: "start", now: 10 })).toBe(running);
    expect(timerReducer(running, { type: "reset" })).toEqual(INITIAL_TIMER);
  });
});

describe("formatClock", () => {
  it("formats m:ss and rounds up partial seconds", () => {
    expect(formatClock(8 * MIN)).toBe("8:00");
    expect(formatClock(61_000)).toBe("1:01");
    expect(formatClock(500)).toBe("0:01");
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(-10)).toBe("0:00");
  });
});
