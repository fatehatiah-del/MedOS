/*
 * Reading flashcards from an Anki "Notes in Plain Text" export, or any
 * tab-, comma- or semicolon-separated file of front and back.
 *
 * - Header lines (#separator:, #html:, #columns:, #deck column:, #tags column:,
 *   #guid column:, #notetype column:, #deck:, #tags:) are read as Anki writes
 *   them, so a file exported from Anki or from MedOS needs no settings.
 * - Without a #separator header the separator is the first of tab, semicolon
 *   or comma found outside quotes in the first card line.
 * - Fields follow CSV quoting: a field in double quotes may hold the separator,
 *   line breaks and "" for a quote.
 * - HTML fields (the Anki default) become plain text: <br>, <div> and <p> are
 *   line breaks, other tags are dropped and entities decoded. Pictures and
 *   sounds are not imported; a card that only had one is reported.
 *
 * Only the text is imported: Anki's scheduling is not in this file, so every
 * imported card starts as new. Nothing is ever thrown for bad input: problems
 * come back as issues with their line number.
 */

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_CARDS = 5000;
/** The longest side MedOS keeps (the database's limit). */
export const MAX_IMPORT_SIDE = 5000;

export interface ImportedCard {
  front: string;
  back: string;
  /** The deck the file names for the card, if any (Anki's "A::B" path). */
  deck: string | null;
  tags: string[];
  /** Anki's note GUID; a MedOS export writes the card's own id here. */
  guid: string | null;
  /** The line the card starts on, counting from 1. */
  line: number;
}

export interface ImportIssue {
  /** The line the problem is on; 0 for the file as a whole. */
  line: number;
  message: string;
}

export interface AnkiImport {
  cards: ImportedCard[];
  issues: ImportIssue[];
  separator: string;
  html: boolean;
}

const NAMED_SEPARATORS: Record<string, string> = {
  tab: "\t",
  comma: ",",
  semicolon: ";",
  pipe: "|",
  colon: ":",
  space: " ",
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith("#")) {
      const code =
        name[1] === "x" || name[1] === "X"
          ? Number.parseInt(name.slice(2), 16)
          : Number.parseInt(name.slice(1), 10);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** An Anki HTML field as plain text. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(div|p|li|h[1-6]|tr)\s*>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "• ")
      .replace(/<[^>]*>/g, ""),
  )
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Media references Anki writes into fields: [sound:x.mp3] and <img src="x">. */
const MEDIA = /\[sound:[^\]]*\]|<img\b[^>]*>/gi;

interface Row {
  fields: string[];
  line: number;
}

/**
 * Splits `text` into rows of fields. Quoted fields may span lines. A quote
 * that is never closed is reported and the rest of the file is one field.
 */
function splitRows(
  text: string,
  separator: string,
  startLine: number,
  issues: ImportIssue[],
): Row[] {
  const rows: Row[] = [];
  let fields: string[] = [];
  let field = "";
  let quoted = false;
  let atFieldStart = true;
  let line = startLine;
  let rowLine = startLine;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        if (char === "\n") line += 1;
        field += char;
      }
      continue;
    }
    if (char === '"' && atFieldStart) {
      quoted = true;
      atFieldStart = false;
      continue;
    }
    if (char === separator) {
      fields.push(field);
      field = "";
      atFieldStart = true;
      continue;
    }
    if (char === "\r" && text[index + 1] === "\n") continue;
    if (char === "\n" || char === "\r") {
      fields.push(field);
      rows.push({ fields, line: rowLine });
      fields = [];
      field = "";
      atFieldStart = true;
      line += 1;
      rowLine = line;
      continue;
    }
    field += char;
    atFieldStart = false;
  }
  if (quoted) issues.push({ line: rowLine, message: "A quoted field is never closed." });
  if (field !== "" || fields.length > 0) {
    fields.push(field);
    rows.push({ fields, line: rowLine });
  }
  return rows.filter((row) => row.fields.some((value) => value.trim() !== ""));
}

/** The first of tab, semicolon or comma outside quotes in `line`; tab if none. */
function guessSeparator(line: string): string {
  let quoted = false;
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === "\t" || char === ";" || char === ",")) return char;
  }
  return "\t";
}

function columnNumber(value: string): number | null {
  const number = Number.parseInt(value, 10);
  return Number.isInteger(number) && number >= 1 && number <= 100 ? number - 1 : null;
}

