import { describe, expect, it } from "vitest";

import {
  EMPTY_STATE,
  MAX_MANUAL_ENTRIES,
  STORAGE_KEY,
  createCalendarStore,
  minutesByDay,
  parseState,
  serializeState,
  validateLog,
  withManualEntry,
  withTimerDays,
  withoutEntry,
} from "./storage";

/* The study calendar's local storage: server timer days, hand-logged minutes, validation. */

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    storage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    } as unknown as Storage,
  };
}

describe("parseState", () => {
  it("round-trips entries", () => {
    const state = withManualEntry(
      withTimerDays(EMPTY_STATE, [{ date: "2026-12-01", minutes: 40 }]),
      { id: "m1", date: "2026-12-02", minutes: 15 },
    );
    expect(parseState(serializeState(state))).toEqual(state);
  });

  it("falls back to empty for missing, damaged or foreign data", () => {
    expect(parseState(null)).toBe(EMPTY_STATE);
    expect(parseState("{oops")).toBe(EMPTY_STATE);
    expect(parseState(JSON.stringify({ version: 2, entries: [] }))).toBe(EMPTY_STATE);
    expect(
      parseState(
        JSON.stringify({
          version: 1,
          entries: [{ id: "x", date: "2026-02-30", minutes: 5, source: "manual" }],
        }),
      ),
    ).toBe(EMPTY_STATE);
    expect(
      parseState(
        JSON.stringify({
          version: 1,
          entries: [{ id: "x", date: "2026-02-03", minutes: 5000, source: "manual" }],
        }),
      ),
    ).toBe(EMPTY_STATE);
  });
});

describe("withTimerDays", () => {
  it("replaces timer days with the server's and keeps hand-logged ones", () => {
    let state = withManualEntry(EMPTY_STATE, { id: "m1", date: "2026-12-01", minutes: 10 });
    state = withTimerDays(state, [
      { date: "2026-12-01", minutes: 30 },
      { date: "2026-12-02", minutes: 20 },
    ]);
    state = withTimerDays(state, [{ date: "2026-12-01", minutes: 45 }]);
    expect(Object.fromEntries(minutesByDay(state))).toEqual({ "2026-12-01": 55 });
  });

  it("returns the same state when nothing changed, so storage is not written again", () => {
    const state = withTimerDays(EMPTY_STATE, [{ date: "2026-12-01", minutes: 30 }]);
    expect(withTimerDays(state, [{ date: "2026-12-01", minutes: 30 }])).toBe(state);
    expect(withTimerDays(EMPTY_STATE, [])).toBe(EMPTY_STATE);
  });

  it("drops invalid, duplicate and sub-minute server days", () => {
    const state = withTimerDays(EMPTY_STATE, [
      { date: "2026-12-01", minutes: 0.5 },
      { date: "not-a-day" as never, minutes: 30 },
      { date: "2026-12-02", minutes: 12.7 },
      { date: "2026-12-02", minutes: 99 },
    ]);
    expect(state.entries).toEqual([
      { id: "timer:2026-12-02", date: "2026-12-02", minutes: 12, source: "timer" },
    ]);
  });
});

describe("hand-logged entries", () => {
  it("validates the day and the minutes", () => {
    expect(validateLog("2026-12-29", 30, "2026-12-29")).toBeNull();
    expect(validateLog("2026-13-01", 30, "2026-12-29")).toBe("date");
    expect(validateLog("", 30, "2026-12-29")).toBe("date");
    expect(validateLog("2026-12-30", 30, "2026-12-29")).toBe("future");
    expect(validateLog("2026-12-28", 0, "2026-12-29")).toBe("minutes");
    expect(validateLog("2026-12-28", 1.5, "2026-12-29")).toBe("minutes");
    expect(validateLog("2026-12-28", 1441, "2026-12-29")).toBe("minutes");
    expect(validateLog("2026-12-28", Number.NaN, "2026-12-29")).toBe("minutes");
  });

  it("removes only the named hand-logged entry, never a timer day", () => {
    let state = withTimerDays(EMPTY_STATE, [{ date: "2026-12-01", minutes: 30 }]);
    state = withManualEntry(state, { id: "m1", date: "2026-12-01", minutes: 10 });
    state = withoutEntry(state, "m1");
    state = withoutEntry(state, "timer:2026-12-01");
    expect(state.entries.map((entry) => entry.id)).toEqual(["timer:2026-12-01"]);
  });

  it("keeps at most the newest MAX_MANUAL_ENTRIES", () => {
    let state = EMPTY_STATE;
    for (let index = 0; index < MAX_MANUAL_ENTRIES + 3; index += 1) {
      state = withManualEntry(state, { id: `m${index}`, date: "2026-12-01", minutes: 1 });
    }
    expect(state.entries).toHaveLength(MAX_MANUAL_ENTRIES);
    expect(state.entries[0]!.id).toBe("m3");
  });
});

describe("createCalendarStore", () => {
  it("reads storage once, writes changes and reports a refused save", () => {
    const { data, storage } = memoryStorage({
      [STORAGE_KEY]: serializeState(
        withTimerDays(EMPTY_STATE, [{ date: "2026-12-01", minutes: 5 }]),
      ),
    });
    const store = createCalendarStore(() => storage);
    expect(store.get().state.entries).toHaveLength(1);
    store.update((state) => withManualEntry(state, { id: "m1", date: "2026-12-02", minutes: 9 }));
    expect(parseState(data.get(STORAGE_KEY) ?? null).entries).toHaveLength(2);
    expect(store.get().saveFailed).toBe(false);

    const failing = createCalendarStore(
      () =>
        ({
          getItem: () => null,
          setItem: () => {
            throw new Error("QuotaExceededError");
          },
        }) as unknown as Storage,
    );
    failing.update((state) => withManualEntry(state, { id: "m1", date: "2026-12-02", minutes: 9 }));
    expect(failing.get().saveFailed).toBe(true);
  });

  it("does not notify or write when a change returns the same state", () => {
    const { data, storage } = memoryStorage();
    const store = createCalendarStore(() => storage);
    let calls = 0;
    const stop = store.subscribe(() => (calls += 1));
    store.update((state) => withTimerDays(state, []));
    expect(calls).toBe(0);
    expect(data.has(STORAGE_KEY)).toBe(false);
    stop();
  });
});
