import { type Criterion, sumChecklist } from "./checklist";
import { type Band, type CalculatorResult, bi, points } from "./types";

/*
 * Wells criteria for deep-vein thrombosis and pulmonary embolism.
 *
 * DVT: the MSD Manual's version (adapted from Wells et al., JAMA 2006), one
 * point per criterion, minus two when another diagnosis is at least as likely.
 * Bands: ≤ 0 low, 1–2 moderate, ≥ 3 high probability.
 *
 * PE: Wells et al., Thromb Haemost 2000;83:416-20 (abstract), weights as
 * published; < 2 low, 2–6 moderate, > 6 high; ≤ 4 "PE unlikely", > 4 "PE likely".
 */

export type WellsDvtCriterion =
  | "calfTenderness"
  | "entireLegSwollen"
  | "calfSwelling"
  | "pittingEdema"
  | "collateralVeins"
  | "activeCancer"
  | "immobilization"
  | "recentSurgery"
  | "previousDvt"
  | "alternativeDiagnosis";

export const WELLS_DVT_CRITERIA: readonly Criterion<WellsDvtCriterion>[] = [
  {
    id: "calfTenderness",
    label: bi(
      "Tenderness along the distribution of the veins in calf or thigh",
      "Druckschmerz entlang der Venen an Wade oder Oberschenkel",
    ),
    points: 1,
  },
  {
    id: "entireLegSwollen",
    label: bi("Swelling of the entire leg", "Schwellung des gesamten Beins"),
    points: 1,
  },
  {
    id: "calfSwelling",
    label: bi(
      "Calf swelling > 3 cm compared with the other calf (10 cm below the tibial tuberosity)",
      "Wadenschwellung > 3 cm im Seitenvergleich (10 cm unterhalb der Tuberositas tibiae)",
    ),
    points: 1,
  },
  {
    id: "pittingEdema",
    label: bi(
      "Pitting oedema greater in the affected leg",
      "Eindrückbares Ödem, betont am betroffenen Bein",
    ),
    points: 1,
  },
  {
    id: "collateralVeins",
    label: bi("Dilated collateral superficial veins", "Erweiterte oberflächliche Kollateralvenen"),
    points: 1,
  },
  {
    id: "activeCancer",
    label: bi(
      "Active cancer (treatment ongoing or within the previous 6 months)",
      "Aktive Krebserkrankung (laufende Therapie oder in den letzten 6 Monaten)",
    ),
    points: 1,
  },
  {
    id: "immobilization",
    label: bi(
      "Immobilisation of the lower extremity (paralysis, paresis, cast, recent long-distance travel)",
      "Immobilisation der unteren Extremität (Lähmung, Parese, Gips, kürzliche Langstreckenreise)",
    ),
    points: 1,
  },
  {
    id: "recentSurgery",
    label: bi(
      "Surgery leading to immobility for > 3 days within the past 4 weeks",
      "Operation mit Immobilität > 3 Tage in den letzten 4 Wochen",
    ),
    points: 1,
  },
  { id: "previousDvt", label: bi("Previous DVT", "Frühere tiefe Venenthrombose"), points: 1 },
  {
    id: "alternativeDiagnosis",
    label: bi(
      "Alternative diagnosis at least as likely as DVT",
      "Alternative Diagnose mindestens ebenso wahrscheinlich wie TVT",
    ),
    points: -2,
  },
];

export function wellsDvt(present: Partial<Record<WellsDvtCriterion, boolean>>): CalculatorResult {
  const { total, steps } = sumChecklist(WELLS_DVT_CRITERIA, present);
  let band: Band;
  if (total >= 3) {
    band = {
      severity: "high",
      label: bi("High probability of DVT", "Hohe klinische Wahrscheinlichkeit einer TVT"),
      detail: bi("Score ≥ 3.", "Score ≥ 3."),
    };
  } else if (total >= 1) {
    band = {
      severity: "moderate",
      label: bi("Moderate probability of DVT", "Mittlere klinische Wahrscheinlichkeit einer TVT"),
      detail: bi("Score 1–2.", "Score 1–2."),
    };
  } else {
    band = {
      severity: "low",
      label: bi("Low probability of DVT", "Niedrige klinische Wahrscheinlichkeit einer TVT"),
      detail: bi("Score ≤ 0.", "Score ≤ 0."),
    };
  }
  return {
    value: total,
    display: points(total),
    band,
    redFlags:
      total >= 3
        ? [bi("High pretest probability of DVT.", "Hohe Vortestwahrscheinlichkeit für eine TVT.")]
        : [],
    steps,
    notes: [],
  };
}

