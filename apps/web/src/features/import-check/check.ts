import { DECK_SCHEMA, type DeckFile, type DeckFlashcard, type DeckMcq } from "./deck-schema";
import { type JsonValue, type Position, parseJsonWithPositions } from "./json-positions";
import { type JsonSchema, type SchemaIssue, assertSupported, validate } from "./json-schema";

/*
 * Checks a deck file and reports every problem with its line and column,
 * then previews what an import would add. A dry run: nothing is saved.
 */

export const MAX_FILE_BYTES = 2_000_000;
/** More findings than this are counted, not listed. */
export const MAX_FINDINGS = 200;
/** Items shown per kind in the preview. */
export const PREVIEW_ITEMS = 5;

export type Severity = "error" | "warning";

export interface Finding {
  severity: Severity;
  line: number;
  column: number;
  /** Where in the document, e.g. `mcqs[3].answer`; "" for the whole file. */
  path: string;
  message: string;
  hint?: string;
}

export interface DeckPreview {
  name: string;
  source: string;
  course: string | null;
  language: string | null;
  flashcardCount: number;
  mcqCount: number;
  flashcards: DeckFlashcard[];
  mcqs: DeckMcq[];
}

export interface CheckReport {
  findings: Finding[];
  /** Findings beyond MAX_FINDINGS, counted but not listed. */
  omitted: number;
  errors: number;
  warnings: number;
  /** What an import would add; only when the file has no errors. */
  preview: DeckPreview | null;
}

