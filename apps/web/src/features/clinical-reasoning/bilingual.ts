/*
 * Shared pieces for the clinical reasoning tools: English/German text and the
 * [VERIFY] marker. Every figure in the teaching text (a threshold, a time
 * window, a dose) carries [VERIFY] so the student checks it against the
 * guideline their hospital or university follows.
 */

export type Language = "en" | "de";

export interface Bilingual {
  en: string;
  de: string;
}

export function bi(en: string, de: string): Bilingual {
  return { en, de };
}

export const VERIFY_MARKER = "[VERIFY]";

export type TextPart = { kind: "text"; text: string } | { kind: "verify" };

/** Splits text on the [VERIFY] marker so the UI can render it as a badge. */
export function splitVerify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  const pieces = text.split(VERIFY_MARKER);
  pieces.forEach((piece, index) => {
    if (piece.length > 0) parts.push({ kind: "text", text: piece });
    if (index < pieces.length - 1) parts.push({ kind: "verify" });
  });
  return parts;
}

/**
 * True when the text contains a figure (a digit) that is not marked with
 * [VERIFY]. Test names such as "12-lead ECG" or "24-hour urine" are not thresholds.
 */
const TEST_NAMES = /12-lead|12-Kanal|24-hour urine|24-Stunden-Sammelurin/g;

export function hasUnmarkedFigure(text: string): boolean {
  if (text.includes(VERIFY_MARKER)) return false;
  return /\d/.test(text.replaceAll(TEST_NAMES, ""));
}

export const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "de", label: "Deutsch" },
] as const satisfies readonly { value: Language; label: string }[];
