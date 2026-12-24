import type { Inline } from "@medos/parsers/model";

/**
 * A question's stem as one line of plain text, for lists. Written here (types
 * only) so the exam's client bundle does not pull in the parsers' schemas.
 */
export function plainStem(inlines: readonly Inline[]): string {
  return inlines
    .map((inline) => (inline.type === "break" ? " " : inline.text))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}