/** `/mcqs/3/answer` → `mcqs[3].answer`. */
export function readablePath(pointer: string): string {
  if (pointer === "") return "";
  return pointer
    .slice(1)
    .split("/")
    .map((token) => token.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce(
      (path, token) =>
        /^\d+$/.test(token) ? `${path}[${token}]` : path === "" ? token : `${path}.${token}`,
      "",
    );
}

/** The value's start, or its nearest ancestor's when it has none (a missing field). */
function locate(pointer: string, positions: ReadonlyMap<string, Position>): Position {
  let current = pointer;
  for (;;) {
    const found = positions.get(current);
    if (found) return found;
    if (current === "") return { line: 1, column: 1 };
    current = current.slice(0, current.lastIndexOf("/"));
  }
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

type Raw = Omit<Finding, "line" | "column" | "path"> & { pointer: string; atKey?: boolean };

const isObject = (value: JsonValue | undefined): value is { [key: string]: JsonValue } =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Checks no schema can express: answers that exist, blank text, duplicates. */
function semanticFindings(root: JsonValue): Raw[] {
  const out: Raw[] = [];
  if (!isObject(root)) return out;

  // Text that is only spaces passes minLength but is still empty.
  const walk = (value: JsonValue, pointer: string) => {
    if (typeof value === "string") {
      if (value.length > 0 && value.trim() === "") {
        out.push({ severity: "error", pointer, message: "contains only spaces" });
      }
    } else if (Array.isArray(value)) value.forEach((item, i) => walk(item, `${pointer}/${i}`));
    else if (isObject(value)) {
      for (const key of Object.keys(value))
        walk(value[key]!, `${pointer}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`);
    }
  };
  walk(root, "");

  const flashcards = Array.isArray(root.flashcards) ? root.flashcards : [];
  const mcqs = Array.isArray(root.mcqs) ? root.mcqs : [];
  if (flashcards.length === 0 && mcqs.length === 0) {
    out.push({
      severity: "error",
      pointer: "",
      message: "has no flashcards and no mcqs, so there is nothing to import",
      hint: 'Add a "flashcards" list, an "mcqs" list, or both.',
    });
  }

  const firstSeen = (items: JsonValue[], field: string, kind: string) => {
    const seen = new Map<string, number>();
    items.forEach((item, i) => {
      if (!isObject(item) || typeof item[field] !== "string") return;
      const key = (item[field] as string).trim().toLowerCase();
      if (key === "") return;
      const first = seen.get(key);
      if (first === undefined) seen.set(key, i);
      else {
        out.push({
          severity: "warning",
          pointer: `/${kind}/${i}/${field}`,
          message: `has the same ${field} as ${kind}[${first}]; both would be imported`,
        });
      }
    });
  };
  firstSeen(flashcards, "front", "flashcards");
  firstSeen(mcqs, "stem", "mcqs");

  mcqs.forEach((mcq, i) => {
    if (!isObject(mcq) || !Array.isArray(mcq.options)) return;
    const options = mcq.options;
    if (typeof mcq.answer === "string" && /^[A-H]$/.test(mcq.answer) && options.length >= 2) {
      const index = mcq.answer.charCodeAt(0) - 65;
      if (index >= options.length) {
        const last = String.fromCharCode(64 + Math.min(options.length, 8));
        out.push({
          severity: "error",
          pointer: `/mcqs/${i}/answer`,
          message: `names option "${mcq.answer}", but the question has only ${options.length} options (A–${last})`,
        });
      }
    }
    const seen = new Map<string, number>();
    options.forEach((option, j) => {
      if (typeof option !== "string") return;
      const key = option.trim().toLowerCase();
      const first = seen.get(key);
      if (key !== "" && first !== undefined) {
        out.push({
          severity: "warning",
          pointer: `/mcqs/${i}/options/${j}`,
          message: `is the same as option ${String.fromCharCode(65 + first)}`,
        });
      } else seen.set(key, j);
    });
  });
  return out;
}

function preview(value: JsonValue): DeckPreview | null {
  const file = value as unknown as DeckFile;
  const flashcards = file.flashcards ?? [];
  const mcqs = file.mcqs ?? [];
  return {
    name: file.deck.name,
    source: file.deck.source,
    course: file.deck.course ?? null,
    language: file.deck.language ?? null,
    flashcardCount: flashcards.length,
    mcqCount: mcqs.length,
    flashcards: flashcards.slice(0, PREVIEW_ITEMS),
    mcqs: mcqs.slice(0, PREVIEW_ITEMS),
  };
}

function finish(findings: Finding[], value: JsonValue | null): CheckReport {
  findings.sort(
    (a, b) => a.line - b.line || a.column - b.column || (a.severity === "error" ? -1 : 1),
  );
  const errors = findings.filter((f) => f.severity === "error").length;
  return {
    findings: findings.slice(0, MAX_FINDINGS),
    omitted: Math.max(0, findings.length - MAX_FINDINGS),
    errors,
    warnings: findings.length - errors,
    preview: errors === 0 && value !== null ? preview(value) : null,
  };
}

export function checkDeckText(text: string, schema: JsonSchema = DECK_SCHEMA): CheckReport {
  assertSupported(schema);
  const bytes = byteLength(text);
  if (bytes > MAX_FILE_BYTES) {
    return finish(
      [
        {
          severity: "error",
          line: 1,
          column: 1,
          path: "",
          message: `The file is ${(bytes / 1_000_000).toFixed(1)} MB; the limit is ${MAX_FILE_BYTES / 1_000_000} MB. Split it into smaller decks.`,
        },
      ],
      null,
    );
  }

  const parsed = parseJsonWithPositions(text);
  if (!parsed.ok) {
    return finish(
      [{ severity: "error", ...parsed.position, path: "", message: parsed.message }],
      null,
    );
  }

  const raw: Raw[] = [
    ...validate(parsed.value, schema).map((issue: SchemaIssue): Raw => ({
      severity: "error",
      pointer: issue.pointer,
      atKey: issue.keyword === "additionalProperties",
      message: issue.message,
      ...(issue.hint ? { hint: issue.hint } : {}),
    })),
    ...semanticFindings(parsed.value),
    ...parsed.duplicateKeys.map((duplicate): Raw => ({
      severity: "warning",
      pointer: duplicate.pointer,
      atKey: true,
      message: "appears twice in the same object; only the last value is used",
    })),
  ];

  const findings = raw.map(({ pointer, atKey, ...rest }): Finding => {
    const position =
      (atKey ? parsed.keyPositions.get(pointer) : undefined) ?? locate(pointer, parsed.positions);
    return { ...rest, ...position, path: readablePath(pointer) };
  });
  return finish(findings, parsed.value);
}

/** The line of `text` a finding points at, cut to ~`width` characters around the column. */
export function excerpt(
  text: string,
  line: number,
  column: number,
  width = 80,
): { text: string; caret: number } {
  const lineText = text.split(/\r?\n/)[line - 1] ?? "";
  if (lineText.length <= width) return { text: lineText, caret: column - 1 };
  const start = Math.max(0, Math.min(column - 1 - Math.floor(width / 2), lineText.length - width));
  const prefix = start > 0 ? "…" : "";
  const cut = lineText.slice(start, start + width);
  const suffix = start + width < lineText.length ? "…" : "";
  return { text: `${prefix}${cut}${suffix}`, caret: column - 1 - start + prefix.length };
}
