import { strToU8, zipSync } from "fflate";

import { ankiField } from "./anki";
import { type SqliteRow, type SqliteTable, writeSqliteDatabase } from "./sqlite-writer";

/*
 * One flashcard deck as an Anki package (.apkg): a zip of an Anki
 * collection (collection.anki2, the legacy schema 11 that every Anki 2.1 and
 * later imports) and an empty media list. The package brings its own note
 * type, so nothing has to be set up in Anki first.
 *
 * Note type "MedOS EN/DE", fields in this order:
 *   Front, Back, Front DE, Back DE, Source
 *
 * English and German: a card side may mark lines "DE:" (or "Deutsch:") and
 * "EN:" (or "English:"). Marked German lines go to the DE field, the rest to
 * the main field, markers removed; a line without a marker belongs with the
 * line above it. A side without any German marker is copied unchanged, and a
 * side that is only German keeps it in the main field, so a card is never
 * left without a front. No text is translated or dropped.
 *
 * - The GUID is the card's MedOS id (as in the text export), so importing a
 *   newer package updates the same notes.
 * - Cards arrive as new: Anki starts its own scheduling. The FSRS history
 *   stays in MedOS and in the JSON export.
 * - The note type and deck ids are fixed (the deck's from its name), so
 *   repeated imports reuse them instead of creating copies.
 */

export const APKG_NOTE_TYPE = "MedOS EN/DE";
export const APKG_FIELDS = ["Front", "Back", "Front DE", "Back DE", "Source"] as const;

/** Fixed: one note type for every MedOS package. */
export const APKG_NOTE_TYPE_ID = 1_735_430_400_000;

export interface ApkgCard {
  /** The MedOS card id, used as the Anki GUID. */
  id: string;
  front: string;
  back: string;
  /** Anki tags; spaces are not allowed inside a tag. */
  tags: readonly string[];
  /** Where the card came from, shown under the answer. */
  source: string | null;
}

export interface ApkgDeck {
  /** The Anki deck path, levels separated by "::". */
  name: string;
  cards: readonly ApkgCard[];
}

export interface BilingualText {
  en: string;
  de: string;
}

const DE_MARK = /^\s*(?:de|deutsch)\s*:\s?/i;
const EN_MARK = /^\s*(?:en|english)\s*:\s?/i;

/** One card side split into its English and German parts, as described above. */
export function splitBilingual(text: string): BilingualText {
  const lines = text.split(/\r\n|\r|\n/);
  if (!lines.some((line) => DE_MARK.test(line))) return { en: text, de: "" };
  const en: string[] = [];
  const de: string[] = [];
  let target = en;
  for (const line of lines) {
    if (DE_MARK.test(line)) {
      target = de;
      de.push(line.replace(DE_MARK, ""));
    } else if (EN_MARK.test(line)) {
      target = en;
      en.push(line.replace(EN_MARK, ""));
    } else {
      target.push(line);
    }
  }
  const english = en.join("\n").trim();
  const german = de.join("\n").trim();
  return english ? { en: english, de: german } : { en: german, de: "" };
}

/* -------------------------------------------------------------------- sha1 */

/** SHA-1 of UTF-8 text as hex; Anki keys its duplicate check on it. */
export function sha1Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const length = bytes.length;
  const blocks = Math.ceil((length + 9) / 64);
  const data = new Uint8Array(blocks * 64);
  data.set(bytes);
  data[length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(data.length - 8, Math.floor((length * 8) / 2 ** 32));
  view.setUint32(data.length - 4, (length * 8) >>> 0);
  let [h0, h1, h2, h3, h4] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Uint32Array(80);
  for (let block = 0; block < blocks; block += 1) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(block * 64 + i * 4);
    for (let i = 16; i < 80; i += 1) {
      const x = w[i - 3]! ^ w[i - 8]! ^ w[i - 14]! ^ w[i - 16]!;
      w[i] = (x << 1) | (x >>> 31);
    }
    let [a, b, c, d, e] = [h0, h1, h2, h3, h4];
    for (let i = 0; i < 80; i += 1) {
      const [f, k] =
        i < 20
          ? [(b & c) | (~b & d), 0x5a827999]
          : i < 40
            ? [b ^ c ^ d, 0x6ed9eba1]
            : i < 60
              ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc]
              : [b ^ c ^ d, 0xca62c1d6];
      const temp = (((a << 5) | (a >>> 27)) + f + e + k + w[i]!) >>> 0;
      e = d;
      d = c;
      c = ((b << 30) | (b >>> 2)) >>> 0;
      b = a;
      a = temp;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map((h) => h.toString(16).padStart(8, "0")).join("");
}