export type WellsPeCriterion =
  | "dvtSigns"
  | "noAlternativeDiagnosis"
  | "heartRateOver100"
  | "immobilizationOrSurgery"
  | "previousVte"
  | "hemoptysis"
  | "malignancy";

export const WELLS_PE_CRITERIA: readonly Criterion<WellsPeCriterion>[] = [
  {
    id: "dvtSigns",
    label: bi("Clinical symptoms of DVT", "Klinische Zeichen einer TVT"),
    points: 3,
  },
  {
    id: "noAlternativeDiagnosis",
    label: bi("No alternative diagnosis", "Keine alternative Diagnose"),
    points: 3,
  },
  {
    id: "heartRateOver100",
    label: bi("Heart rate > 100/min", "Herzfrequenz > 100/min"),
    points: 1.5,
  },
  {
    id: "immobilizationOrSurgery",
    label: bi(
      "Immobilisation or surgery in the previous four weeks",
      "Immobilisation oder Operation in den letzten vier Wochen",
    ),
    points: 1.5,
  },
  {
    id: "previousVte",
    label: bi("Previous DVT or PE", "Frühere TVT oder Lungenembolie"),
    points: 1.5,
  },
  { id: "hemoptysis", label: bi("Haemoptysis", "Hämoptyse"), points: 1 },
  { id: "malignancy", label: bi("Malignancy", "Malignom"), points: 1 },
];

export function wellsPe(present: Partial<Record<WellsPeCriterion, boolean>>): CalculatorResult {
  const { total, steps } = sumChecklist(WELLS_PE_CRITERIA, present);
  const likely = total > 4;
  const dichotomy = likely
    ? bi("Two-level: PE likely (> 4).", "Zweistufig: LE wahrscheinlich (> 4).")
    : bi("Two-level: PE unlikely (≤ 4).", "Zweistufig: LE unwahrscheinlich (≤ 4).");
  let band: Band;
  if (total > 6) {
    band = {
      severity: "high",
      label: bi("High probability of PE", "Hohe klinische Wahrscheinlichkeit einer Lungenembolie"),
      detail: bi(`Score > 6. ${dichotomy.en}`, `Score > 6. ${dichotomy.de}`),
    };
  } else if (total >= 2) {
    band = {
      severity: "moderate",
      label: bi(
        "Moderate probability of PE",
        "Mittlere klinische Wahrscheinlichkeit einer Lungenembolie",
      ),
      detail: bi(`Score 2–6. ${dichotomy.en}`, `Score 2–6. ${dichotomy.de}`),
    };
  } else {
    band = {
      severity: "low",
      label: bi(
        "Low probability of PE",
        "Niedrige klinische Wahrscheinlichkeit einer Lungenembolie",
      ),
      detail: bi(`Score < 2. ${dichotomy.en}`, `Score < 2. ${dichotomy.de}`),
    };
  }
  const redFlags = [];
  if (total > 6) {
    redFlags.push(
      bi(
        "High clinical probability of PE.",
        "Hohe klinische Wahrscheinlichkeit einer Lungenembolie.",
      ),
    );
  }
  return {
    value: total,
    display: points(total),
    band,
    redFlags,
    steps,
    notes: likely
      ? []
      : [
          bi(
            "In the derivation study, a score ≤ 4 with a negative SimpliRED D-dimer had a PE rate of 2.2% (derivation) and 1.7% (validation).",
            "In der Ableitungsstudie lag die LE-Rate bei Score ≤ 4 und negativem SimpliRED-D-Dimer bei 2,2 % (Ableitung) bzw. 1,7 % (Validierung).",
          ),
        ],
  };
}
