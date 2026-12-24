import { beforeEach, describe, expect, it } from "vitest";

import type { SimulationState } from "./engine";
import {
  HISTORY_LIMIT,
  type HistoryEntry,
  STORAGE_PREFIX,
  clearSavedSimulations,
  createSimulationStore,
  isSimulationState,
  loadSaved,
  saveSaved,
  withHistory,
} from "./storage";

const state: SimulationState = {
  id: "abc",
  courseSlug: "pharmacology",
  deckGeneratedAt: "2026-12-24T00:00:00.000Z",
  label: "Exam simulation",
  questionIds: ["r:q1", "r:q2"],
  answers: { "r:q1": 2 },
  flagged: ["r:q2"],
  timeMs: { "r:q1": 1200 },
  index: 1,
  startedAt: 1,
  deadline: 1000,
  status: "in-progress",
  submittedAt: null,
};

const entry = (id: string, percent = 50): HistoryEntry => ({
  id,
  label: "Exam simulation",
  submittedAt: 1,
  correct: 1,
  scored: 2,
  total: 2,
  percent,
});

beforeEach(() => localStorage.clear());

describe("saving simulations on the device", () => {
  it("round-trips the exam in progress and the history", () => {
    expect(saveSaved("pharmacology", { active: state, history: [entry("x")] })).toBe(true);
    expect(loadSaved("pharmacology")).toEqual({ active: state, history: [entry("x")] });
    expect(loadSaved("pathology")).toEqual({ active: null, history: [] });
  });

  it("ignores corrupt, foreign or tampered data", () => {
    localStorage.setItem(`${STORAGE_PREFIX}pharmacology`, "{not json");
    expect(loadSaved("pharmacology")).toEqual({ active: null, history: [] });

    localStorage.setItem(
      `${STORAGE_PREFIX}pharmacology`,
      JSON.stringify({ active: { ...state, index: 9 }, history: [entry("ok"), { id: 3 }] }),
    );
    expect(loadSaved("pharmacology")).toEqual({ active: null, history: [entry("ok")] });

    // An exam saved under another course's key is not this course's.
    localStorage.setItem(`${STORAGE_PREFIX}pathology`, JSON.stringify({ active: state }));
    expect(loadSaved("pathology").active).toBeNull();
  });

  it("validates every field of a saved exam", () => {
    expect(isSimulationState(state)).toBe(true);
    expect(isSimulationState({ ...state, questionIds: [] })).toBe(false);
    expect(isSimulationState({ ...state, answers: { "r:q1": "B" } })).toBe(false);
    expect(isSimulationState({ ...state, status: "paused" })).toBe(false);
    expect(isSimulationState({ ...state, deadline: "soon" })).toBe(false);
    expect(isSimulationState(null)).toBe(false);
  });

  it("reports when the browser refuses to save", () => {
    const full = {
      ...localStorage,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    } as unknown as Storage;
    expect(saveSaved("pharmacology", { active: state, history: [] }, full)).toBe(false);
    expect(saveSaved("pharmacology", { active: state, history: [] }, null)).toBe(false);
    expect(loadSaved("pharmacology", null)).toEqual({ active: null, history: [] });
  });

  it("keeps the newest results first, once each, up to the limit", () => {
    let history: HistoryEntry[] = [];
    for (let index = 0; index < HISTORY_LIMIT + 3; index += 1) {
      history = withHistory(history, entry(`e${index}`));
    }
    expect(history).toHaveLength(HISTORY_LIMIT);
    expect(history[0]?.id).toBe(`e${HISTORY_LIMIT + 2}`);
    expect(withHistory(history, entry(history[3]?.id as string, 99))[0]).toMatchObject({
      percent: 99,
    });
    expect(withHistory(history, entry(history[3]?.id as string))).toHaveLength(HISTORY_LIMIT);
  });

  it("clears every course's simulations and nothing else", () => {
    saveSaved("pharmacology", { active: state, history: [] });
    saveSaved("pathology", { active: null, history: [entry("p")] });
    localStorage.setItem("medos-theme", "dark");
    clearSavedSimulations();
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem("medos-theme")).toBe("dark");
  });

  it("keeps a store in step with the device and reports refused writes", () => {
    saveSaved("pharmacology", { active: null, history: [entry("old")] });
    const store = createSimulationStore("pharmacology");
    const seen: number[] = [];
    const stop = store.subscribe(() => seen.push(store.getSnapshot().saved.history.length));
    expect(store.getSnapshot()).toEqual({
      saved: { active: null, history: [entry("old")] },
      saveFailed: false,
    });

    store.update((saved) => ({ ...saved, active: state }));
    expect(loadSaved("pharmacology").active).toEqual(state);
    const before = store.getSnapshot();
    store.update((saved) => saved); // no change: no write, no notification
    expect(store.getSnapshot()).toBe(before);
    store.update((saved) => ({ active: null, history: withHistory(saved.history, entry("new")) }));
    expect(seen).toEqual([1, 2]);
    stop();

    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    } as unknown as Storage;
    const failing = createSimulationStore("pharmacology", refusing);
    expect(failing.getSnapshot().saveFailed).toBe(true);
    failing.update((saved) => ({ ...saved, active: state }));
    expect(failing.getSnapshot()).toMatchObject({ saved: { active: state }, saveFailed: true });
  });
});
