/// <reference types="node" />
// The package itself stays free of Node APIs; only these tests use Node (fs, crypto, sqlite).
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

import { strFromU8, unzipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";

import {
  APKG_FIELDS,
  APKG_NOTE_TYPE,
  APKG_NOTE_TYPE_ID,
  type ApkgDeck,
  buildApkg,
  deckIdFor,
  fieldChecksum,
  sha1Hex,
  splitBilingual,
} from "./apkg";

/*
 * The Anki package: the bilingual split, the checksum Anki uses, and the
 * collection inside the zip, opened with SQLite (node:sqlite) and checked
 * row by row against Anki's legacy schema.
 */

const sqlite = await import("node:sqlite").catch(() => null);
const dir = mkdtempSync(join(tmpdir(), "medos-apkg-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const NOW = new Date("2026-12-29T08:00:00Z");

const deck: ApkgDeck = {
  name: "MedOS::Pharmacology I::Week 4 · Autonomic pharmacology",
  cards: [
    {
      id: "0b9d6a52-6a43-4c8a-9b1f-6f0c9a1e2d01",
      front: "Beta-1 receptor: G protein?\nDE: Beta-1-Rezeptor: welches G-Protein?",
      back: "EN: Gs\nDE: Gs",
      tags: ["MedOS::pharmacology::week-4::lecture-2", "MedOS::from-study-guide"],
      source: "Pharmacology I · Week 4 · Lecture 2",
    },
    {
      id: "0b9d6a52-6a43-4c8a-9b1f-6f0c9a1e2d02",
      front: "Plain <b>text</b> & a tab\there",
      back: "Line one\nLine two",
      tags: [],
      source: null,
    },
  ],
};

describe("splitBilingual", () => {
  it("leaves text without a German marker unchanged", () => {
    expect(splitBilingual("EN: only English\nsecond line")).toEqual({
      en: "EN: only English\nsecond line",
      de: "",
    });
  });

  it("moves marked German lines to the DE part and drops the markers", () => {
    expect(splitBilingual("Myocardial infarction\nDE: Herzinfarkt")).toEqual({
      en: "Myocardial infarction",
      de: "Herzinfarkt",
    });
    expect(splitBilingual("EN: heart\nDeutsch: Herz\nmit Klappen\nEnglish: valves")).toEqual({
      en: "heart\nvalves",
      de: "Herz\nmit Klappen",
    });
  });

  it("keeps a German-only side in the main part, so a card always has a front", () => {
    expect(splitBilingual("DE: Niere")).toEqual({ en: "Niere", de: "" });
  });

  it("does not treat words that merely start with de or en as markers", () => {
    expect(splitBilingual("Dexamethasone: a steroid").de).toBe("");
    expect(splitBilingual("Endocarditis: infection").en).toBe("Endocarditis: infection");
  });
});

describe("sha1Hex", () => {
  it("matches Node's SHA-1 for ASCII, Unicode and long input", () => {
    for (const text of ["", "abc", "Herzinfarkt – Größe", "x".repeat(1000), "a".repeat(55)]) {
      expect(sha1Hex(text)).toBe(createHash("sha1").update(text, "utf8").digest("hex"));
    }
  });

  it("gives Anki's checksum: the first 8 hex digits as a number", () => {
    expect(fieldChecksum("abc")).toBe(0xa9993e36);
  });
});

describe("deckIdFor", () => {
  it("is stable for a name and stays a safe millisecond id", () => {
    expect(deckIdFor("MedOS::A")).toBe(deckIdFor("MedOS::A"));
    expect(deckIdFor("MedOS::A")).not.toBe(deckIdFor("MedOS::B"));
    expect(Number.isSafeInteger(deckIdFor("x"))).toBe(true);
    expect(deckIdFor("x")).toBeGreaterThan(1_000_000_000_000);
  });
});

describe("buildApkg", () => {
  const files = unzipSync(buildApkg(deck, NOW));

  it("zips the collection and an empty media list", () => {
    expect(Object.keys(files).sort()).toEqual(["collection.anki2", "media"]);
    expect(strFromU8(files.media!)).toBe("{}");
    expect(strFromU8(files["collection.anki2"]!.subarray(0, 16))).toBe("SQLite format 3\0");
  });

  describe.skipIf(!sqlite)("the collection, read with SQLite", () => {
    let db: DatabaseSync;
    const read = () => {
      if (!db) {
        const path = join(dir, "collection.anki2");
        writeFileSync(path, files["collection.anki2"]!);
        db = new sqlite!.DatabaseSync(path, { readOnly: true });
      }
      return db;
    };
    afterAll(() => db?.close());

    it("passes SQLite's integrity check and has Anki's tables", () => {
      expect(read().prepare("PRAGMA integrity_check").all()).toEqual([{ integrity_check: "ok" }]);
      const tables = read()
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all()
        .map((row) => row.name);
      expect(tables).toEqual(["cards", "col", "graves", "notes", "revlog"]);
    });

    it("describes the note type, its EN/DE fields and the deck in col", () => {
      const col = read().prepare("SELECT * FROM col").get() as Record<string, unknown>;
      expect(col).toMatchObject({ id: 1, ver: 11, usn: 0, mod: NOW.getTime() });
      const models = JSON.parse(col.models as string) as Record<string, Record<string, unknown>>;
      const model = models[String(APKG_NOTE_TYPE_ID)]!;
      expect(model.name).toBe(APKG_NOTE_TYPE);
      expect((model.flds as { name: string; ord: number }[]).map((f) => [f.ord, f.name])).toEqual(
        APKG_FIELDS.map((name, ord) => [ord, name]),
      );
      const [template] = model.tmpls as { qfmt: string; afmt: string }[];
      expect(template!.qfmt).toContain("{{Front}}");
      expect(template!.qfmt).toContain("{{Front DE}}");
      expect(template!.afmt).toContain("{{Back DE}}");
      const decks = JSON.parse(col.decks as string) as Record<string, { name: string }>;
      expect(decks[String(deckIdFor(deck.name))]!.name).toBe(deck.name);
      expect(decks["1"]!.name).toBe("Default");
      expect(Object.keys(JSON.parse(col.dconf as string))).toEqual(["1"]);
    });

    it("writes one note per card with the EN/DE fields split", () => {
      const notes = read()
        .prepare("SELECT guid, mid, tags, flds, sfld, csum, usn FROM notes ORDER BY id")
        .all();
      expect(notes).toHaveLength(2);
      const [first, second] = notes as Record<string, string | number>[];
      expect(first).toMatchObject({
        guid: deck.cards[0]!.id,
        mid: APKG_NOTE_TYPE_ID,
        usn: -1,
        tags: " MedOS::pharmacology::week-4::lecture-2 MedOS::from-study-guide ",
        sfld: "Beta-1 receptor: G protein?",
        csum: fieldChecksum("Beta-1 receptor: G protein?"),
      });
      expect(String(first!.flds).split("\u001f")).toEqual([
        "Beta-1 receptor: G protein?",
        "Gs",
        "Beta-1-Rezeptor: welches G-Protein?",
        "Gs",
        "Pharmacology I · Week 4 · Lecture 2",
      ]);
      expect(String(second!.flds).split("\u001f")).toEqual([
        "Plain &lt;b&gt;text&lt;/b&gt; &amp; a tab here",
        "Line one<br>Line two",
        "",
        "",
        "",
      ]);
      expect(second!.tags).toBe("");
    });

    it("writes each card as new, in the deck, linked to its note", () => {
      const rows = read()
        .prepare(
          `SELECT c.nid = n.id AS linked, c.did, c.ord, c.type, c.queue, c.due, c.ivl, c.reps
           FROM cards c JOIN notes n ON n.id = c.nid ORDER BY c.due`,
        )
        .all();
      expect(rows).toEqual([
        {
          linked: 1,
          did: deckIdFor(deck.name),
          ord: 0,
          type: 0,
          queue: 0,
          due: 1,
          ivl: 0,
          reps: 0,
        },
        {
          linked: 1,
          did: deckIdFor(deck.name),
          ord: 0,
          type: 0,
          queue: 0,
          due: 2,
          ivl: 0,
          reps: 0,
        },
      ]);
      expect(read().prepare("SELECT count(*) AS n FROM revlog").get()).toEqual({ n: 0 });
    });
  });

  it("handles an empty deck and a large one", () => {
    expect(Object.keys(unzipSync(buildApkg({ name: "Empty", cards: [] }, NOW)))).toHaveLength(2);
    const many: ApkgDeck = {
      name: "MedOS::Big",
      cards: Array.from({ length: 2500 }, (_, index) => ({
        id: `card-${index}`,
        front: `Question ${index}\nDE: Frage ${index}`,
        back: "A".repeat(index % 7 === 0 ? 6000 : 20),
        tags: [],
        source: null,
      })),
    };
    const collection = unzipSync(buildApkg(many, NOW))["collection.anki2"]!;
    if (!sqlite) return;
    const path = join(dir, "big.anki2");
    writeFileSync(path, collection);
    const db = new sqlite.DatabaseSync(path, { readOnly: true });
    expect(db.prepare("PRAGMA integrity_check").all()).toEqual([{ integrity_check: "ok" }]);
    expect(db.prepare("SELECT count(*) AS n FROM notes").get()).toEqual({ n: 2500 });
    expect(db.prepare("SELECT count(DISTINCT guid) AS n FROM notes").get()).toEqual({ n: 2500 });
    db.close();
  });
});
