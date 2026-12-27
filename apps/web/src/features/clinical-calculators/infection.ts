import { type Criterion, sumChecklist } from "./checklist";
import { type Band, type CalculatorResult, bi, points } from "./types";

/*
 * CURB-65 (Lim et al., Thorax 2003): one point each; 30-day mortality per
 * score from the derivation cohort. Risk groups and care setting from NICE
 * CG191 (Box 2): 0–1 low, 2 intermediate, 3–5 high.
 *
 * qSOFA (Sepsis-3, Singer et al., JAMA 2016): respiratory rate ≥ 22/min,
 * altered mentation, systolic BP ≤ 100 mm Hg; ≥ 2 identifies adults with
 * suspected infection more likely to have poor outcomes.
 */

export type Curb65Criterion = "confusion" | "urea" | "respiratoryRate" | "bloodPressure" | "age65";

export const CURB_65_CRITERIA: readonly Criterion<Curb65Criterion>[] = [
  {
    id: "confusion",
    label: bi(
      "Confusion (AMT ≤ 8, or new disorientation in person, place or time)",
      "Verwirrtheit (AMT ≤ 8 oder neue Desorientierung zu Person, Ort oder Zeit)",
    ),
    points: 1,
  },
  {
    id: "urea",
    label: bi("Urea > 7 mmol/L (BUN > 19 mg/dL)", "Harnstoff > 7 mmol/l (BUN > 19 mg/dl)"),
    points: 1,
  },
  {
    id: "respiratoryRate",
    label: bi("Respiratory rate ≥ 30/min", "Atemfrequenz ≥ 30/min"),
    points: 1,
  },
  {
    id: "bloodPressure",
    label: bi(
      "Systolic BP < 90 mm Hg or diastolic BP ≤ 60 mm Hg",
      "Systolischer RR < 90 mm Hg oder diastolischer RR ≤ 60 mm Hg",
    ),
    points: 1,
  },
  { id: "age65", label: bi("Age ≥ 65", "Alter ≥ 65 Jahre"), points: 1 },
];

/** 30-day mortality by score in the derivation cohort (Lim 2003, abstract). */
export const CURB_65_MORTALITY: Readonly<Record<number, string>> = {
  0: "0.7%",
  1: "3.2%",
  2: "3%",
  3: "17%",
  4: "41.5%",
  5: "57%",
};

export function curb65(present: Partial<Record<Curb65Criterion, boolean>>): CalculatorResult {
  const { total, steps } = sumChecklist(CURB_65_CRITERIA, present);
  const mortality = CURB_65_MORTALITY[total] ?? "";
  const mortalityDe = mortality.replace(".", ",");
  let band: Band;
  if (total >= 3) {
    band = {
      severity: "high",
      label: bi("High risk (> 15% mortality)", "Hohes Risiko (> 15 % Mortalität)"),
      detail: bi(
        "Consider hospital-based care and intensive care assessment.",
        "Stationäre Behandlung und intensivmedizinische Beurteilung erwägen.",
      ),
    };
  } else if (total === 2) {
    band = {
      severity: "moderate",
      label: bi("Intermediate risk (3–15% mortality)", "Mittleres Risiko (3–15 % Mortalität)"),
      detail: bi("Consider hospital-based care.", "Stationäre Behandlung erwägen."),
    };
  } else {
    band = {
      severity: "low",
      label: bi("Low risk (< 3% mortality)", "Niedriges Risiko (< 3 % Mortalität)"),
      detail: bi("Consider home-based care.", "Ambulante Behandlung erwägen."),
    };
  }
  return {
    value: total,
    display: points(total),
    band,
    redFlags:
      total >= 3
        ? [
            bi(
              "Severe pneumonia: consider intensive care assessment.",
              "Schwere Pneumonie: intensivmedizinische Beurteilung erwägen.",
            ),
          ]
        : [],
    steps,
    notes: [
      bi(
        `30-day mortality at this score in the derivation cohort: ${mortality}.`,
        `30-Tage-Mortalität bei diesem Score in der Ableitungskohorte: ${mortalityDe}.`,
      ),
    ],
  };
}

export type QsofaCriterion = "respiratoryRate" | "alteredMentation" | "systolicBp";

export const QSOFA_CRITERIA: readonly Criterion<QsofaCriterion>[] = [
  {
    id: "respiratoryRate",
    label: bi("Respiratory rate ≥ 22/min", "Atemfrequenz ≥ 22/min"),
    points: 1,
  },
  {
    id: "alteredMentation",
    label: bi("Altered mentation", "Veränderter Bewusstseinszustand"),
    points: 1,
  },
  {
    id: "systolicBp",
    label: bi("Systolic BP ≤ 100 mm Hg", "Systolischer RR ≤ 100 mm Hg"),
    points: 1,
  },
];

export function qsofa(present: Partial<Record<QsofaCriterion, boolean>>): CalculatorResult {
  const { total, steps } = sumChecklist(QSOFA_CRITERIA, present);
  const positive = total >= 2;
  return {
    value: total,
    display: points(total),
    band: positive
      ? {
          severity: "high",
          label: bi("qSOFA positive", "qSOFA positiv"),
          detail: bi(
            "≥ 2 criteria: with suspected infection, more likely to have poor outcomes typical of sepsis.",
            "≥ 2 Kriterien: bei Infektionsverdacht höheres Risiko für einen sepsistypisch ungünstigen Verlauf.",
          ),
        }
      : {
          severity: "low",
          label: bi("qSOFA negative", "qSOFA negativ"),
          detail: bi("Fewer than 2 criteria.", "Weniger als 2 Kriterien."),
        },
    redFlags: positive
      ? [
          bi(
            "qSOFA ≥ 2: assess for sepsis and organ dysfunction.",
            "qSOFA ≥ 2: auf Sepsis und Organdysfunktion untersuchen.",
          ),
        ]
      : [],
    steps,
    notes: [
      bi(
        "qSOFA is a bedside prompt for adults with suspected infection outside the ICU; sepsis itself is defined by a SOFA increase of ≥ 2.",
        "qSOFA ist ein bettseitiges Warnsignal bei Erwachsenen mit Infektionsverdacht außerhalb der Intensivstation; Sepsis selbst ist über einen SOFA-Anstieg ≥ 2 definiert.",
      ),
    ],
  };
}
