import { describe, expect, it } from "vitest";

import { anionGap, correctedCalcium, correctedSodium, wintersFormula } from "./acid-base";
import { cha2ds2Vasc, hasBled } from "./atrial-fibrillation";
import { curb65, qsofa } from "./infection";
import { childPugh, meld, meldScores } from "./liver";
import { gcs } from "./neurology";
import { wellsDvt, wellsPe } from "./thrombosis";
import { CalculatorInputError } from "./types";

/*
 * Each expectation comes from the calculator's source (see sources.ts): the
 * published weights and cut-offs, and for MELD the worked cases in Kim et al.
 * 2021, Table 4.
 */

describe("Wells DVT", () => {
  it("scores one point per criterion and bands ≤ 0 / 1–2 / ≥ 3", () => {
    expect(wellsDvt({}).value).toBe(0);
    expect(wellsDvt({}).band.severity).toBe("low");
    expect(wellsDvt({ calfTenderness: true, previousDvt: true }).band.severity).toBe("moderate");
    const high = wellsDvt({ calfTenderness: true, entireLegSwollen: true, activeCancer: true });
    expect(high.value).toBe(3);
    expect(high.band.severity).toBe("high");
    expect(high.redFlags).toHaveLength(1);
  });

  it("subtracts two when another diagnosis is at least as likely", () => {
    const result = wellsDvt({ calfTenderness: true, alternativeDiagnosis: true });
    expect(result.value).toBe(-1);
    expect(result.band.severity).toBe("low");
    expect(result.steps).toContain("Alternative diagnosis at least as likely as DVT: −2");
  });
});

describe("Wells PE", () => {
  it("uses the published half-point weights", () => {
    expect(
      wellsPe({ heartRateOver100: true, previousVte: true, immobilizationOrSurgery: true }).value,
    ).toBe(4.5);
  });

  it("applies the three-level cut-offs < 2, 2–6, > 6", () => {
    expect(wellsPe({ heartRateOver100: true }).band.severity).toBe("low");
    expect(wellsPe({ hemoptysis: true, malignancy: true }).band.severity).toBe("moderate");
    expect(wellsPe({ dvtSigns: true, noAlternativeDiagnosis: true }).band.severity).toBe(
      "moderate",
    );
    const high = wellsPe({ dvtSigns: true, noAlternativeDiagnosis: true, heartRateOver100: true });
    expect(high.value).toBe(7.5);
    expect(high.band.severity).toBe("high");
    expect(high.redFlags).toHaveLength(1);
  });

  it("splits PE unlikely (≤ 4) from likely (> 4)", () => {
    expect(wellsPe({ dvtSigns: true, malignancy: true }).band.detail.en).toContain(
      "PE unlikely (≤ 4)",
    );
    expect(wellsPe({ dvtSigns: true, heartRateOver100: true }).band.detail.en).toContain(
      "PE likely (> 4)",
    );
    expect(wellsPe({ dvtSigns: true, malignancy: true }).notes[0]?.en).toContain("2.2%");
  });
});

describe("CHA2DS2-VASc", () => {
  const none = {
    age: "under65",
    sex: "male",
    heartFailure: false,
    hypertension: false,
    strokeTiaThromboembolism: false,
    vascularDisease: false,
    diabetes: false,
  } as const;

  it("scores age, sex and history", () => {
    expect(cha2ds2Vasc(none).value).toBe(0);
    expect(cha2ds2Vasc({ ...none, age: "65to74" }).value).toBe(1);
    expect(cha2ds2Vasc({ ...none, age: "75plus" }).value).toBe(2);
    expect(cha2ds2Vasc({ ...none, strokeTiaThromboembolism: true }).value).toBe(2);
    const all = cha2ds2Vasc({
      age: "75plus",
      sex: "female",
      heartFailure: true,
      hypertension: true,
      strokeTiaThromboembolism: true,
      vascularDisease: true,
      diabetes: true,
    });
    expect(all.value).toBe(9);
  });

  it("uses sex-specific anticoagulation thresholds", () => {
    expect(cha2ds2Vasc(none).band.severity).toBe("low");
    expect(cha2ds2Vasc({ ...none, sex: "female" }).band.severity).toBe("low");
    expect(cha2ds2Vasc({ ...none, hypertension: true }).band.severity).toBe("moderate");
    expect(cha2ds2Vasc({ ...none, sex: "female", hypertension: true }).band.severity).toBe(
      "moderate",
    );
    expect(cha2ds2Vasc({ ...none, age: "75plus" }).band.severity).toBe("high");
    expect(cha2ds2Vasc({ ...none, sex: "female", age: "75plus" }).band.severity).toBe("high");
  });
});

