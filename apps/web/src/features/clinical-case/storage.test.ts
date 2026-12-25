import { afterEach, describe, expect, it, vi } from "vitest";

import { parseCaseFile } from "./case-file";
import { startRun, summarizeRun } from "./engine";
import { caseFileJson } from "./fixtures";
import { ATTEMPTS_KEY, CASES_KEY, MAX_ATTEMPTS, createCaseStore } from "./storage";

function parsed() {
  const result = parseCaseFile(caseFileJson());
  if (!result.ok) throw new Error(result.errors.join("\n"));
  return result.cases;
}

afterEach(() => {
  window.localStorage.clear();
});

describe("the case store", () => {
  it("imports, replaces by id and removes cases, notifying subscribers", () => {
    const store = createCaseStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const cases = parsed();

    expect(store.importCases(cases)).toEqual({ added: 2, replaced: 0 });
    expect(store.get().cases.map((entry) => entry.id)).toEqual([
      "synthetic-station",
      "practice-only",
    ]);
    const renamed = { ...cases[0]!, title: "Renamed" };
    expect(store.importCases([renamed])).toEqual({ added: 0, replaced: 1 });
    expect(store.get().cases.find((entry) => entry.id === "synthetic-station")?.title).toBe(
      "Renamed",
    );

    store.removeCase("practice-only");
    expect(store.get().cases.map((entry) => entry.id)).toEqual(["synthetic-station"]);
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
  });

  it("returns the same snapshot until storage changes", () => {
    const store = createCaseStore();
    store.importCases(parsed());
    expect(store.get()).toBe(store.get());
  });

  it("keeps the newest attempts, and drops them with their case", () => {
    const store = createCaseStore();
    const [station] = parsed();
    store.importCases(parsed());
    const summary = summarizeRun(station!, startRun(station!, "practice", 0));
    for (let index = 0; index < MAX_ATTEMPTS + 5; index += 1) store.recordAttempt(summary);
    expect(store.get().attempts).toHaveLength(MAX_ATTEMPTS);
    store.removeCase("synthetic-station");
    expect(store.get().attempts).toEqual([]);
  });

  it("drops damaged entries instead of failing", () => {
    window.localStorage.setItem(CASES_KEY, "{broken");
    window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify([{ format: "other" }, 3]));
    const store = createCaseStore();
    expect(store.get()).toEqual({ cases: [], attempts: [] });
    window.localStorage.setItem(CASES_KEY, JSON.stringify([{ id: "x" }]));
    expect(store.get().cases).toEqual([]);
  });
});
