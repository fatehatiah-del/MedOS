import { describe, expect, it, vi } from "vitest";

import { DEFAULT_PLANNER_SETTINGS, type ExamEntry } from "./logic";
import {
  EMPTY_STATE,
  STORAGE_KEY,
  createCountdownStore,
  loadState,
  parseState,
  saveState,
  serializeState,
} from "./storage";

const exam: ExamEntry = {
  id: "path",
  title: "Pathology I final",
  courseId: "pathology",
  date: "2027-01-21",
  topicsTotal: 20,
  topicsCovered: 4,
  newCards: 120,
  dueReviews: 30,
};

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("countdown storage", () => {
  it("round-trips exams and settings", () => {
    const state = { exams: [exam], settings: { ...DEFAULT_PLANNER_SETTINGS, bufferDays: 3 } };
    expect(parseState(serializeState(state))).toEqual(state);
  });

  it("falls back to the empty plan for missing, damaged or foreign data", () => {
    expect(parseState(null)).toBe(EMPTY_STATE);
    expect(parseState("{not json")).toBe(EMPTY_STATE);
    expect(
      parseState(JSON.stringify({ version: 2, exams: [], settings: DEFAULT_PLANNER_SETTINGS })),
    ).toBe(EMPTY_STATE);
    const badDate = serializeState({
      exams: [{ ...exam, date: "2027-02-31" as ExamEntry["date"] }],
      settings: DEFAULT_PLANNER_SETTINGS,
    });
    expect(parseState(badDate)).toBe(EMPTY_STATE);
  });

  it("normalises counts read back from storage", () => {
    const raw = serializeState({
      exams: [{ ...exam, topicsCovered: 99 }],
      settings: DEFAULT_PLANNER_SETTINGS,
    });
    expect(parseState(raw).exams[0]?.topicsCovered).toBe(20);
  });

  it("survives storage that throws", () => {
    const throwing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadState(throwing)).toBe(EMPTY_STATE);
    expect(saveState(throwing, EMPTY_STATE)).toBe(false);
    expect(saveState(undefined, EMPTY_STATE)).toBe(false);
  });
});

describe("createCountdownStore", () => {
  it("reads once, saves every change and notifies subscribers", () => {
    const storage = memoryStorage({
      [STORAGE_KEY]: serializeState({ exams: [exam], settings: DEFAULT_PLANNER_SETTINGS }),
    });
    const store = createCountdownStore(() => storage);
    expect(store.get().state.exams).toHaveLength(1);
    expect(store.get()).toBe(store.get());

    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.update((state) => ({ ...state, exams: [] }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.get().state.exams).toEqual([]);
    expect(store.get().saveFailed).toBe(false);
    expect(parseState(storage.getItem(STORAGE_KEY)).exams).toEqual([]);
    unsubscribe();
  });

  it("keeps the change in memory and reports when saving fails", () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new Error("quota");
    };
    const store = createCountdownStore(() => storage);
    store.update((state) => ({ ...state, exams: [exam] }));
    expect(store.get().state.exams).toHaveLength(1);
    expect(store.get().saveFailed).toBe(true);
  });

  it("picks up changes made in another tab", () => {
    const storage = memoryStorage();
    const store = createCountdownStore(() => storage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    storage.setItem(
      STORAGE_KEY,
      serializeState({ exams: [exam], settings: DEFAULT_PLANNER_SETTINGS }),
    );
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.get().state.exams).toHaveLength(1);
    unsubscribe();
  });

  it("renders the empty plan on the server", () => {
    expect(createCountdownStore(() => undefined).getServerSnapshot().state).toBe(EMPTY_STATE);
  });
});