describe("HAS-BLED", () => {
  it("marks ≥ 3 as high bleeding risk", () => {
    expect(hasBled({ hypertension: true, elderly: true }).band.severity).toBe("low");
    const high = hasBled({ hypertension: true, elderly: true, drugs: true });
    expect(high.value).toBe(3);
    expect(high.band.severity).toBe("high");
    expect(high.redFlags).toHaveLength(1);
    expect(high.notes[0]?.en).toContain("should not decide");
  });
});

describe("CURB-65", () => {
  it("reports the derivation cohort's mortality for the score", () => {
    expect(curb65({}).notes[0]?.en).toContain("0.7%");
    expect(
      curb65({ confusion: true, urea: true, respiratoryRate: true, bloodPressure: true }).notes[0]
        ?.en,
    ).toContain("41.5%");
    expect(
      curb65({ confusion: true, urea: true, respiratoryRate: true, bloodPressure: true }).notes[0]
        ?.de,
    ).toContain("41,5%");
  });

  it("groups 0–1 low, 2 intermediate, 3–5 high with care-setting advice", () => {
    expect(curb65({ age65: true }).band.severity).toBe("low");
    expect(curb65({ age65: true, urea: true }).band.severity).toBe("moderate");
    const high = curb65({ age65: true, urea: true, confusion: true });
    expect(high.band.severity).toBe("high");
    expect(high.band.detail.en).toContain("intensive care");
    expect(high.redFlags).toHaveLength(1);
  });
});

describe("qSOFA", () => {
  it("is positive with two or more criteria", () => {
    expect(qsofa({ respiratoryRate: true }).band.label.en).toBe("qSOFA negative");
    const positive = qsofa({ respiratoryRate: true, systolicBp: true });
    expect(positive.band.label.en).toBe("qSOFA positive");
    expect(positive.redFlags).toHaveLength(1);
  });
});

describe("Child-Pugh", () => {
  const base = {
    bilirubinMgDl: 1,
    albuminGDl: 4,
    inr: 1,
    ascites: "none",
    encephalopathy: "none",
  } as const;

  it("is class A at the minimum of five points", () => {
    const result = childPugh(base);
    expect(result.value).toBe(5);
    expect(result.band.label.en).toBe("Child-Pugh class A");
  });

  it("applies the table's boundaries", () => {
    expect(childPugh({ ...base, bilirubinMgDl: 2 }).value).toBe(6);
    expect(childPugh({ ...base, bilirubinMgDl: 3 }).value).toBe(6);
    expect(childPugh({ ...base, bilirubinMgDl: 3.1 }).value).toBe(7);
    expect(childPugh({ ...base, albuminGDl: 3.5 }).value).toBe(6);
    expect(childPugh({ ...base, albuminGDl: 2.8 }).value).toBe(6);
    expect(childPugh({ ...base, albuminGDl: 2.7 }).value).toBe(7);
    expect(childPugh({ ...base, inr: 1.7 }).value).toBe(6);
    expect(childPugh({ ...base, inr: 2.3 }).value).toBe(6);
    expect(childPugh({ ...base, inr: 2.4 }).value).toBe(7);
  });

  it("reaches class B at 7 and class C at 10", () => {
    expect(childPugh({ ...base, ascites: "mild", encephalopathy: "grade1to2" }).band.label.en).toBe(
      "Child-Pugh class B",
    );
    const c = childPugh({ ...base, bilirubinMgDl: 4, albuminGDl: 2.5, ascites: "moderate" });
    expect(c.value).toBe(11);
    expect(c.band.label.en).toBe("Child-Pugh class C");
    expect(c.redFlags).toHaveLength(1);
  });
});

