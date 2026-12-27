import type { ReferenceSource } from "./sources";

/*
 * High-yield normal lab values, copied from the NBME laboratory values sheet
 * (see sources.ts) with both of its unit columns. Nothing here is rounded,
 * converted or filled in: a value is exactly as the sheet prints it, and an
 * analyte the sheet does not list is not here. The sheet's values are exam
 * reference ranges; a hospital laboratory reports its own ranges, which can
 * differ and always take precedence on the ward.
 *
 * `aliases` are search words only (common abbreviations), never data.
 */

export interface LabValue {
  id: string;
  group: LabGroup;
  analyte: string;
  /** Who the range applies to, as the sheet names it (e.g. "Male", "0800 h"). */
  qualifier: string | null;
  conventional: string;
  si: string;
  aliases: readonly string[];
  source: ReferenceSource["id"];
}

export const LAB_GROUPS = [
  "Serum electrolytes and chemistry",
  "Hepatic",
  "Lipids",
  "Iron studies",
  "Endocrine",
  "Immunoglobulins",
  "Other serum",
  "Arterial blood gases (room air)",
  "Cerebrospinal fluid",
  "Complete blood count",
  "Coagulation",
  "Other hematologic",
  "Urine",
] as const;
export type LabGroup = (typeof LAB_GROUPS)[number];

type Row = [
  group: LabGroup,
  analyte: string,
  qualifier: string | null,
  conventional: string,
  si: string,
  aliases?: readonly string[],
];

