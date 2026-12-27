import type { CatalogueItem } from "@medos/database";
import {
  CLINICAL_SYSTEMS,
  type ClinicalSystem,
  type Difficulty,
  type ItemLanguage,
  type Mastery,
  type StudyItem,
  type StudyItemKind,
} from "@medos/study-engine";

import { hrefFor } from "@/features/search/logic";

/*
 * Clinical search in the browser: the catalogue arrives once from the
 * server (the user's own items only), and every keystroke and facet change
 * is answered by the pure search in @medos/study-engine, without a request.
 */

export interface ClinicalSearchItem extends StudyItem {
  /** "Pharma · Week 2 · L3 Receptors": where it comes from. */
  context: string;
}

/** The catalogue as the browser needs it: each item with its address and source. */
export function toSearchItems(entries: readonly CatalogueItem[]): ClinicalSearchItem[] {
  return entries.map(({ course, lecture, target, ...item }) => ({
    ...item,
    href: hrefFor({
      kind: item.kind,
      id: item.id,
      title: item.title,
      snippet: null,
      course,
      lecture,
      target,
    }),
    context: [
      course.shortName,
      lecture ? `Week ${lecture.weekNumber}` : null,
      lecture ? `L${lecture.number} ${lecture.title}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
  }));
}

export const KIND_LABELS: Record<StudyItemKind, string> = {
  "study-guide": "Study Guide",
  mcq: "MCQ",
  "question-bank": "Question Bank",
  flashcard: "Flashcard",
};

export const SYSTEM_LABELS = Object.fromEntries([
  ...CLINICAL_SYSTEMS.map((system) => [system.id, system.label]),
  ["unclassified", "No organ system"],
]) as Record<ClinicalSystem | "unclassified", string>;

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export const MASTERY_LABELS: Record<Mastery, string> = {
  new: "Not started",
  learning: "Learning",
  shaky: "Shaky",
  mastered: "Mastered",
};

export const LANGUAGE_LABELS: Record<ItemLanguage, string> = { en: "English", de: "Deutsch" };

/** A short excerpt: around the first query word when it is in the text, else the start. */
export function excerpt(text: string, terms: readonly string[], length = 180): string {
  const lower = text.toLowerCase();
  const at = terms.map((term) => lower.indexOf(term)).filter((index) => index >= 0);
  const first = at.length > 0 ? Math.min(...at) : 0;
  const start = Math.max(0, first - 40);
  const end = Math.min(text.length, start + length);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}
