import { afterEach, describe, expect, it, vi } from "vitest";

import { MAX_VERSIONS, historyKey, readHistory, removeVersion, saveVersion } from "./history";
import { createSnapshot } from "./snapshot";

const deckId = "11111111-1111-4111-8111-111111111111";
const deck = { id: deckId, name: "Deck", course: "pharmacology" };
const snapshot = (n: number) =>
  createSnapshot({
    deck,
    cards: [{ id: "00000000-0000-4000-8000-000000000001", front: `F${n}`, back: "B" }],
    createdAt: new Date(Date.UTC(2026, 11, n)),
  });

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("the version history of a deck", () => {
  it("numbers versions, newest first, and keeps at most ten", async () => {
    expect(saveVersion(deckId, await snapshot(1))).toBe(1);
    expect(saveVersion(deckId, await snapshot(2))).toBe(2);
    expect(readHistory(deckId).map((entry) => entry.version)).toEqual([2, 1]);
    for (let n = 3; n <= MAX_VERSIONS + 2; n += 1) saveVersion(deckId, await snapshot(n));
    const versions = readHistory(deckId);
    expect(versions).toHaveLength(MAX_VERSIONS);
    expect(versions[0]?.version).toBe(MAX_VERSIONS + 2);
    expect(versions.at(-1)?.version).toBe(3);
  });

  it("deletes one version and keeps numbering after the newest", async () => {
    saveVersion(deckId, await snapshot(1));
    saveVersion(deckId, await snapshot(2));
    expect(removeVersion(deckId, 2)).toBe(true);
    expect(readHistory(deckId).map((entry) => entry.version)).toEqual([1]);
    expect(saveVersion(deckId, await snapshot(3))).toBe(2);
    removeVersion(deckId, 1);
    removeVersion(deckId, 2);
    expect(window.localStorage.getItem(historyKey(deckId))).toBeNull();
  });

  it("drops damaged entries", async () => {
    window.localStorage.setItem(
      historyKey(deckId),
      JSON.stringify([
        { version: 1, snapshot: { format: "x" } },
        { version: 0 },
        "junk",
        {
          version: 2,
          snapshot: await snapshot(2),
        },
      ]),
    );
    expect(readHistory(deckId).map((entry) => entry.version)).toEqual([2]);
    window.localStorage.setItem(historyKey(deckId), "{broken");
    expect(readHistory(deckId)).toEqual([]);
  });

  it("reports when the browser's storage is full", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(saveVersion(deckId, await snapshot(1))).toBeNull();
  });
});