const ROWS: readonly Row[] = [
  [
    "Serum electrolytes and chemistry",
    "Sodium (Na⁺)",
    null,
    "136–146 mEq/L",
    "136–146 mmol/L",
    ["Na", "natrium"],
  ],
  [
    "Serum electrolytes and chemistry",
    "Potassium (K⁺)",
    null,
    "3.5–5.0 mEq/L",
    "3.5–5.0 mmol/L",
    ["K", "kalium"],
  ],
  [
    "Serum electrolytes and chemistry",
    "Chloride (Cl⁻)",
    null,
    "95–105 mEq/L",
    "95–105 mmol/L",
    ["Cl"],
  ],
  [
    "Serum electrolytes and chemistry",
    "Bicarbonate (HCO₃⁻)",
    null,
    "22–28 mEq/L",
    "22–28 mmol/L",
    ["HCO3"],
  ],
  [
    "Serum electrolytes and chemistry",
    "Urea nitrogen",
    null,
    "7–18 mg/dL",
    "2.5–6.4 mmol/L",
    ["BUN", "urea"],
  ],
  [
    "Serum electrolytes and chemistry",
    "Creatinine",
    null,
    "0.6–1.2 mg/dL",
    "53–106 µmol/L",
    ["Crea"],
  ],
  [
    "Serum electrolytes and chemistry",
    "Glucose",
    "Fasting",
    "70–100 mg/dL",
    "3.8–5.6 mmol/L",
    ["blood sugar"],
  ],
  [
    "Serum electrolytes and chemistry",
    "Glucose",
    "Random, non-fasting",
    "<140 mg/dL",
    "<7.77 mmol/L",
    ["blood sugar"],
  ],
  ["Serum electrolytes and chemistry", "Calcium", null, "8.4–10.2 mg/dL", "2.1–2.6 mmol/L", ["Ca"]],
  [
    "Serum electrolytes and chemistry",
    "Magnesium (Mg²⁺)",
    null,
    "1.5–2.0 mg/dL",
    "0.75–1.0 mmol/L",
    ["Mg"],
  ],
  [
    "Serum electrolytes and chemistry",
    "Phosphorus (inorganic)",
    null,
    "3.0–4.5 mg/dL",
    "1.0–1.5 mmol/L",
    ["phosphate"],
  ],

  ["Hepatic", "Alanine aminotransferase (ALT)", null, "10–40 U/L", "10–40 U/L", ["GPT"]],
  ["Hepatic", "Aspartate aminotransferase (AST)", null, "12–38 U/L", "12–38 U/L", ["GOT"]],
  ["Hepatic", "Alkaline phosphatase", null, "25–100 U/L", "25–100 U/L", ["ALP", "AP"]],
  ["Hepatic", "Amylase", null, "25–125 U/L", "25–125 U/L"],
  ["Hepatic", "Bilirubin", "Total", "0.1–1.0 mg/dL", "2–17 µmol/L"],
  ["Hepatic", "Bilirubin", "Direct", "0.0–0.3 mg/dL", "0–5 µmol/L"],
  ["Hepatic", "Proteins, total", null, "6.0–7.8 g/dL", "60–78 g/L"],
  ["Hepatic", "Albumin", null, "3.5–5.5 g/dL", "35–55 g/L"],
  ["Hepatic", "Globulin", null, "2.3–3.5 g/dL", "23–35 g/L"],

  ["Lipids", "Cholesterol, total", "Normal", "<200 mg/dL", "<5.2 mmol/L"],
  ["Lipids", "Cholesterol, total", "High", ">240 mg/dL", ">6.2 mmol/L"],
  ["Lipids", "HDL cholesterol", null, "40–60 mg/dL", "1.0–1.6 mmol/L", ["HDL"]],
  ["Lipids", "LDL cholesterol", null, "<160 mg/dL", "<4.2 mmol/L", ["LDL"]],
  ["Lipids", "Triglycerides", "Normal", "<150 mg/dL", "<1.70 mmol/L", ["TG"]],
  ["Lipids", "Triglycerides", "Borderline", "151–199 mg/dL", "1.71–2.25 mmol/L", ["TG"]],

  ["Iron studies", "Ferritin", "Male", "20–250 ng/mL", "20–250 µg/L"],
  ["Iron studies", "Ferritin", "Female", "10–120 ng/mL", "10–120 µg/L"],
  ["Iron studies", "Iron", "Male", "65–175 µg/dL", "11.6–31.3 µmol/L", ["Fe"]],
  ["Iron studies", "Iron", "Female", "50–170 µg/dL", "9.0–30.4 µmol/L", ["Fe"]],
  [
    "Iron studies",
    "Total iron-binding capacity",
    null,
    "250–400 µg/dL",
    "44.8–71.6 µmol/L",
    ["TIBC"],
  ],
  ["Iron studies", "Transferrin", null, "200–360 mg/dL", "2.0–3.6 g/L"],

  [
    "Endocrine",
    "Thyroid-stimulating hormone (TSH)",
    null,
    "0.4–4.0 µU/mL",
    "0.4–4.0 mIU/L",
    ["TSH"],
  ],
  ["Endocrine", "Free T4", null, "0.9–1.7 ng/dL", "12.0–21.9 pmol/L", ["fT4", "thyroxine"]],
  ["Endocrine", "Thyroxine (T4)", null, "5–12 µg/dL", "64–155 nmol/L", ["T4"]],
  ["Endocrine", "Triiodothyronine (T3) (RIA)", null, "100–200 ng/dL", "1.5–3.1 nmol/L", ["T3"]],
  ["Endocrine", "Cortisol", "0800 h", "5–23 µg/dL", "138–635 nmol/L"],
  ["Endocrine", "Cortisol", "1600 h", "3–15 µg/dL", "82–413 nmol/L"],
  ["Endocrine", "Cortisol", "2000 h", "<50% of 0800 h", "Fraction of 0800 h: <0.50"],
  ["Endocrine", "Intact PTH", null, "10–60 pg/mL", "10–60 ng/L", ["parathyroid hormone", "PTH"]],
  ["Endocrine", "Prolactin (hPRL)", "Male", "<17 ng/mL", "<17 µg/L"],
  ["Endocrine", "Prolactin (hPRL)", "Female", "<25 ng/mL", "<25 µg/L"],
  ["Endocrine", "Hemoglobin A1c", null, "≤6%", "≤42 mmol/mol", ["HbA1c", "A1c"]],

  ["Immunoglobulins", "IgA", null, "76–390 mg/dL", "0.76–3.90 g/L"],
  ["Immunoglobulins", "IgE", null, "0–380 IU/mL", "0–380 kIU/L"],
  ["Immunoglobulins", "IgG", null, "650–1500 mg/dL", "6.5–15.0 g/L"],
  ["Immunoglobulins", "IgM", null, "50–300 mg/dL", "0.5–3.0 g/L"],

  ["Other serum", "Creatine kinase", "Male", "25–90 U/L", "25–90 U/L", ["CK"]],
  ["Other serum", "Creatine kinase", "Female", "10–70 U/L", "10–70 U/L", ["CK"]],
  ["Other serum", "Creatinine clearance", "Male", "97–137 mL/min", "97–137 mL/min"],
  ["Other serum", "Creatinine clearance", "Female", "88–128 mL/min", "88–128 mL/min"],
  ["Other serum", "Lactate dehydrogenase", null, "45–200 U/L", "45–200 U/L", ["LDH"]],
  ["Other serum", "Osmolality", null, "275–295 mOsmol/kg H₂O", "275–295 mOsmol/kg H₂O"],
  ["Other serum", "Uric acid", null, "3.0–8.2 mg/dL", "0.18–0.48 mmol/L", ["urate"]],

  [
    "Arterial blood gases (room air)",
    "PO₂",
    null,
    "75–105 mm Hg",
    "10.0–14.0 kPa",
    ["PaO2", "pO2", "ABG"],
  ],
  [
    "Arterial blood gases (room air)",
    "PCO₂",
    null,
    "33–45 mm Hg",
    "4.4–5.9 kPa",
    ["PaCO2", "pCO2", "ABG"],
  ],
  ["Arterial blood gases (room air)", "pH", null, "7.35–7.45", "[H⁺] 36–44 nmol/L", ["ABG"]],

  ["Cerebrospinal fluid", "Cell count", null, "0–5/mm³", "0–5 × 10⁶/L", ["CSF"]],
  ["Cerebrospinal fluid", "Chloride", null, "118–132 mEq/L", "118–132 mmol/L", ["CSF"]],
  ["Cerebrospinal fluid", "Gamma globulin", null, "3%–12% total proteins", "0.03–0.12", ["CSF"]],
  ["Cerebrospinal fluid", "Glucose", null, "40–70 mg/dL", "2.2–3.9 mmol/L", ["CSF"]],
  [
    "Cerebrospinal fluid",
    "Pressure",
    null,
    "70–180 mm H₂O",
    "70–180 mm H₂O",
    ["CSF", "opening pressure"],
  ],
  ["Cerebrospinal fluid", "Proteins, total", null, "<40 mg/dL", "<0.40 g/L", ["CSF"]],

  ["Complete blood count", "Hematocrit", "Male", "41%–53%", "0.41–0.53", ["Hct"]],
  ["Complete blood count", "Hematocrit", "Female", "36%–46%", "0.36–0.46", ["Hct"]],
  [
    "Complete blood count",
    "Hemoglobin, blood",
    "Male",
    "13.5–17.5 g/dL",
    "135–175 g/L",
    ["Hb", "haemoglobin"],
  ],
  [
    "Complete blood count",
    "Hemoglobin, blood",
    "Female",
    "12.0–16.0 g/dL",
    "120–160 g/L",
    ["Hb", "haemoglobin"],
  ],
  [
    "Complete blood count",
    "Mean corpuscular hemoglobin (MCH)",
    null,
    "25–35 pg/cell",
    "0.39–0.54 fmol/cell",
    ["MCH"],
  ],
  [
    "Complete blood count",
    "Mean corpuscular hemoglobin concentration (MCHC)",
    null,
    "31%–36% Hb/cell",
    "4.8–5.6 mmol Hb/L",
    ["MCHC"],
  ],
  [
    "Complete blood count",
    "Mean corpuscular volume (MCV)",
    null,
    "80–100 µm³",
    "80–100 fL",
    ["MCV"],
  ],
  [
    "Complete blood count",
    "Leukocyte count (WBC)",
    null,
    "4500–11,000/mm³",
    "4.5–11.0 × 10⁹/L",
    ["WBC", "white cells", "leukocytes"],
  ],
  ["Complete blood count", "Neutrophils, segmented", null, "54%–62%", "0.54–0.62"],
  ["Complete blood count", "Neutrophils, bands", null, "3%–5%", "0.03–0.05"],
  ["Complete blood count", "Lymphocytes", null, "25%–33%", "0.25–0.33"],
  ["Complete blood count", "Monocytes", null, "3%–7%", "0.03–0.07"],
  ["Complete blood count", "Eosinophils", null, "1%–3%", "0.01–0.03"],
  ["Complete blood count", "Basophils", null, "0%–0.75%", "0.00–0.0075"],
  [
    "Complete blood count",
    "Platelet count",
    null,
    "150,000–400,000/mm³",
    "150–400 × 10⁹/L",
    ["Plt", "thrombocytes"],
  ],

  [
    "Coagulation",
    "Partial thromboplastin time (PTT) (activated)",
    null,
    "25–40 seconds",
    "25–40 seconds",
    ["aPTT", "PTT"],
  ],
  ["Coagulation", "Prothrombin time (PT)", null, "11–15 seconds", "11–15 seconds", ["PT"]],
  ["Coagulation", "D-Dimer", null, "≤250 ng/mL", "≤1.4 nmol/L"],

  ["Other hematologic", "Reticulocyte count", null, "0.5%–1.5%", "0.005–0.015", ["retics"]],
  [
    "Other hematologic",
    "Erythrocyte count (RBC)",
    "Male",
    "4.3–5.9 million/mm³",
    "4.3–5.9 × 10¹²/L",
    ["RBC"],
  ],
  [
    "Other hematologic",
    "Erythrocyte count (RBC)",
    "Female",
    "3.5–5.5 million/mm³",
    "3.5–5.5 × 10¹²/L",
    ["RBC"],
  ],
  [
    "Other hematologic",
    "Erythrocyte sedimentation rate (Westergren)",
    "Male",
    "0–15 mm/h",
    "0–15 mm/h",
    ["ESR"],
  ],
  [
    "Other hematologic",
    "Erythrocyte sedimentation rate (Westergren)",
    "Female",
    "0–20 mm/h",
    "0–20 mm/h",
    ["ESR"],
  ],
  ["Other hematologic", "CD4⁺ T-lymphocyte count", null, "≥500/mm³", "≥0.5 × 10⁹/L", ["CD4"]],
  ["Other hematologic", "Troponin I", null, "≤0.04 ng/mL", "≤0.04 µg/L", ["TnI", "troponin"]],

  ["Urine", "Calcium", null, "100–300 mg/24 h", "2.5–7.5 mmol/24 h", ["urine"]],
  ["Urine", "Osmolality", null, "50–1200 mOsmol/kg H₂O", "50–1200 mOsmol/kg H₂O", ["urine"]],
  ["Urine", "Oxalate", null, "8–40 µg/mL", "90–445 µmol/L", ["urine"]],
  ["Urine", "Proteins, total", null, "<150 mg/24 h", "<0.15 g/24 h", ["urine", "proteinuria"]],
];

const slug = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");

export const LAB_VALUES: readonly LabValue[] = ROWS.map(
  ([group, analyte, qualifier, conventional, si, aliases = []]) => ({
    id: slug(`${group}-${analyte}-${qualifier ?? ""}`),
    group,
    analyte,
    qualifier,
    conventional,
    si,
    aliases,
    source: "nbme-lab-values",
  }),
);
