import { beforeEach, describe, expect, it, vi } from "vitest";

import { HISTORY_KEY, HISTORY_LIMIT, createHistoryStore, parseHistory } from "./history-store";
import type { QuizResult } from "./quiz";

const result = (n: number): QuizResult => ({
  set: "ecg",
  finishedAt: new Date(Date.UTC(2026, 11, 27, 8, n)).toISOString(),
  total: 2,
  correct: 1,
  answers: [
    { itemId: "lbbb", correct: true },
    { itemId: "wpw", correct: false },
  ],
});

describe("parseHistory", () => {
  it("reads valid results and skips damaged ones", () => {
    const good = result(1);
    const raw = JSON.stringify([
      good,
      { ...good, correct: 3 },
      { ...good, answers: [] },
      { ...good, finishedAt: "not a date" },
      "junk",
      null,
    ]);
    expect(parseHistory(raw)).toEqual([good]);
  });

  it("returns nothing for missing or malformed storage", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("{")).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
  });
});

describe("createHistoryStore", () => {
  beforeEach(() => window.localStorage.clear());

  it("adds results newest first, notifies listeners and keeps the snapshot stable", () => {
    const store = createHistoryStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.add(result(1));
    store.add(result(2));
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.get().map((r) => r.finishedAt)).toEqual([
      result(2).finishedAt,
      result(1).finishedAt,
    ]);
    expect(store.get()).toBe(store.get());
    expect(JSON.parse(window.localStorage.getItem(HISTORY_KEY)!)).toHaveLength(2);
    unsubscribe();
  });

  it(`keeps only the latest ${HISTORY_LIMIT} results`, () => {
    const store = createHistoryStore();
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) store.add(result(i));
    expect(store.get()).toHaveLength(HISTORY_LIMIT);
    expect(store.get()[0]!.finishedAt).toBe(result(HISTORY_LIMIT + 4).finishedAt);
  });

  it("clears the history", () => {
    const store = createHistoryStore();
    store.add(result(1));
    store.clear();
    expect(store.get()).toEqual([]);
  });

  it("still works for the session when storage is unavailable", () => {
    const store = createHistoryStore(() => {
      throw new Error("blocked");
    });
    store.add(result(1));
    expect(store.get()).toHaveLength(1);
  });

  it("has an empty server snapshot", () => {
    expect(createHistoryStore().getServerSnapshot()).toEqual([]);
  });
});
