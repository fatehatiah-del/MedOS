import type { Sex } from "./atrial-fibrillation";
import { type Band, type CalculatorResult, bi, formatNumber, points, requireRange } from "./types";

/*
 * Severity of chronic liver disease.
 *
 * Child-Pugh: the MSD Manual's Child-Turcotte-Pugh table. Bilirubin < 2, 2–3,
 * > 3 mg/dL; albumin > 3.5, 2.8–3.5, < 2.8 g/dL; INR < 1.7, 1.7–2.3, > 2.3;
 * class A 5–6, B 7–9, C 10–15.
 *
 * MELD, MELD-Na and MELD 3.0: the formulas, bounds and rounding exactly as
 * written in Kim et al., Gastroenterology 2021 (Methods and Results):
 *   MELD     = 9.57·ln(Cr) + 3.78·ln(Bili) + 11.20·ln(INR) + 6.43, values < 1.0 set to 1.0,
 *              Cr set to 4.0 if ≥ 4 or ≥ 2 dialyses in the prior week; rounded.
 *   MELD-Na  = MELD + 1.32·(137 − Na) − 0.033·MELD·(137 − Na), Na bound to 125–137;
 *              applied only when MELD > 11; rounded.
 *   MELD 3.0 = 1.33·(female) + 4.56·ln(Bili) + 0.82·(137 − Na) − 0.24·(137 − Na)·ln(Bili)
 *              + 9.09·ln(INR) + 11.14·ln(Cr) + 1.85·(3.5 − Alb) − 1.83·(3.5 − Alb)·ln(Cr) + 6;
 *              Cr capped at 3.0, Alb bound to 1.5–3.5; rounded.
 * Dialysis sets creatinine to 3.0 for MELD 3.0 (University of Washington calculator).
 */

export type Ascites = "none" | "mild" | "moderate";
export type Encephalopathy = "none" | "grade1to2" | "grade3to4";

export interface ChildPughInput {
  bilirubinMgDl: number;
  albuminGDl: number;
  inr: number;
  ascites: Ascites;
  encephalopathy: Encephalopathy;
}

const LABEL_BILIRUBIN = bi("Bilirubin", "Bilirubin");
const LABEL_ALBUMIN = bi("Albumin", "Albumin");
const LABEL_INR = bi("INR", "INR");
const LABEL_CREATININE = bi("Creatinine", "Kreatinin");
const LABEL_SODIUM = bi("Sodium", "Natrium");

function bilirubinPoints(value: number): number {
  if (value < 2) return 1;
  return value <= 3 ? 2 : 3;
}

function albuminPoints(value: number): number {
  if (value > 3.5) return 1;
  return value >= 2.8 ? 2 : 3;
}

function inrPoints(value: number): number {
  if (value < 1.7) return 1;
  return value <= 2.3 ? 2 : 3;
}

const ASCITES_POINTS: Record<Ascites, number> = { none: 1, mild: 2, moderate: 3 };
const ENCEPHALOPATHY_POINTS: Record<Encephalopathy, number> = {
  none: 1,
  grade1to2: 2,
  grade3to4: 3,
};

export function childPugh(input: ChildPughInput): CalculatorResult {
  const bilirubin = requireRange(input.bilirubinMgDl, 0, 100, LABEL_BILIRUBIN);
  const albumin = requireRange(input.albuminGDl, 0, 10, LABEL_ALBUMIN);
  const inr = requireRange(input.inr, 0.5, 20, LABEL_INR);
  const parts: [string, number][] = [
    [`Bilirubin ${formatNumber(bilirubin)} mg/dL`, bilirubinPoints(bilirubin)],
    [`Albumin ${formatNumber(albumin)} g/dL`, albuminPoints(albumin)],
    [`INR ${formatNumber(inr)}`, inrPoints(inr)],
    [`Ascites: ${input.ascites}`, ASCITES_POINTS[input.ascites]],
    [`Encephalopathy: ${input.encephalopathy}`, ENCEPHALOPATHY_POINTS[input.encephalopathy]],
  ];
  const total = parts.reduce((sum, [, value]) => sum + value, 0);
  let band: Band;
  if (total >= 10) {
    band = {
      severity: "high",
      label: bi("Child-Pugh class C", "Child-Pugh-Stadium C"),
      detail: bi("10–15 points: high risk.", "10–15 Punkte: hohes Risiko."),
    };
  } else if (total >= 7) {
    band = {
      severity: "moderate",
      label: bi("Child-Pugh class B", "Child-Pugh-Stadium B"),
      detail: bi("7–9 points: moderate risk.", "7–9 Punkte: mittleres Risiko."),
    };
  } else {
    band = {
      severity: "low",
      label: bi("Child-Pugh class A", "Child-Pugh-Stadium A"),
      detail: bi("5–6 points: low risk.", "5–6 Punkte: niedriges Risiko."),
    };
  }
  return {
    value: total,
    display: points(total),
    band,
    redFlags:
      total >= 10
        ? [
            bi(
              "Decompensated liver disease (class C).",
              "Dekompensierte Lebererkrankung (Stadium C).",
            ),
          ]
        : [],
    steps: [...parts.map(([name, value]) => `${name}: ${value}`), `Total = ${total}`],
    notes: [],
  };
}

