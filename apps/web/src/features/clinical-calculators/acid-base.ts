import { type Band, type CalculatorResult, bi, formatNumber, requireRange } from "./types";

/*
 * Acid-base and electrolyte corrections.
 *
 * Anion gap = Na − (Cl + HCO3), normal 10–12 mEq/L (MSD Manual, Acid-Base Disorders).
 * Winter's formula: predicted PaCO2 = 1.5 × HCO3 + 8 ± 2; a higher measured
 * PaCO2 means a coexisting respiratory acidosis, a lower one a respiratory
 * alkalosis (same MSD page).
 * Corrected sodium: Na + 0.016 × (glucose − 100) (Katz 1973) and
 * Na + 0.024 × (glucose − 100) (Hillier 1999), glucose in mg/dL; hyponatremia
 * is Na < 136 mEq/L (MSD Manual, Hyponatremia).
 * Corrected calcium: Ca + 0.8 × (4.0 − albumin), mg/dL and g/dL (MSD Manual,
 * Hypocalcemia: 0.8 mg/dL per 1 g/dL of albumin; Payne 1973 used 4.0 g/dL as
 * the reference). Hypocalcemia < 8.8, hypercalcemia > 10.4 mg/dL (MSD Manual).
 */

const mEq = (value: number) =>
  bi(`${formatNumber(value)} mEq/L`, `${formatNumber(value).replace(".", ",")} mmol/l`);

export interface AnionGapInput {
  sodium: number;
  chloride: number;
  bicarbonate: number;
}

export const ANION_GAP_NORMAL = { low: 10, high: 12 } as const;

export function anionGap(input: AnionGapInput): CalculatorResult {
  const sodium = requireRange(input.sodium, 90, 200, bi("Sodium", "Natrium"));
  const chloride = requireRange(input.chloride, 50, 160, bi("Chloride", "Chlorid"));
  const bicarbonate = requireRange(input.bicarbonate, 1, 60, bi("Bicarbonate", "Bikarbonat"));
  const gap = sodium - (chloride + bicarbonate);
  let band: Band;
  if (gap > ANION_GAP_NORMAL.high) {
    band = {
      severity: "moderate",
      label: bi("Increased anion gap", "Erhöhte Anionenlücke"),
      detail: bi(
        "Above the 10–12 mEq/L normal range: consider a high-anion-gap metabolic acidosis.",
        "Über dem Normbereich von 10–12 mmol/l: an eine metabolische Azidose mit erhöhter Anionenlücke denken.",
      ),
    };
  } else if (gap < ANION_GAP_NORMAL.low) {
    band = {
      severity: "moderate",
      label: bi("Low anion gap", "Erniedrigte Anionenlücke"),
      detail: bi("Below the 10–12 mEq/L normal range.", "Unter dem Normbereich von 10–12 mmol/l."),
    };
  } else {
    band = {
      severity: "normal",
      label: bi("Normal anion gap", "Normale Anionenlücke"),
      detail: bi("Within 10–12 mEq/L.", "Im Bereich von 10–12 mmol/l."),
    };
  }
  return {
    value: gap,
    display: mEq(gap),
    band,
    redFlags: [],
    steps: [`AG = ${sodium} − (${chloride} + ${bicarbonate}) = ${formatNumber(gap)} mEq/L`],
    notes: [
      bi(
        "Low albumin lowers the expected anion gap; MedOS does not adjust for it.",
        "Ein niedriges Albumin senkt die erwartete Anionenlücke; MedOS korrigiert dies nicht.",
      ),
    ],
  };
}

export interface WintersInput {
  bicarbonate: number;
  /** Measured arterial PaCO2 in mm Hg. */
  paco2: number;
}

export function wintersFormula(input: WintersInput): CalculatorResult {
  const bicarbonate = requireRange(input.bicarbonate, 1, 60, bi("Bicarbonate", "Bikarbonat"));
  const measured = requireRange(input.paco2, 5, 150, bi("PaCO2", "PaCO2"));
  const expected = 1.5 * bicarbonate + 8;
  const low = expected - 2;
  const high = expected + 2;
  const range = `${formatNumber(low)}–${formatNumber(high)} mm Hg`;
  let band: Band;
  const redFlags = [];
  if (measured > high) {
    band = {
      severity: "high",
      label: bi("Coexisting respiratory acidosis", "Zusätzliche respiratorische Azidose"),
      detail: bi(
        `Measured PaCO2 ${measured} mm Hg is above the expected ${range}.`,
        `Gemessener PaCO2 ${measured} mm Hg liegt über dem erwarteten Bereich ${range}.`,
      ),
    };
    redFlags.push(
      bi(
        "Mixed acid-base disorder: respiratory acidosis.",
        "Gemischte Säure-Basen-Störung: respiratorische Azidose.",
      ),
    );
  } else if (measured < low) {
    band = {
      severity: "high",
      label: bi("Coexisting respiratory alkalosis", "Zusätzliche respiratorische Alkalose"),
      detail: bi(
        `Measured PaCO2 ${measured} mm Hg is below the expected ${range}.`,
        `Gemessener PaCO2 ${measured} mm Hg liegt unter dem erwarteten Bereich ${range}.`,
      ),
    };
    redFlags.push(
      bi(
        "Mixed acid-base disorder: respiratory alkalosis.",
        "Gemischte Säure-Basen-Störung: respiratorische Alkalose.",
      ),
    );
  } else {
    band = {
      severity: "normal",
      label: bi("Appropriate respiratory compensation", "Angemessene respiratorische Kompensation"),
      detail: bi(
        `Measured PaCO2 is within ${range}.`,
        `Gemessener PaCO2 liegt im Bereich ${range}.`,
      ),
    };
  }
  return {
    value: expected,
    display: bi(`Expected PaCO2 ${range}`, `Erwarteter PaCO2 ${range}`),
    band,
    redFlags,
    steps: [`Expected PaCO2 = 1.5 × ${bicarbonate} + 8 ± 2 = ${formatNumber(expected)} ± 2 mm Hg`],
    notes: [
      bi(
        "Use in metabolic acidosis only. The source calls these compensation rules imprecise but convenient.",
        "Nur bei metabolischer Azidose anwenden. Die Quelle nennt diese Kompensationsregeln ungenau, aber praktisch.",
      ),
    ],
  };
}

