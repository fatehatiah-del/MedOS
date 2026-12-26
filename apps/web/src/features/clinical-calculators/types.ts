import type { CalculatorSourceId } from "./sources";

/*
 * The shape every calculator shares. Calculators are pure functions from a
 * typed input to a `CalculatorResult`; the registry adapts them to the
 * generic form the workbench renders.
 */

export type Language = "en" | "de";

/** A text in both interface languages. */
export interface Bilingual {
  en: string;
  de: string;
}

export const bi = (en: string, de: string): Bilingual => ({ en, de });

/**
 * How the band should be shown: tone, not a clinical verdict. "info" is for
 * values the sources give no risk bands for.
 */
export type Severity = "info" | "normal" | "low" | "moderate" | "high" | "critical";

export interface Band {
  severity: Severity;
  label: Bilingual;
  detail: Bilingual;
}

export interface CalculatorResult {
  /** The score or computed value, unrounded where the source does not round. */
  value: number;
  /** The value as shown, with its unit, e.g. "4 points" or "14 mEq/L". */
  display: Bilingual;
  band: Band;
  /** Findings that need attention now. Empty when there are none. */
  redFlags: readonly Bilingual[];
  /** The arithmetic with the patient's numbers substituted, line by line. */
  steps: readonly string[];
  /** Caveats from the source that apply to this result. */
  notes: readonly Bilingual[];
}

/** Thrown for input a calculator cannot score, with a message for the user. */
export class CalculatorInputError extends Error {
  readonly bilingual: Bilingual;

  constructor(message: Bilingual) {
    super(message.en);
    this.name = "CalculatorInputError";
    this.bilingual = message;
  }
}

export type FieldValue = boolean | number | string;
export type FieldValues = Readonly<Record<string, FieldValue | undefined>>;

interface FieldBase {
  id: string;
  label: Bilingual;
  hint?: Bilingual;
}

export interface BooleanField extends FieldBase {
  kind: "boolean";
  /** Points added when checked, shown next to the label. */
  points?: number;
}

export interface NumberField extends FieldBase {
  kind: "number";
  unit: string;
  min: number;
  max: number;
  step: number;
}

export interface SelectField extends FieldBase {
  kind: "select";
  options: readonly { value: string; label: Bilingual }[];
}

export type CalculatorField = BooleanField | NumberField | SelectField;

export type CalculatorCategory =
  "thrombosis" | "atrial-fibrillation" | "infection" | "liver" | "acid-base" | "neurology";

export interface CalculatorDefinition {
  id: string;
  name: Bilingual;
  category: CalculatorCategory;
  /** What the calculator is for, in one sentence. */
  purpose: Bilingual;
  /** The formula as written in the source. */
  formula: readonly string[];
  fields: readonly CalculatorField[];
  /** Values the form starts with: a valid, unremarkable input. */
  defaults: FieldValues;
  sources: readonly CalculatorSourceId[];
  compute: (values: FieldValues) => CalculatorResult;
}

export function text(value: Bilingual, language: Language): string {
  return value[language];
}

/** Formats a number for display without trailing zeros, e.g. 4.5 → "4.5", 4 → "4". */
export function formatNumber(value: number, digits = 1): string {
  const factor = 10 ** digits;
  return String(Math.round(value * factor) / factor);
}

export function points(value: number): Bilingual {
  const shown = formatNumber(value);
  return bi(
    `${shown} ${value === 1 ? "point" : "points"}`,
    `${shown} ${value === 1 ? "Punkt" : "Punkte"}`,
  );
}

/** Reads a field the registry knows is a boolean. Missing means unchecked. */
export function readBoolean(values: FieldValues, id: string): boolean {
  return values[id] === true;
}

/** Reads a numeric field, rejecting empty or non-finite values. */
export function readNumber(values: FieldValues, id: string, label: Bilingual): number {
  const value = values[id];
  const number = typeof value === "string" ? Number(value) : value;
  if (typeof number !== "number" || value === "" || !Number.isFinite(number)) {
    throw new CalculatorInputError(
      bi(`Enter a number for ${label.en}.`, `Bitte eine Zahl für ${label.de} eingeben.`),
    );
  }
  return number;
}

export function readSelect<T extends string>(
  values: FieldValues,
  id: string,
  allowed: readonly T[],
): T {
  const value = values[id];
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  throw new CalculatorInputError(
    bi(`Choose an option for ${id}.`, `Bitte eine Option für ${id} wählen.`),
  );
}

/** Rejects a value outside a plausible range before it reaches a formula. */
export function requireRange(value: number, min: number, max: number, label: Bilingual): number {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new CalculatorInputError(
      bi(
        `${label.en} must be between ${min} and ${max}.`,
        `${label.de} muss zwischen ${min} und ${max} liegen.`,
      ),
    );
  }
  return value;
}
