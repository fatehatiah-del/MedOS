/// <reference types="node" />
// The package itself stays free of Node APIs; only these tests use Node (fs, crypto, sqlite).
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

import { afterAll, describe, expect, it } from "vitest";

import { encodeRecord, varint, writeSqliteDatabase } from "./sqlite-writer";

/*
 * The writer is checked against SQLite itself: Node 22's built-in node:sqlite
 * opens each file, runs PRAGMA integrity_check and reads every row back.
 */

const sqlite = await import("node:sqlite").catch(() => null);
const dir = mkdtempSync(join(tmpdir(), "medos-sqlite-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let fileCount = 0;
function open(bytes: Uint8Array): DatabaseSync {
  const path = join(dir, `db-${(fileCount += 1)}.sqlite`);
  writeFileSync(path, bytes);
  return new sqlite!.DatabaseSync(path, { readOnly: true });
}

const integrity = (db: DatabaseSync) =>
  (db.prepare("PRAGMA integrity_check").all() as { integrity_check: string }[]).map(
    (row) => row.integrity_check,
  );

describe("varint", () => {
  it("writes SQLite's big-endian 7-bit groups", () => {
    expect([...varint(0)]).toEqual([0]);
    expect([...varint(127)]).toEqual([127]);
    expect([...varint(128)]).toEqual([0x81, 0x00]);
    expect([...varint(300)]).toEqual([0x82, 0x2c]);
    expect(varint(2n ** 56n - 1n)).toHaveLength(8);
    expect(varint(2n ** 56n)).toHaveLength(9);
    expect([...varint(-1)]).toEqual(Array(9).fill(0xff));
  });
});

describe("encodeRecord", () => {
  it("picks the smallest serial type for each value", () => {
    // header size 6, then NULL, 0, 1, int8, text "ab" (2*2+13 = 17)
    expect([...encodeRecord([null, 0, 1, 5, "ab"])]).toEqual([6, 0, 8, 9, 1, 17, 5, 97, 98]);
  });
});

describe.skipIf(!sqlite)("writeSqliteDatabase", () => {
  it("writes an empty table that SQLite accepts", () => {
    const db = open(writeSqliteDatabase([{ name: "t", sql: "CREATE TABLE t (a text)", rows: [] }]));
    expect(integrity(db)).toEqual(["ok"]);
    expect(db.prepare("SELECT count(*) AS n FROM t").get()).toEqual({ n: 0 });
    db.close();
  });

  it("round-trips every kind of value, with the rowid alias", () => {
    const bytes = writeSqliteDatabase([
      {
        name: "items",
        sql: "CREATE TABLE items (id integer primary key, n integer, f real, s text, b blob)",
        rows: [
          {
            rowid: 1_700_000_000_123,
            values: [null, -129, 1.5, "Herz – ä ö ü ß", Uint8Array.of(1, 2)],
          },
          { rowid: 2, values: [null, 2n ** 40n, -0.25, "", new Uint8Array(0)] },
          { rowid: -5, values: [null, -(2n ** 63n), 0, null, null] },
        ],
      },
    ]);
    const db = open(bytes);
    expect(integrity(db)).toEqual(["ok"]);
    const rows = db.prepare("SELECT id, n, f, s, b FROM items ORDER BY id").all();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ id: -5, f: 0, s: null });
    expect(rows[1]).toMatchObject({ id: 2, n: 2 ** 40, f: -0.25, s: "" });
    expect(rows[2]).toMatchObject({ id: 1_700_000_000_123, n: -129, f: 1.5, s: "Herz – ä ö ü ß" });
    expect([...(rows[2]!.b as Uint8Array)]).toEqual([1, 2]);
    db.close();
  });

  it("builds interior pages and overflow chains for large tables", () => {
    const long = "x".repeat(10_000) + "ende";
    const rows = Array.from({ length: 3000 }, (_, index) => ({
      rowid: index + 1,
      values: [null, `row ${index + 1}`, index % 500 === 0 ? long : "short"] as const,
    }));
    const bytes = writeSqliteDatabase([
      { name: "a", sql: "CREATE TABLE a (id integer primary key, name text, body text)", rows },
      { name: "b", sql: "CREATE TABLE b (x integer not null)", rows: [{ rowid: 1, values: [7] }] },
    ]);
    expect(bytes.length % 4096).toBe(0);
    const db = open(bytes);
    expect(integrity(db)).toEqual(["ok"]);
    expect(db.prepare("SELECT count(*) AS n, sum(length(body)) AS len FROM a").get()).toEqual({
      n: 3000,
      len: 6 * long.length + 2994 * 5,
    });
    expect(db.prepare("SELECT body FROM a WHERE id = 501").get()).toEqual({ body: long });
    expect(db.prepare("SELECT name FROM a WHERE id = 2999").get()).toEqual({ name: "row 2999" });
    expect(db.prepare("SELECT x FROM b").get()).toEqual({ x: 7 });
    db.close();
  });

  it("splits interior pages when one cannot point to every leaf", () => {
    // One 3 kB row per leaf: 1200 leaves need three interior pages under a root.
    const rows = Array.from({ length: 1200 }, (_, index) => ({
      rowid: index * 1000 + 1,
      values: [String(index % 10).repeat(3000)],
    }));
    const db = open(writeSqliteDatabase([{ name: "big", sql: "CREATE TABLE big (v text)", rows }]));
    expect(integrity(db)).toEqual(["ok"]);
    expect(db.prepare("SELECT count(*) AS n FROM big").get()).toEqual({ n: 1200 });
    expect(db.prepare("SELECT substr(v, 1, 3) AS v FROM big WHERE rowid = 1199001").get()).toEqual({
      v: "999",
    });
    db.close();
  });

  it("refuses duplicate rowids", () => {
    expect(() =>
      writeSqliteDatabase([
        {
          name: "t",
          sql: "CREATE TABLE t (a)",
          rows: [
            { rowid: 1, values: [1] },
            { rowid: 1, values: [2] },
          ],
        },
      ]),
    ).toThrow(/Duplicate rowid/);
  });
});
