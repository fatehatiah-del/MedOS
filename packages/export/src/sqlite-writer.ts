/*
 * A minimal SQLite database file writer, enough to build an Anki collection
 * without a native SQLite library: rowid tables only (no indexes, views or
 * triggers), UTF-8 text, written once in full. It follows the published file
 * format (https://www.sqlite.org/fileformat2.html):
 *
 * - page 1 starts with the 100-byte database header, then the schema table
 *   (sqlite_master), which must fit on that one page;
 * - each table is a B-tree of leaf pages (0x0D) under interior pages (0x05)
 *   as needed, cells in rowid order;
 * - a record too large for its page spills into a chain of overflow pages,
 *   split exactly as the format's rule for table leaves prescribes;
 * - no free pages: every page belongs to a tree or an overflow chain.
 *
 * The tests open the result with SQLite itself and run its integrity check.
 */

export type SqliteValue = null | number | bigint | string | Uint8Array;

export interface SqliteRow {
  rowid: number | bigint;
  /**
   * The row's columns in table order. A column declared INTEGER PRIMARY KEY
   * is the rowid itself and is stored as null, as SQLite does.
   */
  values: readonly SqliteValue[];
}

export interface SqliteTable {
  name: string;
  /** The CREATE TABLE statement, as SQLite will show it. */
  sql: string;
  rows: readonly SqliteRow[];
}

export const SQLITE_PAGE_SIZE = 4096;
/** The SQLite version the header names as the last writer (3.45.1). */
const WRITER_VERSION = 3_045_001;

const utf8 = new TextEncoder();

/* ------------------------------------------------------------------ varint */

/** SQLite's variable-length integer: 1 to 9 bytes, big-endian, 7 bits a byte. */
export function varint(input: number | bigint): Uint8Array {
  let value = BigInt.asUintN(64, BigInt(input));
  if (value < 0x80n) return Uint8Array.of(Number(value));
  if (value > 0x00ff_ffff_ffff_ffffn) {
    // Nine bytes: eight of 7 bits, then a full last byte.
    const bytes = new Uint8Array(9);
    bytes[8] = Number(value & 0xffn);
    value >>= 8n;
    for (let index = 7; index >= 0; index -= 1) {
      bytes[index] = Number(value & 0x7fn) | 0x80;
      value >>= 7n;
    }
    return bytes;
  }
  const groups: number[] = [];
  while (value > 0n) {
    groups.unshift(Number(value & 0x7fn));
    value >>= 7n;
  }
  return Uint8Array.from(groups, (group, index) =>
    index < groups.length - 1 ? group | 0x80 : group,
  );
}

/* ------------------------------------------------------------------ record */

const INT_SIZES: readonly [serialType: number, bytes: number, max: bigint][] = [
  [1, 1, 0x7fn],
  [2, 2, 0x7fffn],
  [3, 3, 0x7f_ffffn],
  [4, 4, 0x7fff_ffffn],
  [5, 6, 0x7fff_ffff_ffffn],
  [6, 8, 0x7fff_ffff_ffff_ffffn],
];

