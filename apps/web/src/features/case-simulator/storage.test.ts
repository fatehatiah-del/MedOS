import { afterEach, describe, expect, it, vi } from "vitest";

import {
  SIM_RESULTS_KEY,
  readSimResults,
  recordSimResult,
  serverSimResults,
  subscribeSimResults,
} from "./storage";

afterEach(() => {
  window.localStorage.clear();
});

describe("simulator results storage", () => {
  it("starts empty", () => {
    expect(readSimResults()).toEqual({});
  });

  it("keeps the latest and the best score and counts attempts", () => {
    recordSimResult("case-a", 60, 1, new Date("2026-12-29T10:00:00Z"));
    const results = recordSimResult("case-a", 40, 0, new Date("2026-12-29T11:00:00Z"));
    expect(results["case-a"]).toEqual({
      lastPercent: 40,
      bestPercent: 60,
      lastHarmful: 0,
      attempts: 2,
      completedAt: "2026-12-29T11:00:00.000Z",
    });
    expect(readSimResults()).toEqual(results);
  });

  it("drops damaged entries and unreadable data", () => {
    window.localStorage.setItem(
      SIM_RESULTS_KEY,
      JSON.stringify({
        good: { lastPercent: 50, bestPercent: 80, lastHarmful: 0, attempts: 3, completedAt: "x" },
        bad: { lastPercent: 500, bestPercent: 80, lastHarmful: 0, attempts: 1, completedAt: "x" },
        worse: "nope",
      }),
    );
    expect(Object.keys(readSimResults())).toEqual(["good"]);
    window.localStorage.setItem(SIM_RESULTS_KEY, "{not json");
    expect(readSimResults()).toEqual({});
    window.localStorage.setItem(SIM_RESULTS_KEY, "[]");
    expect(readSimResults()).toEqual({});
  });

  it("returns the same snapshot until the stored text changes", () => {
    const first = readSimResults();
    expect(readSimResults()).toBe(first);
    recordSimResult("case-a", 70, 0);
    const second = readSimResults();
    expect(second).not.toBe(first);
    expect(readSimResults()).toBe(second);
    expect(serverSimResults()).toEqual({});
  });

  it("notifies subscribers on save and on changes from another tab", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSimResults(listener);
    recordSimResult("case-a", 70, 0);
    expect(listener).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new StorageEvent("storage", { key: SIM_RESULTS_KEY }));
    window.dispatchEvent(new StorageEvent("storage", { key: "something-else" }));
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    recordSimResult("case-a", 80, 0);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
