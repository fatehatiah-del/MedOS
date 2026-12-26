import { describe, expect, it } from "vitest";

import { CALCULATORS, CATEGORY_LABELS, calculatorById } from "./registry";
import { CALCULATOR_SOURCES } from "./sources";
import { CalculatorInputError } from "./types";

const filled = (text: { en: string; de: string }) =>
  text.en.trim().length > 0 && text.de.trim().length > 0;

describe("calculator registry", () => {
  it("offers every requested calculator", () => {
    expect(CALCULATORS.map((calculator) => calculator.id)).toEqual([
      "wells-dvt",
      "wells-pe",
      "cha2ds2-vasc",
      "has-bled",
      "curb-65",
      "qsofa",
      "child-pugh",
      "meld",
      "anion-gap",
      "winters",
      "corrected-sodium",
      "corrected-calcium",
      "gcs",
    ]);
    expect(new Set(CALCULATORS.map((calculator) => calculator.id)).size).toBe(CALCULATORS.length);
  });

  it.each(CALCULATORS)("$id computes from its defaults in both languages", (calculator) => {
    const result = calculator.compute(calculator.defaults);
    expect(Number.isFinite(result.value)).toBe(true);
    expect(filled(result.display)).toBe(true);
    expect(filled(result.band.label)).toBe(true);
    expect(filled(result.band.detail)).toBe(true);
    for (const flag of result.redFlags) expect(filled(flag)).toBe(true);
    for (const note of result.notes) expect(filled(note)).toBe(true);
    expect(result.steps.length).toBeGreaterThan(0);
  });

  it.each(CALCULATORS)("$id is fully described and cites checked sources", (calculator) => {
    expect(filled(calculator.name)).toBe(true);
    expect(filled(calculator.purpose)).toBe(true);
    expect(filled(CATEGORY_LABELS[calculator.category])).toBe(true);
    expect(calculator.formula.length).toBeGreaterThan(0);
    expect(calculator.sources.length).toBeGreaterThan(0);
    for (const id of calculator.sources) {
      const source = CALCULATOR_SOURCES[id];
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const fieldIds = calculator.fields.map((field) => field.id);
    expect(new Set(fieldIds).size).toBe(fieldIds.length);
    for (const field of calculator.fields) {
      expect(filled(field.label)).toBe(true);
      expect(field.id in calculator.defaults).toBe(true);
    }
  });

  it("every source is used by at least one calculator", () => {
    const used = new Set(CALCULATORS.flatMap((calculator) => calculator.sources));
    expect([...used].sort()).toEqual(Object.keys(CALCULATOR_SOURCES).sort());
  });

  it("reports missing or malformed numbers as input errors", () => {
    const anionGap = calculatorById("anion-gap");
    expect(anionGap).toBeDefined();
    expect(() => anionGap?.compute({ ...anionGap.defaults, sodium: "" })).toThrow(
      CalculatorInputError,
    );
    expect(() => anionGap?.compute({ ...anionGap.defaults, sodium: "abc" })).toThrow(
      CalculatorInputError,
    );
    expect(anionGap?.compute({ ...anionGap.defaults, sodium: "142" }).value).toBe(14);
  });

  it("rejects unknown select values", () => {
    const gcs = calculatorById("gcs");
    expect(() => gcs?.compute({ ...gcs.defaults, eye: "9" })).toThrow(CalculatorInputError);
  });
});