function bigEndian(value: bigint, bytes: number): Uint8Array {
  const out = new Uint8Array(bytes);
  let rest = BigInt.asUintN(bytes * 8, value);
  for (let index = bytes - 1; index >= 0; index -= 1) {
    out[index] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return out;
}

/** The serial type and body of one value. */
function encodeValue(value: SqliteValue): [serialType: number, body: Uint8Array] {
  if (value === null) return [0, new Uint8Array(0)];
  if (typeof value === "string") {
    const bytes = utf8.encode(value);
    return [bytes.length * 2 + 13, bytes];
  }
  if (value instanceof Uint8Array) return [value.length * 2 + 12, value];
  if (typeof value === "number" && !Number.isInteger(value)) {
    if (!Number.isFinite(value)) throw new Error("SQLite cannot store NaN or infinity here.");
    const body = new Uint8Array(8);
    new DataView(body.buffer).setFloat64(0, value);
    return [7, body];
  }
  const integer = BigInt(value);
  if (integer === 0n) return [8, new Uint8Array(0)];
  if (integer === 1n) return [9, new Uint8Array(0)];
  const magnitude = integer < 0n ? -integer - 1n : integer;
  for (const [serialType, bytes, max] of INT_SIZES) {
    if (magnitude <= max) return [serialType, bigEndian(integer, bytes)];
  }
  throw new Error(`Integer out of range for SQLite: ${integer}`);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** A row's values in SQLite's record format: a header of serial types, then the bodies. */
export function encodeRecord(values: readonly SqliteValue[]): Uint8Array {
  const encoded = values.map(encodeValue);
  const types = concat(encoded.map(([serialType]) => varint(serialType)));
  // The header size counts its own varint, whose length can depend on the size.
  let headerSize = types.length + 1;
  while (varint(headerSize).length + types.length !== headerSize) {
    headerSize = varint(headerSize).length + types.length;
  }
  return concat([varint(headerSize), types, ...encoded.map(([, body]) => body)]);
}

/* ----------------------------------------------------------------- B-trees */

interface Page {
  number: number;
  bytes: Uint8Array;
}

class Pager {
  readonly pages: Page[] = [];
  constructor(readonly size: number) {}

  /** Reserves the next page number; page 1 is reserved by the writer first. */
  allocate(): Page {
    const page = { number: this.pages.length + 1, bytes: new Uint8Array(this.size) };
    this.pages.push(page);
    return page;
  }
}

/** Splits a leaf cell's payload between the page and an overflow chain. */
function leafCell(pager: Pager, rowid: bigint, payload: Uint8Array): Uint8Array {
  const usable = pager.size;
  const maxLocal = usable - 35;
  const head = concat([varint(payload.length), varint(rowid)]);
  if (payload.length <= maxLocal) return concat([head, payload]);
  const minLocal = Math.floor(((usable - 12) * 32) / 255) - 23;
  const k = minLocal + ((payload.length - minLocal) % (usable - 4));
  const local = k <= maxLocal ? k : minLocal;
  // The chain: each overflow page holds a 4-byte next-page number and usable - 4 bytes.
  const chunk = usable - 4;
  const rest = payload.subarray(local);
  const chain: Page[] = [];
  for (let offset = 0; offset < rest.length; offset += chunk) {
    const page = pager.allocate();
    page.bytes.set(rest.subarray(offset, offset + chunk), 4);
    chain.push(page);
  }
  for (const [index, page] of chain.entries()) {
    const next = chain[index + 1]?.number ?? 0;
    new DataView(page.bytes.buffer).setUint32(0, next);
  }
  const pointer = new Uint8Array(4);
  new DataView(pointer.buffer).setUint32(0, chain[0]!.number);
  return concat([head, payload.subarray(0, local), pointer]);
}

/** Writes cells into a B-tree page whose header starts at `offset` (100 on page 1). */
function fillPage(
  page: Page,
  offset: number,
  kind: "leaf" | "interior",
  cells: readonly Uint8Array[],
  rightChild = 0,
): void {
  const { bytes } = page;
  const view = new DataView(bytes.buffer);
  const headerSize = kind === "leaf" ? 8 : 12;
  let contentStart = bytes.length;
  const pointers: number[] = [];
  for (const cell of cells) {
    contentStart -= cell.length;
    bytes.set(cell, contentStart);
    pointers.push(contentStart);
  }
  const pointerEnd = offset + headerSize + cells.length * 2;
  if (pointerEnd > contentStart) throw new Error("SQLite page overflow while writing cells.");
  bytes[offset] = kind === "leaf" ? 0x0d : 0x05;
  view.setUint16(offset + 1, 0); // no freeblocks
  view.setUint16(offset + 3, cells.length);
  view.setUint16(offset + 5, contentStart === 65_536 ? 0 : contentStart);
  bytes[offset + 7] = 0; // no fragmented bytes
  if (kind === "interior") view.setUint32(offset + 8, rightChild);
  for (const [index, pointer] of pointers.entries()) {
    view.setUint16(offset + headerSize + index * 2, pointer);
  }
}

/** Greedy groups of cells that fit one page each (2 bytes of pointer per cell). */
function packCells<T extends { cell: Uint8Array }>(items: readonly T[], room: number): T[][] {
  const groups: T[][] = [];
  let current: T[] = [];
  let used = 0;
  for (const item of items) {
    const size = item.cell.length + 2;
    if (current.length > 0 && used + size > room) {
      groups.push(current);
      current = [];
      used = 0;
    }
    current.push(item);
    used += size;
  }
  if (current.length > 0 || groups.length === 0) groups.push(current);
  return groups;
}

/** Writes one table's B-tree and returns its root page number. */
function writeTable(pager: Pager, rows: readonly SqliteRow[]): number {
  const sorted = rows
    .map((row) => ({ rowid: BigInt(row.rowid), values: row.values }))
    .sort((a, b) => (a.rowid < b.rowid ? -1 : a.rowid > b.rowid ? 1 : 0));
  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index]!.rowid === sorted[index - 1]!.rowid) {
      throw new Error(`Duplicate rowid ${sorted[index]!.rowid}.`);
    }
  }
  const cells = sorted.map((row) => ({
    rowid: row.rowid,
    cell: leafCell(pager, row.rowid, encodeRecord(row.values)),
  }));
  let level = packCells(cells, pager.size - 8).map((group) => {
    const page = pager.allocate();
    fillPage(
      page,
      0,
      "leaf",
      group.map((item) => item.cell),
    );
    return { page: page.number, maxRowid: group.at(-1)?.rowid ?? 0n };
  });
  while (level.length > 1) {
    // Every child but the last becomes a cell (child page, largest rowid under it).
    const children = level.map((child) => {
      const pointer = new Uint8Array(4);
      new DataView(pointer.buffer).setUint32(0, child.page);
      return { ...child, cell: concat([pointer, varint(child.maxRowid)]) };
    });
    const groups: (typeof children)[] = [];
    let rest = children;
    const room = pager.size - 12;
    while (rest.length > 0) {
      // The group's last child is the right pointer, so it needs no cell room.
      let used = 0;
      let count = 0;
      while (count < rest.length - 1 && used + rest[count]!.cell.length + 2 <= room) {
        used += rest[count]!.cell.length + 2;
        count += 1;
      }
      groups.push(rest.slice(0, count + 1));
      rest = rest.slice(count + 1);
    }
    // An interior page needs at least one cell: never leave a lone child last.
    const last = groups.at(-1)!;
    const before = groups.at(-2);
    if (last.length === 1 && before && before.length > 1) last.unshift(before.pop()!);
    level = groups.map((group) => {
      const page = pager.allocate();
      const right = group.at(-1)!;
      fillPage(
        page,
        0,
        "interior",
        group.slice(0, -1).map((child) => child.cell),
        right.page,
      );
      return { page: page.number, maxRowid: right.maxRowid };
    });
  }
  return level[0]!.page;
}

