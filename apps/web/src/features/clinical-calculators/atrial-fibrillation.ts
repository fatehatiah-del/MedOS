import { type Criterion, sumChecklist } from "./checklist";
import { type Band, type CalculatorResult, bi, points } from "./types";

/*
 * Stroke and bleeding risk in atrial fibrillation.
 *
 * CHA2DS2-VASc (Lip et al., Chest 2010): points and the sex-specific
 * anticoagulation thresholds as given by MDCalc (calculator 801). Not for
 * valvular AF.
 *
 * HAS-BLED (Pisters et al., Chest 2010): one point per criterion, with the
 * definitions MDCalc gives (calculator 807). A score ≥ 3 marks high bleeding
 * risk under the 2020 ESC guideline, which also says bleeding risk alone
 * should not decide whether to anticoagulate (Chao et al., Eur Heart J Suppl 2020).
 */

export type Sex = "male" | "female";
export type AgeBand = "under65" | "65to74" | "75plus";

export interface Cha2ds2VascInput {
  age: AgeBand;
  sex: Sex;
  heartFailure: boolean;
  hypertension: boolean;
  strokeTiaThromboembolism: boolean;
  vascularDisease: boolean;
  diabetes: boolean;
}

const AGE_POINTS: Record<AgeBand, number> = { under65: 0, "65to74": 1, "75plus": 2 };

export function cha2ds2Vasc(input: Cha2ds2VascInput): CalculatorResult {
  const parts: [string, number][] = [
    [
      `Age ${input.age === "under65" ? "< 65" : input.age === "65to74" ? "65–74" : "≥ 75"}`,
      AGE_POINTS[input.age],
    ],
    [`Sex ${input.sex}`, input.sex === "female" ? 1 : 0],
    ["Congestive heart failure", input.heartFailure ? 1 : 0],
    ["Hypertension", input.hypertension ? 1 : 0],
    ["Stroke / TIA / thromboembolism", input.strokeTiaThromboembolism ? 2 : 0],
    ["Vascular disease", input.vascularDisease ? 1 : 0],
    ["Diabetes", input.diabetes ? 1 : 0],
  ];
  const total = parts.reduce((sum, [, value]) => sum + value, 0);
  const steps = [
    ...parts.filter(([, value]) => value > 0).map(([name, value]) => `${name}: +${value}`),
    `Total = ${total}`,
  ];

  // Thresholds differ by sex because female sex itself scores one point.
  const offset = input.sex === "female" ? 1 : 0;
  const level = total - offset;
  let band: Band;
  if (level >= 2) {
    band = {
      severity: "high",
      label: bi("Anticoagulation recommended", "Antikoagulation empfohlen"),
      detail: bi(
        "Score ≥ 2 in men or ≥ 3 in women: anticoagulation should be started (non-valvular AF).",
        "Score ≥ 2 bei Männern bzw. ≥ 3 bei Frauen: Antikoagulation sollte begonnen werden (nicht-valvuläres VHF).",
      ),
    };
  } else if (level === 1) {
    band = {
      severity: "moderate",
      label: bi("Consider anticoagulation", "Antikoagulation erwägen"),
      detail: bi(
        "Score 1 in men or 2 in women: anticoagulation can be considered, weighing patient preference and individual risk.",
        "Score 1 bei Männern bzw. 2 bei Frauen: Antikoagulation kann unter Abwägung von Patientenwunsch und individuellem Risiko erwogen werden.",
      ),
    };
  } else {
    band = {
      severity: "low",
      label: bi("Anticoagulation not recommended", "Keine Antikoagulation empfohlen"),
      detail: bi(
        "Score 0 in men or 1 in women (non-valvular AF).",
        "Score 0 bei Männern bzw. 1 bei Frauen (nicht-valvuläres VHF).",
      ),
    };
  }
  return {
    value: total,
    display: points(total),
    band,
    redFlags: [],
    steps,
    notes: [
      bi(
        "Not validated for valvular atrial fibrillation.",
        "Nicht für valvuläres Vorhofflimmern anwendbar.",
      ),
    ],
  };
}

