import { anionGap, correctedCalcium, correctedSodium, wintersFormula } from "./acid-base";
import {
  type AgeBand,
  type Sex,
  cha2ds2Vasc,
  HAS_BLED_CRITERIA,
  hasBled,
} from "./atrial-fibrillation";
import { checklistDefaults, checklistFields, checklistValues } from "./checklist";
import { CURB_65_CRITERIA, curb65, QSOFA_CRITERIA, qsofa } from "./infection";
import { type Ascites, type Encephalopathy, childPugh, meld } from "./liver";
import { GCS_EYE, GCS_MOTOR, GCS_VERBAL, gcs } from "./neurology";
import { WELLS_DVT_CRITERIA, WELLS_PE_CRITERIA, wellsDvt, wellsPe } from "./thrombosis";
import {
  type Bilingual,
  type CalculatorCategory,
  type CalculatorDefinition,
  type FieldValues,
  type NumberField,
  bi,
  readBoolean,
  readNumber,
  readSelect,
} from "./types";

/*
 * Every calculator the workbench offers, adapted from its typed function to
 * the generic form: fields, defaults, formula text and sources. The order here
 * is the order on screen.
 */

export const CATEGORY_LABELS: Record<CalculatorCategory, Bilingual> = {
  thrombosis: bi("Thrombosis", "Thrombose"),
  "atrial-fibrillation": bi("Atrial fibrillation", "Vorhofflimmern"),
  infection: bi("Infection", "Infektion"),
  liver: bi("Liver", "Leber"),
  "acid-base": bi("Acid-base & electrolytes", "Säure-Basen & Elektrolyte"),
  neurology: bi("Neurology", "Neurologie"),
};

function numberField(
  id: string,
  label: Bilingual,
  unit: string,
  min: number,
  max: number,
  step = 0.1,
): NumberField {
  return { kind: "number", id, label, unit, min, max, step };
}

const SEX_OPTIONS = [
  { value: "male", label: bi("Male", "Männlich") },
  { value: "female", label: bi("Female", "Weiblich") },
] as const;

const num = (values: FieldValues, field: NumberField) => readNumber(values, field.id, field.label);

const AG_SODIUM = numberField("sodium", bi("Sodium", "Natrium"), "mEq/L", 90, 200, 1);
const AG_CHLORIDE = numberField("chloride", bi("Chloride", "Chlorid"), "mEq/L", 50, 160, 1);
const BICARBONATE = numberField(
  "bicarbonate",
  bi("Bicarbonate (HCO3)", "Bikarbonat (HCO3)"),
  "mEq/L",
  1,
  60,
  1,
);
const PACO2 = numberField("paco2", bi("Measured PaCO2", "Gemessener PaCO2"), "mm Hg", 5, 150, 1);
const NA_SODIUM = numberField(
  "sodium",
  bi("Measured sodium", "Gemessenes Natrium"),
  "mEq/L",
  90,
  200,
  1,
);
const GLUCOSE = numberField("glucose", bi("Glucose", "Glukose"), "mg/dL", 10, 3000, 1);
const CALCIUM = numberField("calcium", bi("Total calcium", "Gesamtcalcium"), "mg/dL", 1, 25);
const ALBUMIN = numberField("albumin", bi("Albumin", "Albumin"), "g/dL", 0.5, 10);
const BILIRUBIN = numberField(
  "bilirubin",
  bi("Total bilirubin", "Gesamtbilirubin"),
  "mg/dL",
  0.1,
  100,
);
const INR = numberField("inr", bi("INR", "INR"), "", 0.5, 20);
const CREATININE = numberField("creatinine", bi("Creatinine", "Kreatinin"), "mg/dL", 0.1, 30);
const MELD_SODIUM = numberField("sodium", bi("Sodium", "Natrium"), "mmol/L", 90, 180, 1);

const gcsOptions = (descriptors: readonly Bilingual[]) =>
  descriptors.map((label, index) => ({ value: String(index + 1), label }));