/** The whole database file. Table names must be unique. */
export function writeSqliteDatabase(tables: readonly SqliteTable[]): Uint8Array {
  const pager = new Pager(SQLITE_PAGE_SIZE);
  const first = pager.allocate(); // page 1: header and sqlite_master
  const schemaRows: SqliteRow[] = tables.map((table, index) => ({
    rowid: index + 1,
    values: ["table", table.name, table.name, writeTable(pager, table.rows), table.sql],
  }));
  const schemaCells = schemaRows.map((row) => {
    const payload = encodeRecord(row.values);
    if (payload.length > SQLITE_PAGE_SIZE - 35) throw new Error("A table definition is too long.");
    return concat([varint(payload.length), varint(row.rowid), payload]);
  });
  fillPage(first, 100, "leaf", schemaCells);

  const header = first.bytes;
  const view = new DataView(header.buffer);
  header.set(utf8.encode("SQLite format 3\0"), 0);
  view.setUint16(16, SQLITE_PAGE_SIZE);
  header[18] = 1; // file format write version: legacy (rollback journal)
  header[19] = 1; // read version
  header[20] = 0; // reserved bytes per page
  header[21] = 64; // maximum embedded payload fraction
  header[22] = 32; // minimum embedded payload fraction
  header[23] = 32; // leaf payload fraction
  view.setUint32(24, 1); // file change counter
  view.setUint32(28, pager.pages.length); // database size in pages
  view.setUint32(32, 0); // first freelist trunk page
  view.setUint32(36, 0); // freelist pages
  view.setUint32(40, 1); // schema cookie
  view.setUint32(44, 4); // schema format number
  view.setUint32(48, 0); // default page cache size
  view.setUint32(52, 0); // no auto-vacuum
  view.setUint32(56, 1); // UTF-8
  view.setUint32(60, 0); // user version
  view.setUint32(64, 0); // incremental vacuum off
  view.setUint32(68, 0); // application id
  view.setUint32(92, 1); // version-valid-for: matches the change counter
  view.setUint32(96, WRITER_VERSION);

  return concat(pager.pages.map((page) => page.bytes));
}