/** Anki's checksum of a note's first field: the first 8 hex digits of its SHA-1. */
export const fieldChecksum = (text: string) => Number.parseInt(sha1Hex(text).slice(0, 8), 16);

/** A stable deck id from the deck path, in Anki's millisecond-id range. */
export function deckIdFor(name: string): number {
  return 1_500_000_000_000 + (Number.parseInt(sha1Hex(name).slice(0, 10), 16) % 100_000_000_000);
}

/* ------------------------------------------------------------- collection */

const CSS = `.card {
  font-family: system-ui, -apple-system, "Segoe UI", Arial, sans-serif;
  font-size: 20px;
  line-height: 1.5;
  text-align: left;
  color: black;
  background-color: white;
}
.de { margin-top: 0.75em; padding-top: 0.5em; border-top: 1px dashed #888; }
.source { margin-top: 1.5em; font-size: 14px; color: #555; }
.nightMode .source { color: #bbb; }`;

const QFMT = `{{Front}}
{{#Front DE}}<div class="de" lang="de">{{Front DE}}</div>{{/Front DE}}`;

const AFMT = `{{FrontSide}}

<hr id="answer">

{{Back}}
{{#Back DE}}<div class="de" lang="de">{{Back DE}}</div>{{/Back DE}}
{{#Source}}<div class="source">{{Source}}</div>{{/Source}}`;

const LATEX_PRE = `\\documentclass[12pt]{article}
\\special{papersize=3in,5in}
\\usepackage[utf8]{inputenc}
\\usepackage{amssymb,amsmath}
\\pagestyle{empty}
\\setlength{\\parindent}{0in}
\\begin{document}
`;

function deckJson(id: number, name: string, mod: number) {
  return {
    id,
    name,
    desc: "",
    mod,
    usn: -1,
    collapsed: false,
    browserCollapsed: false,
    newToday: [0, 0],
    revToday: [0, 0],
    lrnToday: [0, 0],
    timeToday: [0, 0],
    dyn: 0,
    conf: 1,
    extendNew: 0,
    extendRev: 0,
  };
}

function noteTypeJson(deckId: number, mod: number) {
  return {
    id: APKG_NOTE_TYPE_ID,
    name: APKG_NOTE_TYPE,
    type: 0,
    mod,
    usn: -1,
    sortf: 0,
    did: deckId,
    tmpls: [{ name: "Card 1", ord: 0, qfmt: QFMT, afmt: AFMT, did: null, bqfmt: "", bafmt: "" }],
    flds: APKG_FIELDS.map((name, ord) => ({
      name,
      ord,
      sticky: false,
      rtl: false,
      font: "Arial",
      size: 20,
      media: [],
    })),
    css: CSS,
    latexPre: LATEX_PRE,
    latexPost: "\\end{document}",
    latexsvg: false,
    // Card 1 needs Front or Front DE.
    req: [[0, "any", [0, 2]]],
    tags: [],
    vers: [],
  };
}

const DECK_CONFIG = {
  id: 1,
  name: "Default",
  mod: 0,
  usn: 0,
  maxTaken: 60,
  autoplay: true,
  timer: 0,
  replayq: true,
  dyn: false,
  new: {
    delays: [1, 10],
    ints: [1, 4, 0],
    initialFactor: 2500,
    order: 1,
    perDay: 20,
    bury: false,
    separate: true,
  },
  rev: {
    perDay: 200,
    ease4: 1.3,
    ivlFct: 1,
    maxIvl: 36_500,
    bury: false,
    hardFactor: 1.2,
    fuzz: 0.05,
    minSpace: 1,
  },
  lapse: { delays: [10], mult: 0, minInt: 1, leechFails: 8, leechAction: 1 },
};