/** Reads cards from the text of an Anki plain-text, TSV or CSV file. */
export function parseAnkiText(input: string): AnkiImport {
  const issues: ImportIssue[] = [];
  const text = input.replace(/^\uFEFF/, "");
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) {
    return {
      cards: [],
      issues: [
        { line: 0, message: "The file is larger than 5 MB. Split it and import each part." },
      ],
      separator: "\t",
      html: false,
    };
  }

  // Header lines: "#key:value" at the very top of the file.
  const header = new Map<string, string>();
  let offset = 0;
  let line = 1;
  while (offset < text.length && text[offset] === "#") {
    const end = text.indexOf("\n", offset);
    const raw = text.slice(offset + 1, end === -1 ? text.length : end).replace(/\r$/, "");
    const colon = raw.indexOf(":");
    if (colon > 0) header.set(raw.slice(0, colon).trim().toLowerCase(), raw.slice(colon + 1));
    offset = end === -1 ? text.length : end + 1;
    line += 1;
  }
  const body = text.slice(offset);

  const declared = header.get("separator")?.trim().toLowerCase();
  let separator: string;
  if (declared === undefined) {
    separator = guessSeparator(body.split(/\r?\n/).find((row) => row.trim() !== "") ?? "");
  } else if (declared in NAMED_SEPARATORS) {
    separator = NAMED_SEPARATORS[declared]!;
  } else if (declared.length === 1) {
    separator = declared;
  } else {
    issues.push({ line: 0, message: `Unknown separator "${declared}"; reading as tab-separated.` });
    separator = "\t";
  }
  // Anki's own default is HTML; a plain TSV or CSV without a header is read as text.
  const htmlHeader = header.get("html")?.trim().toLowerCase();
  const html = htmlHeader === undefined ? false : htmlHeader === "true";

  const deckColumn = columnNumber(header.get("deck column") ?? "");
  const tagsColumn = columnNumber(header.get("tags column") ?? "");
  const guidColumn = columnNumber(header.get("guid column") ?? "");
  const notetypeColumn = columnNumber(header.get("notetype column") ?? "");
  const fileDeck = header.get("deck")?.trim() || null;
  const fileTags = (header.get("tags") ?? "").split(/\s+/).filter(Boolean);
  const meta = new Set(
    [deckColumn, tagsColumn, guidColumn, notetypeColumn].filter(
      (value): value is number => value !== null,
    ),
  );
  const names = (header.get("columns") ?? "")
    .split(separator)
    .map((name) => name.trim().toLowerCase());
  const named = (name: string) => {
    const index = names.indexOf(name);
    return index >= 0 && !meta.has(index) ? index : null;
  };

  const rows = splitRows(body, separator, line, issues);
  const cards: ImportedCard[] = [];
  for (const row of rows) {
    const content = row.fields.map((_, index) => index).filter((index) => !meta.has(index));
    const frontIndex = named("front") ?? content[0];
    const backIndex = named("back") ?? content.find((index) => index !== frontIndex);
    if (frontIndex === undefined || backIndex === undefined) {
      issues.push({ line: row.line, message: "Needs a front and a back field." });
      continue;
    }
    const readField = (index: number) => {
      const raw = row.fields[index] ?? "";
      const media = MEDIA.test(raw);
      MEDIA.lastIndex = 0;
      const value = (html ? htmlToText(raw.replace(MEDIA, "")) : raw.replace(/\r\n/g, "\n")).trim();
      return { value, media };
    };
    const front = readField(frontIndex);
    const back = readField(backIndex);
    if (!front.value || !back.value) {
      issues.push({
        line: row.line,
        message:
          front.media || back.media
            ? "Skipped: one side is only a picture or sound, which MedOS does not import."
            : "Skipped: the front or the back is empty.",
      });
      continue;
    }
    if (front.value.length > MAX_IMPORT_SIDE || back.value.length > MAX_IMPORT_SIDE) {
      issues.push({ line: row.line, message: "Skipped: a side is longer than 5000 characters." });
      continue;
    }
    if (cards.length >= MAX_IMPORT_CARDS) {
      issues.push({
        line: row.line,
        message: `Stopped after ${MAX_IMPORT_CARDS} cards. Split the file and import the rest.`,
      });
      break;
    }
    const cell = (index: number | null) =>
      index === null ? null : (row.fields[index] ?? "").trim() || null;
    cards.push({
      front: front.value,
      back: back.value,
      deck: cell(deckColumn) ?? fileDeck,
      tags: [...fileTags, ...(cell(tagsColumn) ?? "").split(/\s+/).filter(Boolean)],
      guid: cell(guidColumn),
      line: row.line,
    });
  }
  if (cards.length === 0 && issues.length === 0) {
    issues.push({ line: 0, message: "The file has no cards." });
  }
  return { cards, issues, separator, html };
}