describe("MELD, MELD-Na and MELD 3.0", () => {
  // Kim et al., Gastroenterology 2021, Table 4.
  const cases = [
    { sex: "male", bili: 2.5, na: 131, inr: 1.0, cr: 1.2, alb: 3.8, expected: [12, 18, 16] },
    { sex: "female", bili: 2.5, na: 131, inr: 1.0, cr: 1.2, alb: 3.8, expected: [12, 18, 17] },
    { sex: "male", bili: 6, na: 131, inr: 1.5, cr: 1.5, alb: 3.5, expected: [22, 26, 25] },
    { sex: "male", bili: 6, na: 131, inr: 1.5, cr: 1.5, alb: 2.2, expected: [22, 26, 26] },
    { sex: "female", bili: 6, na: 131, inr: 1.5, cr: 1.5, alb: 2.2, expected: [22, 26, 27] },
    { sex: "male", bili: 12, na: 128, inr: 2.2, cr: 1.8, alb: 2.0, expected: [30, 33, 34] },
    { sex: "male", bili: 12, na: 128, inr: 2.2, cr: 2.8, alb: 2.0, expected: [35, 36, 38] },
    { sex: "female", bili: 12, na: 128, inr: 2.2, cr: 2.8, alb: 2.0, expected: [35, 36, 39] },
  ] as const;

  it.each(cases)("reproduces Table 4: $sex, bilirubin $bili, Cr $cr, albumin $alb", (row) => {
    const scores = meldScores({
      sex: row.sex,
      bilirubinMgDl: row.bili,
      sodiumMmolL: row.na,
      inr: row.inr,
      creatinineMgDl: row.cr,
      albuminGDl: row.alb,
      dialysis: false,
    });
    expect([scores.meld, scores.meldNa, scores.meld3]).toEqual(row.expected);
  });

  const normal = {
    sex: "male",
    bilirubinMgDl: 0.5,
    sodiumMmolL: 140,
    inr: 0.9,
    creatinineMgDl: 0.6,
    albuminGDl: 4.5,
    dialysis: false,
  } as const;

  it("sets values below 1.0 to 1.0 and skips the sodium term when MELD ≤ 11", () => {
    const scores = meldScores(normal);
    expect(scores.meld).toBe(6);
    expect(scores.meldNa).toBeNull();
    expect(scores.meld3).toBe(6);
  });

  it("sets creatinine to the cap on dialysis (4.0 for MELD, 3.0 for MELD 3.0)", () => {
    const dialysis = meldScores({ ...normal, dialysis: true });
    const capped = meldScores({ ...normal, creatinineMgDl: 9 });
    expect(dialysis.meld).toBe(Math.round(9.57 * Math.log(4) + 6.43));
    expect(capped.meld).toBe(dialysis.meld);
    expect(dialysis.meld3).toBe(Math.round(11.14 * Math.log(3) + 6));
    expect(capped.meld3).toBe(dialysis.meld3);
  });

  it("headlines MELD 3.0 and shows no unsourced mortality band", () => {
    const result = meld({
      ...normal,
      bilirubinMgDl: 2.5,
      sodiumMmolL: 131,
      inr: 1,
      creatinineMgDl: 1.2,
      albuminGDl: 3.8,
    });
    expect(result.value).toBe(16);
    expect(result.band.severity).toBe("info");
    expect(result.band.label.en).toBe("MELD 12 · MELD-Na 18 · MELD 3.0 16");
  });

  it("rejects implausible input", () => {
    expect(() => meldScores({ ...normal, inr: 0 })).toThrow(CalculatorInputError);
  });
});