export interface CorrectedSodiumInput {
  sodium: number;
  glucoseMgDl: number;
}

export const HYPONATREMIA_BELOW = 136;

export function correctedSodium(input: CorrectedSodiumInput): CalculatorResult {
  const sodium = requireRange(input.sodium, 90, 200, bi("Sodium", "Natrium"));
  const glucose = requireRange(input.glucoseMgDl, 10, 3000, bi("Glucose", "Glukose"));
  // The correction applies to glucose above normal (100 mg/dL), so none below it.
  const excess = Math.max(0, glucose - 100);
  const katz = sodium + 0.016 * excess;
  const hillier = sodium + 0.024 * excess;
  const notes = [
    bi(
      `Hillier factor (2.4 per 100 mg/dL): ${formatNumber(hillier)} mEq/L.`,
      `Hillier-Faktor (2,4 pro 100 mg/dl): ${formatNumber(hillier).replace(".", ",")} mmol/l.`,
    ),
  ];
  if (glucose > 400) {
    notes.push(
      bi(
        "Above 400 mg/dL, Hillier et al. found a factor of 4.0 per 100 mg/dL fitted better than 1.6.",
        "Über 400 mg/dl passte bei Hillier et al. ein Faktor von 4,0 pro 100 mg/dl besser als 1,6.",
      ),
    );
  }
  const hypo = katz < HYPONATREMIA_BELOW;
  if (sodium < HYPONATREMIA_BELOW && !hypo) {
    notes.push(
      bi(
        "The low measured sodium is accounted for by the glucose correction.",
        "Das niedrige gemessene Natrium wird durch die Glukosekorrektur erklärt.",
      ),
    );
  }
  return {
    value: katz,
    display: mEq(katz),
    band: hypo
      ? {
          severity: "moderate",
          label: bi("Hyponatremia after correction", "Hyponatriämie nach Korrektur"),
          detail: bi("Corrected sodium < 136 mEq/L.", "Korrigiertes Natrium < 136 mmol/l."),
        }
      : {
          severity: "normal",
          label: bi("No hyponatremia after correction", "Keine Hyponatriämie nach Korrektur"),
          detail: bi("Corrected sodium ≥ 136 mEq/L.", "Korrigiertes Natrium ≥ 136 mmol/l."),
        },
    redFlags: [],
    steps: [
      `Katz: ${sodium} + 0.016 × (${glucose} − 100) = ${formatNumber(katz)} mEq/L`,
      `Hillier: ${sodium} + 0.024 × (${glucose} − 100) = ${formatNumber(hillier)} mEq/L`,
    ],
    notes,
  };
}

export interface CorrectedCalciumInput {
  calciumMgDl: number;
  albuminGDl: number;
}

export const CALCIUM_RANGE = { hypoBelow: 8.8, hyperAbove: 10.4 } as const;

export function correctedCalcium(input: CorrectedCalciumInput): CalculatorResult {
  const calcium = requireRange(input.calciumMgDl, 1, 25, bi("Calcium", "Calcium"));
  const albumin = requireRange(input.albuminGDl, 0.5, 10, bi("Albumin", "Albumin"));
  const corrected = calcium + 0.8 * (4 - albumin);
  let band: Band;
  if (corrected < CALCIUM_RANGE.hypoBelow) {
    band = {
      severity: "moderate",
      label: bi("Hypocalcemia", "Hypokalzämie"),
      detail: bi("Corrected calcium < 8.8 mg/dL.", "Korrigiertes Calcium < 8,8 mg/dl."),
    };
  } else if (corrected > CALCIUM_RANGE.hyperAbove) {
    band = {
      severity: "moderate",
      label: bi("Hypercalcemia", "Hyperkalzämie"),
      detail: bi("Corrected calcium > 10.4 mg/dL.", "Korrigiertes Calcium > 10,4 mg/dl."),
    };
  } else {
    band = {
      severity: "normal",
      label: bi("Corrected calcium 8.8–10.4 mg/dL", "Korrigiertes Calcium 8,8–10,4 mg/dl"),
      detail: bi(
        "Neither hypo- nor hypercalcemia by the MSD Manual's definitions.",
        "Weder Hypo- noch Hyperkalzämie nach den Definitionen des MSD Manuals.",
      ),
    };
  }
  return {
    value: corrected,
    display: bi(
      `${formatNumber(corrected)} mg/dL`,
      `${formatNumber(corrected).replace(".", ",")} mg/dl`,
    ),
    band,
    redFlags: [],
    steps: [
      `Corrected Ca = ${calcium} + 0.8 × (4.0 − ${albumin}) = ${formatNumber(corrected)} mg/dL`,
    ],
    notes: [
      bi(
        "Payne's original 1973 formula used a factor of 1.0 (Ca − albumin + 4.0).",
        "Die Originalformel von Payne (1973) verwendete den Faktor 1,0 (Ca − Albumin + 4,0).",
      ),
    ],
  };
}