export type HasBledCriterion =
  | "hypertension"
  | "renalDisease"
  | "liverDisease"
  | "strokeHistory"
  | "bleeding"
  | "labileInr"
  | "elderly"
  | "drugs"
  | "alcohol";

export const HAS_BLED_CRITERIA: readonly Criterion<HasBledCriterion>[] = [
  {
    id: "hypertension",
    label: bi(
      "Uncontrolled hypertension (systolic > 160 mm Hg)",
      "Unkontrollierte Hypertonie (systolisch > 160 mm Hg)",
    ),
    points: 1,
  },
  {
    id: "renalDisease",
    label: bi(
      "Renal disease (dialysis, transplant, Cr > 2.26 mg/dL or > 200 µmol/L)",
      "Nierenerkrankung (Dialyse, Transplantation, Kreatinin > 2,26 mg/dl bzw. > 200 µmol/l)",
    ),
    points: 1,
  },
  {
    id: "liverDisease",
    label: bi(
      "Liver disease (cirrhosis, or bilirubin > 2× normal with AST/ALT/AP > 3× normal)",
      "Lebererkrankung (Zirrhose oder Bilirubin > 2× Norm mit AST/ALT/AP > 3× Norm)",
    ),
    points: 1,
  },
  {
    id: "strokeHistory",
    label: bi("Stroke history", "Schlaganfall in der Vorgeschichte"),
    points: 1,
  },
  {
    id: "bleeding",
    label: bi(
      "Prior major bleeding or predisposition to bleeding",
      "Frühere schwere Blutung oder Blutungsneigung",
    ),
    points: 1,
  },
  {
    id: "labileInr",
    label: bi(
      "Labile INR (unstable or high INRs, time in therapeutic range < 60%)",
      "Labile INR (instabile oder hohe Werte, Zeit im therapeutischen Bereich < 60 %)",
    ),
    points: 1,
  },
  { id: "elderly", label: bi("Age > 65", "Alter > 65 Jahre"), points: 1 },
  {
    id: "drugs",
    label: bi(
      "Medication predisposing to bleeding (aspirin, clopidogrel, NSAIDs)",
      "Blutungsfördernde Medikamente (ASS, Clopidogrel, NSAR)",
    ),
    points: 1,
  },
  {
    id: "alcohol",
    label: bi("Alcohol use (≥ 8 drinks/week)", "Alkoholkonsum (≥ 8 Getränke/Woche)"),
    points: 1,
  },
];

export function hasBled(present: Partial<Record<HasBledCriterion, boolean>>): CalculatorResult {
  const { total, steps } = sumChecklist(HAS_BLED_CRITERIA, present);
  const high = total >= 3;
  return {
    value: total,
    display: points(total),
    band: high
      ? {
          severity: "high",
          label: bi("High bleeding risk", "Hohes Blutungsrisiko"),
          detail: bi(
            "HAS-BLED ≥ 3 (2020 ESC): address modifiable risk factors and review more often.",
            "HAS-BLED ≥ 3 (ESC 2020): modifizierbare Risikofaktoren angehen und engmaschiger kontrollieren.",
          ),
        }
      : {
          severity: "low",
          label: bi("Not in the high-risk group", "Nicht in der Hochrisikogruppe"),
          detail: bi(
            "HAS-BLED < 3. Modifiable risk factors still deserve attention.",
            "HAS-BLED < 3. Modifizierbare Risikofaktoren trotzdem beachten.",
          ),
        },
    redFlags: high
      ? [bi("High bleeding risk (HAS-BLED ≥ 3).", "Hohes Blutungsrisiko (HAS-BLED ≥ 3).")]
      : [],
    steps,
    notes: [
      bi(
        "Bleeding risk on its own should not decide whether to anticoagulate (2020 ESC).",
        "Das Blutungsrisiko allein sollte nicht über eine Antikoagulation entscheiden (ESC 2020).",
      ),
    ],
  };
}