export interface MeldInput {
  bilirubinMgDl: number;
  inr: number;
  creatinineMgDl: number;
  sodiumMmolL: number;
  albuminGDl: number;
  sex: Sex;
  /** ≥ 2 dialyses (or 24 h CVVHD) in the prior week. */
  dialysis: boolean;
}

export interface MeldScores {
  meld: number;
  /** MELD-Na, or null when MELD ≤ 11 and the sodium adjustment does not apply. */
  meldNa: number | null;
  meld3: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const atLeastOne = (value: number) => Math.max(1, value);

export function meldScores(input: MeldInput): MeldScores & { steps: string[] } {
  const bilirubin = atLeastOne(requireRange(input.bilirubinMgDl, 0.1, 100, LABEL_BILIRUBIN));
  const inr = atLeastOne(requireRange(input.inr, 0.5, 20, LABEL_INR));
  const creatinine = requireRange(input.creatinineMgDl, 0.1, 30, LABEL_CREATININE);
  const sodium = requireRange(input.sodiumMmolL, 90, 180, LABEL_SODIUM);
  const albumin = requireRange(input.albuminGDl, 0.5, 10, LABEL_ALBUMIN);

  // Original MELD: creatinine floor 1.0, ceiling 4.0 (or 4.0 on dialysis).
  const crMeld = input.dialysis ? 4 : clamp(creatinine, 1, 4);
  const meldRaw =
    9.57 * Math.log(crMeld) + 3.78 * Math.log(bilirubin) + 11.2 * Math.log(inr) + 6.43;
  const meld = Math.round(meldRaw);

  const na = clamp(sodium, 125, 137);
  const meldNa =
    meld > 11 ? Math.round(meld + 1.32 * (137 - na) - 0.033 * meld * (137 - na)) : null;

  // MELD 3.0: creatinine floor 1.0, ceiling 3.0 (or 3.0 on dialysis); albumin 1.5–3.5.
  const cr3 = input.dialysis ? 3 : clamp(creatinine, 1, 3);
  const alb = clamp(albumin, 1.5, 3.5);
  const lnBili = Math.log(bilirubin);
  const lnCr = Math.log(cr3);
  const meld3Raw =
    (input.sex === "female" ? 1.33 : 0) +
    4.56 * lnBili +
    0.82 * (137 - na) -
    0.24 * (137 - na) * lnBili +
    9.09 * Math.log(inr) +
    11.14 * lnCr +
    1.85 * (3.5 - alb) -
    1.83 * (3.5 - alb) * lnCr +
    6;
  const meld3 = Math.round(meld3Raw);

  const f = (value: number) => formatNumber(value, 2);
  const steps = [
    `Bounded inputs: bilirubin ${f(bilirubin)}, INR ${f(inr)}, Cr ${f(crMeld)} (MELD) / ${f(cr3)} (MELD 3.0), Na ${f(na)}, albumin ${f(alb)}`,
    `MELD = 9.57·ln(${f(crMeld)}) + 3.78·ln(${f(bilirubin)}) + 11.20·ln(${f(inr)}) + 6.43 = ${f(meldRaw)} → ${meld}`,
    meldNa === null
      ? `MELD-Na not applied (MELD ${meld} ≤ 11)`
      : `MELD-Na = ${meld} + 1.32·(137 − ${f(na)}) − 0.033·${meld}·(137 − ${f(na)}) → ${meldNa}`,
    `MELD 3.0 = ${f(meld3Raw)} → ${meld3}`,
  ];
  return { meld, meldNa, meld3, steps };
}

export function meld(input: MeldInput): CalculatorResult {
  const scores = meldScores(input);
  const naShown = scores.meldNa === null ? "n/a" : String(scores.meldNa);
  return {
    value: scores.meld3,
    display: bi(`MELD 3.0: ${scores.meld3}`, `MELD 3.0: ${scores.meld3}`),
    band: {
      severity: "info",
      label: bi(
        `MELD ${scores.meld} · MELD-Na ${naShown} · MELD 3.0 ${scores.meld3}`,
        `MELD ${scores.meld} · MELD-Na ${naShown === "n/a" ? "entfällt" : naShown} · MELD 3.0 ${scores.meld3}`,
      ),
      detail: bi(
        "Higher scores predict higher 90-day mortality on the transplant waiting list.",
        "Höhere Werte sagen eine höhere 90-Tage-Mortalität auf der Transplantationswarteliste voraus.",
      ),
    },
    redFlags: [],
    steps: scores.steps,
    notes: [
      bi(
        "OPTN considers a maximum score of 40 when assessing transplant candidacy.",
        "Die OPTN berücksichtigt bei der Transplantationsbewertung höchstens 40 Punkte.",
      ),
    ],
  };
}
