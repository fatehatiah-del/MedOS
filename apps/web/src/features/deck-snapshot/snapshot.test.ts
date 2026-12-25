// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  canonicalJson,
  createSnapshot,
  deckFingerprint,
  diffSnapshot,
  parseSnapshot,
  readSnapshotText,
  restoreBatches,
  sha256,
  verifySnapshot,
} from "./snapshot";

const deck = { id: "11111111-1111-4111-8111-111111111111", name: "Deck", course: "pharmacology" };
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const card = (n: number, front = `Front ${n}`, back = `Back ${n}`) => ({ id: id(n), front, back });
const createdAt = new Date("2026-12-25T09:00:00Z");

describe("canonical JSON and hashing", () => {
  it("sorts keys at every level and drops undefined", () => {
    expect(canonicalJson({ b: 1, a: [{ d: 2, c: undefined, b: "x" }] })).toBe(
      '{"a":[{"b":"x","d":2}],"b":1}',
    );
  });

  it("hashes with SHA-256", async () => {
    expect(await sha256("abc")).toBe(
      "sha256-ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("snapshots", () => {
  it("round-trip through JSON with a verified checksum", async () => {
    const snapshot = await createSnapshot({ deck, cards: [card(1), card(2)], createdAt });
    expect(snapshot).toMatchObject({
      format: "medos-deck-snapshot",
      version: 1,
      createdAt: "2026-12-25T09:00:00.000Z",
      deck,
    });
    expect(await verifySnapshot(snapshot)).toBe(true);
    // Key order in the file does not matter.
    const reordered = JSON.stringify(Object.fromEntries(Object.entries(snapshot).reverse()));
    const read = await readSnapshotText(reordered);
    expect(read).toEqual({ ok: true, snapshot });
  });

  it("catch any edit to the file", async () => {
    const snapshot = await createSnapshot({ deck, cards: [card(1)], createdAt });
    const edited = JSON.stringify({ ...snapshot, cards: [card(1, "Front 1 edited")] });
    const read = await readSnapshotText(edited);
    expect(read.ok).toBe(false);
    expect(!read.ok && read.error).toContain("checksum does not match");
    const renamed = JSON.stringify({ ...snapshot, deck: { ...deck, name: "Other" } });
    expect((await readSnapshotText(renamed)).ok).toBe(false);
  });

  it("refuse malformed files with a reason", async () => {
    const snapshot = await createSnapshot({ deck, cards: [card(1)], createdAt });
    expect(await readSnapshotText("{")).toEqual({
      ok: false,
      error: "The file is not valid JSON.",
    });
    expect(parseSnapshot({ ...snapshot, format: "x" })).toEqual({
      ok: false,
      error: "This is not a MedOS deck snapshot.",
    });
    expect(parseSnapshot({ ...snapshot, version: 2 }).ok).toBe(false);
    expect(parseSnapshot({ ...snapshot, createdAt: "yesterday" }).ok).toBe(false);
    expect(parseSnapshot({ ...snapshot, deck: { ...deck, id: "nope" } }).ok).toBe(false);
    expect(parseSnapshot({ ...snapshot, cards: [card(1), card(1)] })).toEqual({
      ok: false,
      error: "Card 2 appears twice in the snapshot.",
    });
    expect(parseSnapshot({ ...snapshot, cards: [card(1, "  ")] })).toEqual({
      ok: false,
      error: "Card 1 in the snapshot is not valid.",
    });
    expect(parseSnapshot({ ...snapshot, cards: [card(1, "x".repeat(5001))] }).ok).toBe(false);
    expect(parseSnapshot({ ...snapshot, checksum: "md5-abc" }).ok).toBe(false);
  });
});

describe("deck fingerprints", () => {
  it("ignore card order and line-ending noise, but not text", async () => {
    const a = await deckFingerprint([card(1), card(2)]);
    expect(await deckFingerprint([card(2), card(1)])).toBe(a);
    expect(await deckFingerprint([card(2), { ...card(1), front: "Front 1\r\n" }])).toBe(a);
    expect(await deckFingerprint([card(1), card(2, "Changed")])).not.toBe(a);
    expect(await deckFingerprint([card(1)])).not.toBe(a);
  });
});

describe("the difference between a deck and a snapshot", () => {
  it("sorts cards into changed, missing, added since and unchanged", () => {
    const snapshot = { cards: [card(1), card(2, "Old front"), card(3)] };
    const current = [card(1, "Front 1\n"), card(2, "New front"), card(4)];
    const diff = diffSnapshot(current, snapshot);
    expect(diff.unchanged).toBe(1);
    expect(diff.changed).toEqual([
      { id: id(2), current: card(2, "New front"), snapshot: card(2, "Old front") },
    ]);
    expect(diff.missing).toEqual([card(3)]);
    expect(diff.added).toEqual([card(4)]);
  });

  it("treats a card already added back by an earlier restore as present, once", () => {
    const snapshot = {
      cards: [
        card(1),
        { ...card(2), front: "Same", back: "Same" },
        { ...card(3), front: "Same", back: "Same" },
      ],
    };
    // Card 2 was added back with a new id; card 3 has not been.
    const current = [card(1), { ...card(9), front: "Same", back: "Same" }];
    const diff = diffSnapshot(current, snapshot);
    expect(diff.unchanged).toBe(2);
    expect(diff.missing.map((entry) => entry.id)).toEqual([id(3)]);
    expect(diff.added).toEqual([]);
  });
});

describe("restore batches", () => {
  it("split by card count and by size, keeping every card once", () => {
    const changed = [card(1), card(2), card(3)];
    const missing = [card(4), card(5, "x".repeat(400))];
    const batches = restoreBatches(changed, missing, 600, 2);
    expect(batches.map((b) => [b.restore.length, b.recreate.length])).toEqual([
      [2, 0],
      [1, 1],
      [0, 1],
    ]);
    expect(batches[1]?.recreate[0]).toEqual({ front: "Front 4", back: "Back 4" });
    expect(restoreBatches([], [])).toEqual([]);
  });
});
