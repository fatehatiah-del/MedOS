import { type BooleanField, type Bilingual, type FieldValues, formatNumber } from "./types";

/*
 * Most bedside scores are a checklist: each criterion present adds its
 * points. A criterion is defined once and used for the form, the sum and the
 * arithmetic shown under the result.
 */

export interface Criterion<Id extends string = string> {
  id: Id;
  label: Bilingual;
  points: number;
  hint?: Bilingual;
}

export interface ChecklistSum {
  total: number;
  /** "Criterion +points" for each criterion present. */
  steps: string[];
}

export function sumChecklist<Id extends string>(
  criteria: readonly Criterion<Id>[],
  present: Partial<Record<Id, boolean>>,
): ChecklistSum {
  let total = 0;
  const steps: string[] = [];
  for (const criterion of criteria) {
    if (!present[criterion.id]) continue;
    total += criterion.points;
    const sign = criterion.points < 0 ? "−" : "+";
    steps.push(`${criterion.label.en}: ${sign}${formatNumber(Math.abs(criterion.points))}`);
  }
  // Avoid floating-point noise such as 4.499999 from half-point weights.
  total = Math.round(total * 10) / 10;
  steps.push(`Total = ${formatNumber(total)}`);
  return { total, steps };
}

export function checklistFields<Id extends string>(
  criteria: readonly Criterion<Id>[],
): BooleanField[] {
  return criteria.map((criterion) => ({
    kind: "boolean",
    id: criterion.id,
    label: criterion.label,
    points: criterion.points,
    ...(criterion.hint ? { hint: criterion.hint } : {}),
  }));
}

export function checklistValues<Id extends string>(
  criteria: readonly Criterion<Id>[],
  values: FieldValues,
): Partial<Record<Id, boolean>> {
  const present: Partial<Record<Id, boolean>> = {};
  for (const criterion of criteria) present[criterion.id] = values[criterion.id] === true;
  return present;
}

export function checklistDefaults(criteria: readonly Criterion[]): Record<string, boolean> {
  return Object.fromEntries(criteria.map((criterion) => [criterion.id, false]));
}
