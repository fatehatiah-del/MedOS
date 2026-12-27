/*
 * Where every calculator's formula, cut-offs and interpretation come from.
 * Each entry was read on `checkedOn` and the numbers in this folder were
 * checked against it; nothing here is written from memory. A calculator names
 * its sources by id, and the workbench shows them under every result.
 *
 * The German interpretation texts are MedOS's own translation of these
 * English sources, not quotations from a German guideline.
 */

export type CalculatorSourceId =
  | "wells-dvt-msd"
  | "wells-pe-2000"
  | "cha2ds2-vasc-lip-2010"
  | "cha2ds2-vasc-mdcalc"
  | "has-bled-pisters-2010"
  | "has-bled-mdcalc"
  | "af-guidelines-chao-2020"
  | "curb-65-lim-2003"
  | "nice-cg191"
  | "sepsis-3"
  | "child-pugh-msd"
  | "meld-3-kim-2021"
  | "meld-dialysis-uw"
  | "acid-base-msd"
  | "sodium-katz-1973"
  | "sodium-hillier-1999"
  | "sodium-correction-mdcalc"
  | "hyponatremia-msd"
  | "hypocalcemia-msd"
  | "hypercalcemia-msd"
  | "calcium-payne-1973"
  | "gcs-statpearls";

export interface CalculatorSource {
  id: CalculatorSourceId;
  citation: string;
  /** DOI, PubMed or publisher page that was read. */
  url: string;
  /** What was taken from this source. */
  usedFor: string;
  checkedOn: string;
}

const CHECKED = "2026-12-26";