describe("anion gap", () => {
  it("computes Na − (Cl + HCO3) against the 10–12 normal range", () => {
    const normal = anionGap({ sodium: 140, chloride: 104, bicarbonate: 24 });
    expect(normal.value).toBe(12);
    expect(normal.band.severity).toBe("normal");
    const high = anionGap({ sodium: 140, chloride: 100, bicarbonate: 10 });
    expect(high.value).toBe(30);
    expect(high.band.label.en).toBe("Increased anion gap");
    expect(anionGap({ sodium: 140, chloride: 110, bicarbonate: 24 }).band.label.en).toBe(
      "Low anion gap",
    );
  });
});

describe("Winter's formula", () => {
  it("expects 1.5 × HCO3 + 8 ± 2", () => {
    const result = wintersFormula({ bicarbonate: 12, paco2: 26 });
    expect(result.value).toBe(26);
    expect(result.display.en).toBe("Expected PaCO2 24–28 mm Hg");
    expect(result.band.severity).toBe("normal");
  });

  it("flags a coexisting respiratory disorder outside the range", () => {
    const acidosis = wintersFormula({ bicarbonate: 12, paco2: 35 });
    expect(acidosis.band.label.en).toBe("Coexisting respiratory acidosis");
    expect(acidosis.redFlags).toHaveLength(1);
    expect(wintersFormula({ bicarbonate: 12, paco2: 20 }).band.label.en).toBe(
      "Coexisting respiratory alkalosis",
    );
    expect(wintersFormula({ bicarbonate: 12, paco2: 28 }).band.severity).toBe("normal");
  });
});

describe("corrected sodium", () => {
  it("adds 1.6 (Katz) and 2.4 (Hillier) mEq/L per 100 mg/dL above 100", () => {
    const result = correctedSodium({ sodium: 130, glucoseMgDl: 600 });
    expect(result.value).toBeCloseTo(138);
    expect(result.steps[1]).toContain("= 142 mEq/L");
    expect(result.band.label.en).toBe("No hyponatremia after correction");
    expect(result.notes.map((note) => note.en).join(" ")).toContain("factor of 4.0");
    expect(result.notes.map((note) => note.en).join(" ")).toContain("accounted for");
  });

  it("keeps hyponatremia below 136 after correction and does not correct normal glucose", () => {
    expect(correctedSodium({ sodium: 125, glucoseMgDl: 200 }).band.label.en).toBe(
      "Hyponatremia after correction",
    );
    expect(correctedSodium({ sodium: 140, glucoseMgDl: 80 }).value).toBe(140);
  });
});

describe("corrected calcium", () => {
  it("adds 0.8 mg/dL per 1 g/dL of albumin below 4.0 (MSD worked example)", () => {
    const result = correctedCalcium({ calciumMgDl: 7.6, albuminGDl: 2 });
    expect(result.value).toBeCloseTo(9.2);
    expect(result.band.severity).toBe("normal");
  });

  it("bands < 8.8 hypocalcemia and > 10.4 hypercalcemia", () => {
    expect(correctedCalcium({ calciumMgDl: 8, albuminGDl: 4 }).band.label.en).toBe("Hypocalcemia");
    expect(correctedCalcium({ calciumMgDl: 10, albuminGDl: 3 }).band.label.en).toBe(
      "Hypercalcemia",
    );
  });
});

describe("Glasgow Coma Scale", () => {
  it("sums the components into 3–15 with head-injury bands", () => {
    expect(gcs({ eye: 4, verbal: 5, motor: 6 }).band.label.en).toBe("Mild (GCS 13–15)");
    expect(gcs({ eye: 2, verbal: 3, motor: 4 }).band.label.en).toBe("Moderate (GCS 9–12)");
    const severe = gcs({ eye: 1, verbal: 1, motor: 1 });
    expect(severe.value).toBe(3);
    expect(severe.band.severity).toBe("critical");
    expect(severe.redFlags).toHaveLength(1);
    expect(severe.display.de).toBe("GCS 3 (A1 V1 M1)");
  });

  it("rejects components outside their scale", () => {
    expect(() => gcs({ eye: 5, verbal: 5, motor: 6 })).toThrow(CalculatorInputError);
    expect(() => gcs({ eye: 4, verbal: 0, motor: 6 })).toThrow(CalculatorInputError);
  });
});
