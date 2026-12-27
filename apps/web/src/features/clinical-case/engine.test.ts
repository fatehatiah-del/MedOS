import { describe, expect, it } from "vitest";

import { type ClinicalCase, parseCaseFile } from "./case-file";
import {
  type RunAction,
  type RunState,
  formatDuration,
  remainingMs,
  runReducer,
  scoreRun,
  startRun,
  summarizeRun,
  summaryMarkdown,
} from "./engine";
import { caseFileJson } from "./fixtures";

function cases(): [ClinicalCase, ClinicalCase] {
  const result = parseCaseFile(caseFileJson());
  if (!result.ok) throw new Error(result.errors.join("\n"));
  const [station, practice] = result.cases;
  if (!station || !practice) throw new Error("fixture");
  return [station, practice];
}

const T0 = Date.UTC(2026, 11, 25, 9, 0, 0);
const at = (seconds: number) => T0 + seconds * 1000;

function play(clinicalCase: ClinicalCase, state: RunState, actions: RunAction[]): RunState {
  const reduce = runReducer(clinicalCase);
  return actions.reduce(reduce, state);
}

describe("practice runs", () => {
  it("walk the stages, reveal hints one by one and model answers on request", () => {
    const [station] = cases();
    let state = startRun(station, "practice", T0);
    state = play(station, state, [
      { type: "hint", now: at(10) },
      { type: "hint", now: at(11) },
      { type: "hint", now: at(12) },
      { type: "respond", text: "My history answer", now: at(20) },
      { type: "reveal-answer", now: at(30) },
      { type: "next", now: at(60) },
    ]);
    expect(state.stages[0]).toEqual({
      hintsShown: 2, // never more than the stage has
      answerShown: true,
      response: "My history answer",
      timeMs: 60_000,
    });
    expect(state.stage).toBe(1);

    state = play(station, state, [
      { type: "back", now: at(90) },
      { type: "next", now: at(100) },
    ]);
    expect(state.stages[0]?.timeMs).toBe(70_000);
    expect(state.stages[1]?.timeMs).toBe(30_000);
  });

  it("go straight to the summary when the case has no rubric", () => {
    const [, practice] = cases();
    const state = play(practice, startRun(practice, "practice", T0), [
      { type: "next", now: at(5) },
    ]);
    expect(state.phase).toBe("summary");
    expect(state.endReason).toBe("completed");
    expect(scoreRun(practice, state)).toBeNull();
  });

  it("are untimed even when asked for an OSCE without a station", () => {
    const [, practice] = cases();
    const state = startRun(practice, "osce", T0);
    expect(state.mode).toBe("practice");
    expect(remainingMs(practice, state, at(10_000))).toBeNull();
  });
});

describe("OSCE stations", () => {
  it("move forward only and keep model answers hidden until marking", () => {
    const [station] = cases();
    let state = startRun(station, "osce", T0);
    state = play(station, state, [
      { type: "reveal-answer", now: at(5) },
      { type: "next", now: at(60) },
      { type: "back", now: at(70) },
    ]);
    expect(state.stages[0]?.answerShown).toBe(false);
    expect(state.stage).toBe(1);
  });

  it("count down from the station's minutes and end when time runs out", () => {
    const [station] = cases();
    let state = startRun(station, "osce", T0);
    expect(remainingMs(station, state, at(30))).toBe(8 * 60_000 - 30_000);
    state = play(station, state, [
      { type: "respond", text: "Typed", now: at(100) },
      { type: "tick", now: at(8 * 60) },
    ]);
    expect(state.phase).toBe("marking");
    expect(state.endReason).toBe("time-up");
    expect(remainingMs(station, state, at(9999))).toBe(0);
    // Answers are locked once the station is over.
    state = play(station, state, [{ type: "respond", text: "Late", now: at(500) }]);
    expect(state.stages[0]?.response).toBe("Typed");
  });

  it("end at the deadline even when the clock notices late", () => {
    const [station] = cases();
    const state = play(station, startRun(station, "osce", T0), [
      { type: "next", now: at(100) },
      { type: "tick", now: at(8 * 60 + 45) },
    ]);
    expect(state.endedAt).toBe(at(8 * 60));
    expect(summarizeRun(station, state).stages.map((stage) => stage.seconds)).toEqual([
      100, 380, 0,
    ]);
  });

  it("score the rubric, with a pass mark only from the file", () => {
    const [station] = cases();
    let state = startRun(station, "osce", T0);
    state = play(station, state, [
      { type: "end-stages", now: at(120) },
      { type: "mark", itemId: "introduces", achieved: true },
      { type: "mark", itemId: "item-3", achieved: true },
      { type: "mark", itemId: "item-3", achieved: false },
      { type: "mark", itemId: "unknown", achieved: true },
      { type: "mark", itemId: "examines", achieved: true },
    ]);
    expect(state.marks).toEqual({ introduces: true, "item-3": false, examines: true });
    expect(scoreRun(station, state)).toEqual({ achieved: 3, total: 5, percent: 60, passed: true });
    state = play(station, state, [{ type: "mark", itemId: "examines", achieved: false }]);
    expect(scoreRun(station, state)?.passed).toBe(false);
  });

  it("ignores marks before the station ends", () => {
    const [station] = cases();
    const state = play(station, startRun(station, "osce", T0), [
      { type: "mark", itemId: "introduces", achieved: true },
      { type: "finish", now: at(1) },
    ]);
    expect(state.marks).toEqual({});
    expect(state.phase).toBe("stages");
  });
});

describe("summaries", () => {
  it("record time, hints, answers and the score, as JSON and Markdown", () => {
    const [station] = cases();
    const state = play(station, startRun(station, "osce", T0), [
      { type: "hint", now: at(10) },
      { type: "respond", text: "Answer one", now: at(20) },
      { type: "next", now: at(65) },
      { type: "next", now: at(125) },
      { type: "next", now: at(185) },
      { type: "mark", itemId: "introduces", achieved: true },
      { type: "finish", now: at(200) },
    ]);
    expect(state.phase).toBe("summary");
    const summary = summarizeRun(station, state);
    expect(summary).toMatchObject({
      caseId: "synthetic-station",
      mode: "osce",
      endReason: "completed",
      elapsedSeconds: 185,
      timeLimitMinutes: 8,
      hintsUsed: 1,
      score: { achieved: 2, total: 5, percent: 40, passed: false },
    });
    expect(summary.stages.map((stage) => stage.seconds)).toEqual([65, 60, 60]);
    const markdown = summaryMarkdown(summary);
    expect(markdown).toContain("# Synthetic station");
    expect(markdown).toContain("- Source: Test fixture, not a real case");
    expect(markdown).toContain("- Time: 3:05 of 8:00");
    expect(markdown).toContain("- Score: 2/5 (40%) · below the pass mark");
    expect(markdown).toContain("- [x] Criterion one (2)");
    expect(markdown).toContain("- [ ] Criterion two (1)");
    expect(markdown).toContain("Answer one");
    expect(markdown).toContain("_No answer written._");
  });

  it("format durations as minutes and seconds", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65.4)).toBe("1:05");
    expect(formatDuration(-3)).toBe("0:00");
  });
});
