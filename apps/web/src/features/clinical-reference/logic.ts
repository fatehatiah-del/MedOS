import type { GlossaryTerm } from "./glossary";
import type { LabValue } from "./lab-values";

/*
 * The clinical reference drawer's rules, apart from the screen: matching a
 * query against lab values and glossary terms, keeping the user's own terms,
 * and the keyboard shortcut.
 */

/** Lower case, without accents, with German umlauts and ß spelt out, single spaced. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (digit) => String("⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(digit)))
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (digit) => String("₀₁₂₃₄₅₆₇₈₉".indexOf(digit)))
    .replace(/[^a-z0-9%]+/g, " ")
    .trim();
}

/** The same word also matches with an umlaut written as a plain vowel ("Ubelkeit"). */
const loose = (text: string) =>
  normalise(text).replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u");

/**
 * Whether every word of the query starts a word of the text (in either
 * spelling of umlauts). An empty query matches everything.
 */
export function matchesQuery(query: string, ...fields: readonly string[]): boolean {
  const words = normalise(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const strict = fields.map(normalise).join(" ").split(" ");
  const relaxed = fields.map(loose).join(" ").split(" ");
  return words.every((word) => {
    const plain = loose(word);
    return (
      strict.some((token) => token.startsWith(word)) ||
      relaxed.some((token) => token.startsWith(plain))
    );
  });
}

/** Score for ordering: an exact word beats a prefix, a match early in the name beats a late one. */
function rank(query: string, primary: string): number {
  const words = normalise(query).split(" ").filter(Boolean);
  const tokens = normalise(primary).split(" ");
  let score = 0;
  for (const word of words) {
    const at = tokens.findIndex((token) => token.startsWith(word));
    if (at === -1) score += 10;
    else score += (tokens[at] === word ? 0 : 1) + at * 0.1;
  }
  return score;
}

export function searchLabs(values: readonly LabValue[], query: string): LabValue[] {
  const found = values.filter((value) =>
    matchesQuery(query, value.analyte, value.qualifier ?? "", value.group, ...value.aliases),
  );
  if (!normalise(query)) return found;
  return found
    .map((value, index) => ({
      value,
      index,
      score: rank(query, `${value.analyte} ${value.aliases.join(" ")}`),
    }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(({ value }) => value);
}

export function searchGlossary(terms: readonly GlossaryTerm[], query: string): GlossaryTerm[] {
  const found = terms.filter((term) => matchesQuery(query, term.de, term.en));
  if (!normalise(query)) return found;
  return found
    .map((term, index) => ({
      term,
      index,
      score: Math.min(rank(query, term.de), rank(query, term.en)),
    }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(({ term }) => term);
}

/* -------------------------------------------------------------- own terms */

export const OWN_TERMS_KEY = "medos:clinical-reference:own-terms";
export const MAX_TERM_LENGTH = 120;
export const MAX_OWN_TERMS = 500;

export type TermDraft = { de: string; en: string };

const clean = (text: string) => text.trim().replace(/\s+/g, " ");

/** A term ready to keep, or the reason it cannot be. */
export function validateTerm(
  draft: TermDraft,
  existing: readonly GlossaryTerm[],
): { ok: true; term: { de: string; en: string } } | { ok: false; error: string } {
  const de = clean(draft.de);
  const en = clean(draft.en);
  if (!de || !en) return { ok: false, error: "Enter both the German and the English term." };
  if (de.length > MAX_TERM_LENGTH || en.length > MAX_TERM_LENGTH) {
    return { ok: false, error: `Keep each term to ${MAX_TERM_LENGTH} characters.` };
  }
  const same = existing.some(
    (term) => normalise(term.de) === normalise(de) && normalise(term.en) === normalise(en),
  );
  if (same) return { ok: false, error: "That pair is already in the glossary." };
  return { ok: true, term: { de, en } };
}

/** The user's own terms from storage; anything malformed is dropped, never trusted. */
export function parseOwnTerms(raw: string | null): GlossaryTerm[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const terms: GlossaryTerm[] = [];
  for (const item of data.slice(0, MAX_OWN_TERMS)) {
    if (typeof item !== "object" || item === null) continue;
    const { id, de, en } = item as Record<string, unknown>;
    if (typeof id !== "string" || !id.startsWith("own-")) continue;
    if (typeof de !== "string" || typeof en !== "string") continue;
    const term = { de: clean(de), en: clean(en) };
    if (
      !term.de ||
      !term.en ||
      term.de.length > MAX_TERM_LENGTH ||
      term.en.length > MAX_TERM_LENGTH
    )
      continue;
    terms.push({ id, ...term, source: null });
  }
  return terms;
}

export function serialiseOwnTerms(terms: readonly GlossaryTerm[]): string {
  return JSON.stringify(
    terms.filter((term) => term.source === null).map(({ id, de, en }) => ({ id, de, en })),
  );
}

/* --------------------------------------------------------------- shortcut */

export const REFERENCE_SHORTCUT = "Alt+L";

export interface ReferenceKey {
  key: string;
  /** The physical key, e.g. "KeyL"; Option+L on a Mac reports another `key`. */
  code?: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  /** True when typed into a text field, select or editable area. */
  inField?: boolean;
}

/**
 * What a key press does to the drawer. Alt+L (Option+L) opens and closes it,
 * but never while typing in a field, where the same keys type a character on
 * some layouts (Option+L is "@" on a German Mac keyboard). Ctrl+Alt (AltGr)
 * is left alone for the same reason. Escape closes an open drawer. The study
 * session's shortcuts never use Alt, so none of these clash with them.
 */
export function referenceCommand(input: ReferenceKey, open: boolean): "toggle" | "close" | null {
  if (open && input.key === "Escape") return "close";
  if (!input.altKey || input.ctrlKey || input.metaKey || input.shiftKey) return null;
  if (input.inField) return null;
  const isL = input.code === "KeyL" || input.key.toLowerCase() === "l";
  return isL ? "toggle" : null;
}

/** Whether an event target is somewhere the user types. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const element = target as HTMLElement;
  if (element.isContentEditable) return true;
  return element.closest("input, textarea, select, [contenteditable='true']") !== null;
}
