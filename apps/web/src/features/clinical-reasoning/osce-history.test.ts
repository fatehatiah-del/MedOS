import { describe, expect, it } from "vitest";

import {
  EXPORT_FORMAT,
  HISTORY_KEY,
  HISTORY_LIMIT,
  type OsceSession,
  addSession,
  buildExport,
  exportFileName,
  isOsceSession,
  localHistoryStore,
  parseHistory,
} from "./osce-history";

function session(id: string, completedAt: string, percent = 50): OsceSession {
  return {
    id,
    stationId: "chest-pain",
    completedAt,
    elapsedMs: 300_000,
    checkedItemIds: ["introduce"],
    earned: 10,
    possible: 20,
    percent,
    byDomain: [{ key: "history", earned: 3, possible: 7, percent: 42.9 }],
  };
}

class MemoryStorage {
  data = new Map<string, string>();
  fail = false;
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.fail) throw new Error("QuotaExceededError");
    this.data.set(key, value);
  }
}

describe("isOsceSession", () => {
  it("accepts a well-formed session", () => {
    expect(isOsceSession(session("a", "2026-12-26T10:00:00.000Z"))).toBe(true);
  });

  it("rejects sessions with impossible or missing values", () => {
    const good = session("a", "2026-12-26T10:00:00.000Z");
    expect(isOsceSession({ ...good, percent: 140 })).toBe(false);
    expect(isOsceSession({ ...good, earned: 30 })).toBe(false);
    expect(isOsceSession({ ...good, elapsedMs: 9 * 60_000 })).toBe(false);
    expect(isOsceSession({ ...good, completedAt: "yesterday" })).toBe(false);
    expect(isOsceSession({ ...good, id: "" })).toBe(false);
    expect(
      isOsceSession({
        ...good,
        byDomain: [{ key: "astrology", earned: 1, possible: 1, percent: 100 }],
      }),
    ).toBe(false);
    expect(isOsceSession(null)).toBe(false);
  });
});

describe("parseHistory", () => {
  it("drops invalid entries and sorts newest first", () => {
    const raw = JSON.stringify([
      session("old", "2026-12-01T10:00:00.000Z"),
      { nonsense: true },
      session("new", "2026-12-20T10:00:00.000Z"),
    ]);
    expect(parseHistory(raw).map((entry) => entry.id)).toEqual(["new", "old"]);
  });

  it("returns an empty list for missing or broken JSON", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("{not json")).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
  });
});

describe("addSession", () => {
  it("puts the new session first, replaces one with the same id and keeps the limit", () => {
    let history: OsceSession[] = [];
    for (let index = 0; index < HISTORY_LIMIT + 5; index += 1) {
      history = addSession(history, session(`s${index}`, "2026-12-26T10:00:00.000Z"));
    }
    expect(history).toHaveLength(HISTORY_LIMIT);
    expect(history[0]?.id).toBe(`s${HISTORY_LIMIT + 4}`);

    const updated = addSession(history, session(history[3]!.id, "2026-12-26T11:00:00.000Z", 90));
    expect(updated).toHaveLength(HISTORY_LIMIT);
    expect(updated[0]).toMatchObject({ id: history[3]!.id, percent: 90 });
  });

  it("refuses an invalid session", () => {
    expect(() =>
      addSession([], { ...session("x", "2026-12-26T10:00:00.000Z"), percent: -1 }),
    ).toThrow();
  });
});

describe("export", () => {
  it("wraps sessions in a versioned envelope with a dated file name", () => {
    const now = new Date("2026-12-26T12:34:00.000Z");
    const data = buildExport([session("a", "2026-12-26T10:00:00.000Z")], now);
    expect(data).toMatchObject({
      format: EXPORT_FORMAT,
      version: 1,
      exportedAt: "2026-12-26T12:34:00.000Z",
    });
    expect(data.sessions).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(data)).sessions.every(isOsceSession)).toBe(true);
    expect(exportFileName(now)).toBe("medos-osce-sessions-2026-12-26.json");
  });
});

describe("localHistoryStore", () => {
  it("round-trips through storage", () => {
    const storage = new MemoryStorage();
    const store = localHistoryStore(storage);
    expect(store.write([session("a", "2026-12-26T10:00:00.000Z")])).toBe(true);
    expect(storage.data.has(HISTORY_KEY)).toBe(true);
    expect(store.read().map((entry) => entry.id)).toEqual(["a"]);
  });

  it("reports a failed write instead of throwing", () => {
    const storage = new MemoryStorage();
    storage.fail = true;
    expect(localHistoryStore(storage).write([])).toBe(false);
    expect(localHistoryStore(null).write([])).toBe(false);
    expect(localHistoryStore(null).read()).toEqual([]);
  });
});