export const CALCULATOR_SOURCES = {
  "wells-dvt-msd": {
    id: "wells-dvt-msd",
    citation:
      "MSD Manual Professional Edition, table 'Wells Score: Probability of Deep Venous Thrombosis Based on Clinical Factors' (adapted from Wells PS et al. JAMA 2006;295(2):199-207)",
    url: "https://www.msdmanuals.com/professional/multimedia/table/wells-score-probability-of-deep-venous-thrombosis-based-on-clinical-factors",
    usedFor:
      "Nine criteria at 1 point each, minus 2 if an alternative diagnosis is at least as likely; bands ≤0 low, 1–2 moderate, ≥3 high.",
    checkedOn: CHECKED,
  },
  "wells-pe-2000": {
    id: "wells-pe-2000",
    citation:
      "Wells PS, Anderson DR, Rodger M, et al. Derivation of a simple clinical model to categorize patients probability of pulmonary embolism. Thromb Haemost. 2000;83(3):416-20. PMID 10744147",
    url: "https://pubmed.ncbi.nlm.nih.gov/10744147/",
    usedFor:
      "Seven variables and weights; three-level (<2, 2–6, >6) and two-level (≤4 unlikely, >4 likely) cut-offs.",
    checkedOn: CHECKED,
  },
  "cha2ds2-vasc-lip-2010": {
    id: "cha2ds2-vasc-lip-2010",
    citation:
      "Lip GYH, Nieuwlaat R, Pisters R, Lane DA, Crijns HJGM. Refining clinical risk stratification for predicting stroke and thromboembolism in atrial fibrillation. Chest. 2010;137(2):263-72. doi:10.1378/chest.09-1584",
    url: "https://doi.org/10.1378/chest.09-1584",
    usedFor: "Origin of the CHA2DS2-VASc score.",
    checkedOn: CHECKED,
  },
  "cha2ds2-vasc-mdcalc": {
    id: "cha2ds2-vasc-mdcalc",
    citation: "MDCalc, CHA2DS2-VASc Score for Atrial Fibrillation Stroke Risk (calculator 801)",
    url: "https://www.mdcalc.com/calc/801/cha2ds2-vasc-score-atrial-fibrillation-stroke-risk",
    usedFor:
      "Points per criterion and the sex-specific anticoagulation thresholds; not for valvular AF.",
    checkedOn: CHECKED,
  },
  "has-bled-pisters-2010": {
    id: "has-bled-pisters-2010",
    citation:
      "Pisters R, Lane DA, Nieuwlaat R, et al. A novel user-friendly score (HAS-BLED) to assess 1-year risk of major bleeding in patients with atrial fibrillation. Chest. 2010;138(5):1093-100. doi:10.1378/chest.10-0134",
    url: "https://doi.org/10.1378/chest.10-0134",
    usedFor: "Origin of the HAS-BLED score and its letters (Elderly > 65 years).",
    checkedOn: CHECKED,
  },
  "has-bled-mdcalc": {
    id: "has-bled-mdcalc",
    citation: "MDCalc, HAS-BLED Score for Major Bleeding Risk (calculator 807)",
    url: "https://www.mdcalc.com/calc/807/has-bled-score-major-bleeding-risk",
    usedFor:
      "Definition of each criterion (SBP > 160, Cr > 2.26 mg/dL, TTR < 60%, ≥ 8 drinks/week).",
    checkedOn: CHECKED,
  },
  "af-guidelines-chao-2020": {
    id: "af-guidelines-chao-2020",
    citation:
      "Chao TF, Nedeljkovic MA, Lip GYH, Potpara TS. Stroke prevention in atrial fibrillation: comparison of recent international guidelines. Eur Heart J Suppl. 2020. PMC7753747",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7753747",
    usedFor:
      "2020 ESC: HAS-BLED ≥ 3 marks high bleeding risk; bleeding risk alone should not guide the decision to anticoagulate.",
    checkedOn: CHECKED,
  },
  "curb-65-lim-2003": {
    id: "curb-65-lim-2003",
    citation:
      "Lim WS, van der Eerden MM, Laing R, et al. Defining community acquired pneumonia severity on presentation to hospital. Thorax. 2003;58(5):377-82. doi:10.1136/thorax.58.5.377",
    url: "https://doi.org/10.1136/thorax.58.5.377",
    usedFor:
      "Criteria and 30-day mortality per score (0: 0.7%, 1: 3.2%, 2: 3%, 3: 17%, 4: 41.5%, 5: 57%).",
    checkedOn: CHECKED,
  },
  "nice-cg191": {
    id: "nice-cg191",
    citation:
      "NICE guideline CG191, Pneumonia in adults: diagnosis and management, Recommendations (Box 2)",
    url: "https://www.nice.org.uk/guidance/CG191/chapter/recommendations",
    usedFor:
      "Risk groups (0–1 low, 2 intermediate, 3–5 high) and the home / hospital / intensive care assessment suggestions.",
    checkedOn: CHECKED,
  },
  "sepsis-3": {
    id: "sepsis-3",
    citation:
      "Singer M, Deutschman CS, Seymour CW, et al. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016;315(8):801-10. doi:10.1001/jama.2016.0287",
    url: "https://doi.org/10.1001/jama.2016.0287",
    usedFor:
      "qSOFA: RR ≥ 22/min, altered mentation, SBP ≤ 100 mm Hg; ≥ 2 flags a higher risk of poor outcome.",
    checkedOn: CHECKED,
  },
  "child-pugh-msd": {
    id: "child-pugh-msd",
    citation: "MSD Manual Professional Edition, table 'Child-Turcotte-Pugh Scoring System'",
    url: "https://www.msdmanuals.com/professional/multimedia/table/child-turcotte-pugh-scoring-system",
    usedFor:
      "Points for bilirubin, albumin, INR, ascites and encephalopathy; class A 5–6, B 7–9, C 10–15.",
    checkedOn: CHECKED,
  },
  "meld-3-kim-2021": {
    id: "meld-3-kim-2021",
    citation:
      "Kim WR, Mannalithara A, Heimbach JK, et al. MELD 3.0: The Model for End-Stage Liver Disease Updated for the Modern Era. Gastroenterology. 2021;161(6):1887-1895.e4. doi:10.1053/j.gastro.2021.08.050",
    url: "https://doi.org/10.1053/j.gastro.2021.08.050",
    usedFor:
      "MELD, MELD-Na and MELD 3.0 formulas, bounds and rounding; Table 4 worked cases used as test vectors.",
    checkedOn: CHECKED,
  },
  "meld-dialysis-uw": {
    id: "meld-dialysis-uw",
    citation: "University of Washington, Hepatitis B Online: MELD calculator for ages 12 and older",
    url: "https://www.hepatitisb.uw.edu/page/clinical-calculators/meld/1000",
    usedFor:
      "MELD 3.0 dialysis rule: creatinine entered as 3.0 after ≥ 2 dialyses or 24 h CVVHD in the prior 7 days.",
    checkedOn: CHECKED,
  },
  "acid-base-msd": {
    id: "acid-base-msd",
    citation: "MSD Manual Professional Edition, Acid-Base Disorders (Lewis JL III)",
    url: "https://www.msdmanuals.com/professional/nephrology/acid-base-regulation-and-disorders/acid-base-disorders",
    usedFor:
      "Anion gap = Na − (Cl + HCO3), normal 10–12; Winter's formula 1.5 × HCO3 + 8 ± 2 and its interpretation.",
    checkedOn: CHECKED,
  },
  "sodium-katz-1973": {
    id: "sodium-katz-1973",
    citation:
      "Katz MA. Hyperglycemia-induced hyponatremia: calculation of expected serum sodium depression. N Engl J Med. 1973;289(16):843-4. doi:10.1056/NEJM197310182891607",
    url: "https://doi.org/10.1056/NEJM197310182891607",
    usedFor: "Correction factor 1.6 mEq/L per 100 mg/dL glucose.",
    checkedOn: CHECKED,
  },
  "sodium-hillier-1999": {
    id: "sodium-hillier-1999",
    citation:
      "Hillier TA, Abbott RD, Barrett EJ. Hyponatremia: evaluating the correction factor for hyperglycemia. Am J Med. 1999;106(4):399-403. doi:10.1016/s0002-9343(99)00055-8",
    url: "https://doi.org/10.1016/s0002-9343(99)00055-8",
    usedFor: "Factor 2.4 per 100 mg/dL overall; above 400 mg/dL a factor of 4.0 fitted better.",
    checkedOn: CHECKED,
  },
  "sodium-correction-mdcalc": {
    id: "sodium-correction-mdcalc",
    citation:
      "Soliman M. Sodium Correction for Hyperglycemia. Evidence to Action (MDCalc). 2024. doi:10.65357/001c.143117",
    url: "https://mdcalc.scholasticahq.com/article/143117-sodium-correction-for-hyperglycemia",
    usedFor:
      "Formulas Na + 0.016 × (glucose − 100) and Na + 0.024 × (glucose − 100), glucose in mg/dL.",
    checkedOn: CHECKED,
  },
  "hyponatremia-msd": {
    id: "hyponatremia-msd",
    citation: "MSD Manual Professional Edition, Hyponatremia (Lewis JL III)",
    url: "https://www.msdmanuals.com/professional/nephrology/electrolyte-disorders/hyponatremia",
    usedFor: "Hyponatremia: serum sodium < 136 mEq/L.",
    checkedOn: CHECKED,
  },
  "hypocalcemia-msd": {
    id: "hypocalcemia-msd",
    citation: "MSD Manual Professional Edition, Hypocalcemia (Lewis JL III)",
    url: "https://www.msdmanuals.com/professional/nephrology/electrolyte-disorders/hypocalcemia",
    usedFor:
      "Calcium changes about 0.8 mg/dL per 1 g/dL change in albumin (worked example from 4.0 g/dL); hypocalcemia < 8.8 mg/dL.",
    checkedOn: CHECKED,
  },
  "hypercalcemia-msd": {
    id: "hypercalcemia-msd",
    citation: "MSD Manual Professional Edition, Hypercalcemia (Lewis JL III)",
    url: "https://www.msdmanuals.com/professional/nephrology/electrolyte-disorders/hypercalcemia",
    usedFor: "Hypercalcemia: total serum calcium > 10.4 mg/dL.",
    checkedOn: CHECKED,
  },
  "calcium-payne-1973": {
    id: "calcium-payne-1973",
    citation:
      "Payne RB, Little AJ, Williams RB, Milner JR. Interpretation of serum calcium in patients with abnormal serum proteins. Br Med J. 1973;4(5893):643-6. doi:10.1136/bmj.4.5893.643",
    url: "https://doi.org/10.1136/bmj.4.5893.643",
    usedFor: "Origin of albumin adjustment with a reference albumin of 4.0 g/dL.",
    checkedOn: CHECKED,
  },
  "gcs-statpearls": {
    id: "gcs-statpearls",
    citation:
      "Glasgow Coma Scale. StatPearls [Internet]. StatPearls Publishing; 2026 Jan-. NCBI Bookshelf NBK513298",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK513298/",
    usedFor:
      "Eye 1–4, verbal 1–5, motor 1–6 descriptors; total 3–15; 13–15 mild, 9–12 moderate, 3–8 severe.",
    checkedOn: CHECKED,
  },
} as const satisfies Record<CalculatorSourceId, CalculatorSource>;