export const ANKI_SCHEMA = {
  col: `CREATE TABLE col (
    id              integer primary key,
    crt             integer not null,
    mod             integer not null,
    scm             integer not null,
    ver             integer not null,
    dty             integer not null,
    usn             integer not null,
    ls              integer not null,
    conf            text not null,
    models          text not null,
    decks           text not null,
    dconf           text not null,
    tags            text not null
)`,
  notes: `CREATE TABLE notes (
    id              integer primary key,
    guid            text not null,
    mid             integer not null,
    mod             integer not null,
    usn             integer not null,
    tags            text not null,
    flds            text not null,
    sfld            integer not null,
    csum            integer not null,
    flags           integer not null,
    data            text not null
)`,
  cards: `CREATE TABLE cards (
    id              integer primary key,
    nid             integer not null,
    did             integer not null,
    ord             integer not null,
    mod             integer not null,
    usn             integer not null,
    type            integer not null,
    queue           integer not null,
    due             integer not null,
    ivl             integer not null,
    factor          integer not null,
    reps            integer not null,
    lapses          integer not null,
    left            integer not null,
    odue            integer not null,
    odid            integer not null,
    flags           integer not null,
    data            text not null
)`,
  revlog: `CREATE TABLE revlog (
    id              integer primary key,
    cid             integer not null,
    usn             integer not null,
    ease            integer not null,
    ivl             integer not null,
    lastIvl         integer not null,
    factor          integer not null,
    time            integer not null,
    type            integer not null
)`,
  graves: `CREATE TABLE graves (
    usn             integer not null,
    oid             integer not null,
    type            integer not null
)`,
} as const;

/** Anki's field separator inside notes.flds. */
const FIELD_SEPARATOR = "\u001f";

/** The Anki collection (SQLite file bytes) for one deck. */
export function ankiCollection(deck: ApkgDeck, now: Date): Uint8Array {
  const nowMs = now.getTime();
  const nowSec = Math.floor(nowMs / 1000);
  const dayStart = Math.floor(nowSec / 86_400) * 86_400;
  const deckName = deck.name.trim() || "MedOS";
  const deckId = deckIdFor(deckName);

  const noteRows: SqliteRow[] = [];
  const cardRows: SqliteRow[] = [];
  for (const [index, card] of deck.cards.entries()) {
    const front = splitBilingual(card.front);
    const back = splitBilingual(card.back);
    const fields = [front.en, back.en, front.de, back.de, card.source ?? ""].map(ankiField);
    const tags = card.tags.map((tag) => tag.replace(/\s+/g, "-")).filter(Boolean);
    const id = nowMs + index;
    noteRows.push({
      rowid: id,
      values: [
        null,
        card.id,
        APKG_NOTE_TYPE_ID,
        nowSec,
        -1,
        tags.length > 0 ? ` ${tags.join(" ")} ` : "",
        fields.join(FIELD_SEPARATOR),
        front.en,
        fieldChecksum(front.en),
        0,
        "",
      ],
    });
    // A new card: type 0, queue 0, due = its position in the new queue.
    cardRows.push({
      rowid: id,
      values: [null, id, deckId, 0, nowSec, -1, 0, 0, index + 1, 0, 0, 0, 0, 0, 0, 0, 0, ""],
    });
  }

  const conf = {
    activeDecks: [deckId],
    curDeck: deckId,
    newSpread: 0,
    collapseTime: 1200,
    timeLim: 0,
    estTimes: true,
    dueCounts: true,
    curModel: APKG_NOTE_TYPE_ID,
    nextPos: deck.cards.length + 1,
    sortType: "noteFld",
    sortBackwards: false,
    addToCur: true,
  };
  const decks = {
    "1": deckJson(1, "Default", nowSec),
    [String(deckId)]: deckJson(deckId, deckName, nowSec),
  };
  const models = { [String(APKG_NOTE_TYPE_ID)]: noteTypeJson(deckId, nowSec) };

  const tables: SqliteTable[] = [
    {
      name: "col",
      sql: ANKI_SCHEMA.col,
      rows: [
        {
          rowid: 1,
          values: [
            null,
            dayStart,
            nowMs,
            nowMs,
            11,
            0,
            0,
            0,
            JSON.stringify(conf),
            JSON.stringify(models),
            JSON.stringify(decks),
            JSON.stringify({ "1": DECK_CONFIG }),
            "{}",
          ],
        },
      ],
    },
    { name: "notes", sql: ANKI_SCHEMA.notes, rows: noteRows },
    { name: "cards", sql: ANKI_SCHEMA.cards, rows: cardRows },
    { name: "revlog", sql: ANKI_SCHEMA.revlog, rows: [] },
    { name: "graves", sql: ANKI_SCHEMA.graves, rows: [] },
  ];
  return writeSqliteDatabase(tables);
}

/** The .apkg file: the collection and an empty media list, zipped. */
export function buildApkg(deck: ApkgDeck, now: Date = new Date()): Uint8Array {
  const mtime = now;
  return zipSync(
    {
      "collection.anki2": [ankiCollection(deck, now), { mtime }],
      media: [strToU8("{}"), { mtime }],
    },
    { level: 6 },
  );
}