export const CALCULATORS: readonly CalculatorDefinition[] = [
  {
    id: "wells-dvt",
    name: bi("Wells score for DVT", "Wells-Score für TVT"),
    category: "thrombosis",
    purpose: bi(
      "Pretest probability of lower-limb deep-vein thrombosis.",
      "Vortestwahrscheinlichkeit einer tiefen Beinvenenthrombose.",
    ),
    formula: [
      "1 point per criterion present",
      "−2 if an alternative diagnosis is at least as likely",
      "≤ 0 low · 1–2 moderate · ≥ 3 high",
    ],
    fields: checklistFields(WELLS_DVT_CRITERIA),
    defaults: checklistDefaults(WELLS_DVT_CRITERIA),
    sources: ["wells-dvt-msd"],
    compute: (values) => wellsDvt(checklistValues(WELLS_DVT_CRITERIA, values)),
  },
  {
    id: "wells-pe",
    name: bi("Wells score for PE", "Wells-Score für Lungenembolie"),
    category: "thrombosis",
    purpose: bi(
      "Pretest probability of pulmonary embolism.",
      "Vortestwahrscheinlichkeit einer Lungenembolie.",
    ),
    formula: [
      "Sum of the weights shown",
      "< 2 low · 2–6 moderate · > 6 high",
      "≤ 4 PE unlikely · > 4 PE likely",
    ],
    fields: checklistFields(WELLS_PE_CRITERIA),
    defaults: checklistDefaults(WELLS_PE_CRITERIA),
    sources: ["wells-pe-2000"],
    compute: (values) => wellsPe(checklistValues(WELLS_PE_CRITERIA, values)),
  },
  {
    id: "cha2ds2-vasc",
    name: bi("CHA₂DS₂-VASc", "CHA₂DS₂-VASc"),
    category: "atrial-fibrillation",
    purpose: bi(
      "Stroke risk in non-valvular atrial fibrillation.",
      "Schlaganfallrisiko bei nicht-valvulärem Vorhofflimmern.",
    ),
    formula: [
      "Age 65–74 +1, ≥ 75 +2 · female +1",
      "CHF +1 · hypertension +1 · stroke/TIA/thromboembolism +2 · vascular disease +1 · diabetes +1",
    ],
    fields: [
      {
        kind: "select",
        id: "age",
        label: bi("Age", "Alter"),
        options: [
          { value: "under65", label: bi("< 65", "< 65") },
          { value: "65to74", label: bi("65–74 (+1)", "65–74 (+1)") },
          { value: "75plus", label: bi("≥ 75 (+2)", "≥ 75 (+2)") },
        ],
      },
      { kind: "select", id: "sex", label: bi("Sex", "Geschlecht"), options: SEX_OPTIONS },
      {
        kind: "boolean",
        id: "heartFailure",
        label: bi("Congestive heart failure", "Herzinsuffizienz"),
        points: 1,
      },
      { kind: "boolean", id: "hypertension", label: bi("Hypertension", "Hypertonie"), points: 1 },
      {
        kind: "boolean",
        id: "strokeTiaThromboembolism",
        label: bi("Stroke, TIA or thromboembolism", "Schlaganfall, TIA oder Thromboembolie"),
        points: 2,
      },
      {
        kind: "boolean",
        id: "vascularDisease",
        label: bi(
          "Vascular disease (prior MI, peripheral artery disease or aortic plaque)",
          "Gefäßerkrankung (früherer Herzinfarkt, pAVK oder Aortenplaque)",
        ),
        points: 1,
      },
      { kind: "boolean", id: "diabetes", label: bi("Diabetes", "Diabetes mellitus"), points: 1 },
    ],
    defaults: {
      age: "under65",
      sex: "male",
      heartFailure: false,
      hypertension: false,
      strokeTiaThromboembolism: false,
      vascularDisease: false,
      diabetes: false,
    },
    sources: ["cha2ds2-vasc-lip-2010", "cha2ds2-vasc-mdcalc"],
    compute: (values) =>
      cha2ds2Vasc({
        age: readSelect<AgeBand>(values, "age", ["under65", "65to74", "75plus"]),
        sex: readSelect<Sex>(values, "sex", ["male", "female"]),
        heartFailure: readBoolean(values, "heartFailure"),
        hypertension: readBoolean(values, "hypertension"),
        strokeTiaThromboembolism: readBoolean(values, "strokeTiaThromboembolism"),
        vascularDisease: readBoolean(values, "vascularDisease"),
        diabetes: readBoolean(values, "diabetes"),
      }),
  },
  {
    id: "has-bled",
    name: bi("HAS-BLED", "HAS-BLED"),
    category: "atrial-fibrillation",
    purpose: bi(
      "One-year major bleeding risk on anticoagulation in atrial fibrillation.",
      "Einjahresrisiko schwerer Blutungen unter Antikoagulation bei Vorhofflimmern.",
    ),
    formula: ["1 point per criterion present (0–9)", "≥ 3 high bleeding risk (2020 ESC)"],
    fields: checklistFields(HAS_BLED_CRITERIA),
    defaults: checklistDefaults(HAS_BLED_CRITERIA),
    sources: ["has-bled-pisters-2010", "has-bled-mdcalc", "af-guidelines-chao-2020"],
    compute: (values) => hasBled(checklistValues(HAS_BLED_CRITERIA, values)),
  },
  {
    id: "curb-65",
    name: bi("CURB-65", "CURB-65"),
    category: "infection",
    purpose: bi(
      "Severity of community-acquired pneumonia at hospital assessment.",
      "Schweregrad einer ambulant erworbenen Pneumonie bei Klinikaufnahme.",
    ),
    formula: ["1 point per criterion (0–5)", "0–1 low · 2 intermediate · 3–5 high (NICE)"],
    fields: checklistFields(CURB_65_CRITERIA),
    defaults: checklistDefaults(CURB_65_CRITERIA),
    sources: ["curb-65-lim-2003", "nice-cg191"],
    compute: (values) => curb65(checklistValues(CURB_65_CRITERIA, values)),
  },
  {
    id: "qsofa",
    name: bi("qSOFA", "qSOFA"),
    category: "infection",
    purpose: bi(
      "Bedside prompt for poor outcome in adults with suspected infection.",
      "Bettseitiges Warnsignal für einen ungünstigen Verlauf bei Erwachsenen mit Infektionsverdacht.",
    ),
    formula: ["1 point per criterion (0–3)", "≥ 2 positive"],
    fields: checklistFields(QSOFA_CRITERIA),
    defaults: checklistDefaults(QSOFA_CRITERIA),
    sources: ["sepsis-3"],
    compute: (values) => qsofa(checklistValues(QSOFA_CRITERIA, values)),
  },
  {
    id: "child-pugh",
    name: bi("Child-Pugh", "Child-Pugh"),
    category: "liver",
    purpose: bi(
      "Severity class of chronic liver disease.",
      "Schweregrad einer chronischen Lebererkrankung.",
    ),
    formula: [
      "Bilirubin < 2 / 2–3 / > 3 mg/dL → 1 / 2 / 3",
      "Albumin > 3.5 / 2.8–3.5 / < 2.8 g/dL → 1 / 2 / 3",
      "INR < 1.7 / 1.7–2.3 / > 2.3 → 1 / 2 / 3",
      "Ascites and encephalopathy 1–3 each",
      "A 5–6 · B 7–9 · C 10–15",
    ],
    fields: [
      BILIRUBIN,
      ALBUMIN,
      INR,
      {
        kind: "select",
        id: "ascites",
        label: bi("Ascites", "Aszites"),
        options: [
          { value: "none", label: bi("None (1)", "Kein (1)") },
          {
            value: "mild",
            label: bi(
              "Mild, or controlled with diuretics (2)",
              "Leicht oder diuretisch kontrolliert (2)",
            ),
          },
          {
            value: "moderate",
            label: bi(
              "Moderate or worse despite diuretics (3)",
              "Mäßig oder stärker trotz Diuretika (3)",
            ),
          },
        ],
      },
      {
        kind: "select",
        id: "encephalopathy",
        label: bi("Hepatic encephalopathy", "Hepatische Enzephalopathie"),
        options: [
          { value: "none", label: bi("None (1)", "Keine (1)") },
          { value: "grade1to2", label: bi("Grade 1–2 (2)", "Grad 1–2 (2)") },
          { value: "grade3to4", label: bi("Grade 3–4 (3)", "Grad 3–4 (3)") },
        ],
      },
    ],
    defaults: { bilirubin: 1, albumin: 4, inr: 1, ascites: "none", encephalopathy: "none" },
    sources: ["child-pugh-msd"],
    compute: (values) =>
      childPugh({
        bilirubinMgDl: num(values, BILIRUBIN),
        albuminGDl: num(values, ALBUMIN),
        inr: num(values, INR),
        ascites: readSelect<Ascites>(values, "ascites", ["none", "mild", "moderate"]),
        encephalopathy: readSelect<Encephalopathy>(values, "encephalopathy", [
          "none",
          "grade1to2",
          "grade3to4",
        ]),
      }),
  },
  {
    id: "meld",
    name: bi("MELD, MELD-Na and MELD 3.0", "MELD, MELD-Na und MELD 3.0"),
    category: "liver",
    purpose: bi(
      "Short-term mortality in end-stage liver disease, as used for liver allocation.",
      "Kurzfristige Mortalität bei terminaler Lebererkrankung, wie bei der Organvergabe genutzt.",
    ),
    formula: [
      "MELD = 9.57·ln(Cr) + 3.78·ln(Bili) + 11.20·ln(INR) + 6.43",
      "MELD-Na = MELD + 1.32·(137 − Na) − 0.033·MELD·(137 − Na), if MELD > 11",
      "MELD 3.0 = 1.33·(female) + 4.56·ln(Bili) + 0.82·(137 − Na) − 0.24·(137 − Na)·ln(Bili) + 9.09·ln(INR) + 11.14·ln(Cr) + 1.85·(3.5 − Alb) − 1.83·(3.5 − Alb)·ln(Cr) + 6",
      "Values < 1.0 set to 1.0 · Cr cap 4.0 (MELD) / 3.0 (MELD 3.0) · Na 125–137 · Alb 1.5–3.5 · rounded",
    ],
    fields: [
      BILIRUBIN,
      INR,
      CREATININE,
      MELD_SODIUM,
      ALBUMIN,
      { kind: "select", id: "sex", label: bi("Sex", "Geschlecht"), options: SEX_OPTIONS },
      {
        kind: "boolean",
        id: "dialysis",
        label: bi(
          "Dialysis ≥ 2 times (or 24 h CVVHD) in the past week",
          "Dialyse ≥ 2-mal (oder 24 h CVVHD) in der letzten Woche",
        ),
      },
    ],
    defaults: {
      bilirubin: 1,
      inr: 1,
      creatinine: 1,
      sodium: 137,
      albumin: 3.5,
      sex: "male",
      dialysis: false,
    },
    sources: ["meld-3-kim-2021", "meld-dialysis-uw"],
    compute: (values) =>
      meld({
        bilirubinMgDl: num(values, BILIRUBIN),
        inr: num(values, INR),
        creatinineMgDl: num(values, CREATININE),
        sodiumMmolL: num(values, MELD_SODIUM),
        albuminGDl: num(values, ALBUMIN),
        sex: readSelect<Sex>(values, "sex", ["male", "female"]),
        dialysis: readBoolean(values, "dialysis"),
      }),
  },
  {
    id: "anion-gap",
    name: bi("Anion gap", "Anionenlücke"),
    category: "acid-base",
    purpose: bi("Classifies metabolic acidosis.", "Einordnung einer metabolischen Azidose."),
    formula: ["AG = Na − (Cl + HCO3)", "Normal 10–12 mEq/L"],
    fields: [AG_SODIUM, AG_CHLORIDE, BICARBONATE],
    defaults: { sodium: 140, chloride: 104, bicarbonate: 24 },
    sources: ["acid-base-msd"],
    compute: (values) =>
      anionGap({
        sodium: num(values, AG_SODIUM),
        chloride: num(values, AG_CHLORIDE),
        bicarbonate: num(values, BICARBONATE),
      }),
  },
  {
    id: "winters",
    name: bi("Winter's formula", "Winters-Formel"),
    category: "acid-base",
    purpose: bi(
      "Expected respiratory compensation in metabolic acidosis.",
      "Erwartete respiratorische Kompensation bei metabolischer Azidose.",
    ),
    formula: ["Expected PaCO2 = 1.5 × HCO3 + 8 ± 2"],
    fields: [BICARBONATE, PACO2],
    defaults: { bicarbonate: 12, paco2: 26 },
    sources: ["acid-base-msd"],
    compute: (values) =>
      wintersFormula({ bicarbonate: num(values, BICARBONATE), paco2: num(values, PACO2) }),
  },
  {
    id: "corrected-sodium",
    name: bi("Corrected sodium (hyperglycemia)", "Korrigiertes Natrium (Hyperglykämie)"),
    category: "acid-base",
    purpose: bi(
      "Sodium corrected for the dilution caused by high glucose.",
      "Natrium, korrigiert um die Verdünnung durch eine hohe Glukose.",
    ),
    formula: [
      "Katz: Na + 0.016 × (glucose − 100)",
      "Hillier: Na + 0.024 × (glucose − 100)",
      "Glucose in mg/dL",
    ],
    fields: [NA_SODIUM, GLUCOSE],
    defaults: { sodium: 140, glucose: 100 },
    sources: [
      "sodium-katz-1973",
      "sodium-hillier-1999",
      "sodium-correction-mdcalc",
      "hyponatremia-msd",
    ],
    compute: (values) =>
      correctedSodium({ sodium: num(values, NA_SODIUM), glucoseMgDl: num(values, GLUCOSE) }),
  },
  {
    id: "corrected-calcium",
    name: bi("Corrected calcium (albumin)", "Korrigiertes Calcium (Albumin)"),
    category: "acid-base",
    purpose: bi(
      "Total calcium adjusted for a low or high albumin.",
      "Gesamtcalcium, angepasst an ein niedriges oder hohes Albumin.",
    ),
    formula: ["Corrected Ca = Ca + 0.8 × (4.0 − albumin)", "mg/dL and g/dL"],
    fields: [CALCIUM, ALBUMIN],
    defaults: { calcium: 9.5, albumin: 4 },
    sources: ["hypocalcemia-msd", "calcium-payne-1973", "hypercalcemia-msd"],
    compute: (values) =>
      correctedCalcium({ calciumMgDl: num(values, CALCIUM), albuminGDl: num(values, ALBUMIN) }),
  },
  {
    id: "gcs",
    name: bi("Glasgow Coma Scale", "Glasgow-Koma-Skala"),
    category: "neurology",
    purpose: bi("Level of consciousness.", "Bewusstseinslage."),
    formula: [
      "GCS = E (1–4) + V (1–5) + M (1–6) = 3–15",
      "13–15 mild · 9–12 moderate · 3–8 severe",
    ],
    fields: [
      {
        kind: "select",
        id: "eye",
        label: bi("Eye response", "Augenöffnung"),
        options: gcsOptions(GCS_EYE),
      },
      {
        kind: "select",
        id: "verbal",
        label: bi("Verbal response", "Verbale Reaktion"),
        options: gcsOptions(GCS_VERBAL),
      },
      {
        kind: "select",
        id: "motor",
        label: bi("Motor response", "Motorische Reaktion"),
        options: gcsOptions(GCS_MOTOR),
      },
    ],
    defaults: { eye: "4", verbal: "5", motor: "6" },
    sources: ["gcs-statpearls"],
    compute: (values) =>
      gcs({
        eye: Number(readSelect(values, "eye", ["1", "2", "3", "4"])),
        verbal: Number(readSelect(values, "verbal", ["1", "2", "3", "4", "5"])),
        motor: Number(readSelect(values, "motor", ["1", "2", "3", "4", "5", "6"])),
      }),
  },
];

export function calculatorById(id: string): CalculatorDefinition | undefined {
  return CALCULATORS.find((calculator) => calculator.id === id);
}
