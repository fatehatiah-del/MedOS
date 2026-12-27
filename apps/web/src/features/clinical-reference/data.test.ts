import { describe, expect, it } from "vitest";

import { GLOSSARY } from "./glossary";
import { LAB_GROUPS, LAB_VALUES } from "./lab-values";
import { SOURCES } from "./sources";

/*
 * Guards on the shipped reference data: every entry names a source that is
 * described in full, lab values keep explicit units, and nothing is repeated.
 * The values themselves were checked against the sources by hand; the spot
 * checks below pin a few so an accidental edit shows up.
 */

const UNIT =
  /(mEq\/L|mmol\/L|mmol\/mol|µmol\/L|nmol\/L|pmol\/L|mg\/dL|µg\/dL|ng\/dL|g\/dL|g\/L|µg\/L|ng\/mL|pg\/mL|ng\/L|IU\/mL|kIU\/L|U\/L|mIU\/L|µU\/mL|mL\/min|mm Hg|kPa|mOsmol\/kg|\/mm³|\/L|%|seconds|mm\/h|fL|µm³|pg\/cell|fmol\/cell|mm H₂O|mmol\/24 h|mg\/24 h|g\/24 h|µg\/mL|[0-9]\.[0-9]{2}|^7\.35)/;

describe("sources", () => {
  it("are described in full, with an https address and the date checked", () => {
    for (const source of Object.values(SOURCES)) {
      expect(source.title).not.toBe("");
      expect(source.publisher).not.toBe("");
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("lab values", () => {
  it("each name a known source and a known group", () => {
    for (const value of LAB_VALUES) {
      expect(SOURCES[value.source]).toBeDefined();
      expect(LAB_GROUPS).toContain(value.group);
    }
  });

  it("have unique ids", () => {
    expect(new Set(LAB_VALUES.map((value) => value.id)).size).toBe(LAB_VALUES.length);
  });

  it("keep a unit or a stated fraction in both columns", () => {
    for (const value of LAB_VALUES) {
      expect(value.conventional, value.id).toMatch(UNIT);
      expect(value.si, value.id).toMatch(UNIT);
    }
  });

  it("match the source sheet for a few pinned rows", () => {
    const find = (analyte: string, qualifier: string | null = null) =>
      LAB_VALUES.find((value) => value.analyte === analyte && value.qualifier === qualifier);
    expect(find("Potassium (K⁺)")).toMatchObject({
      conventional: "3.5–5.0 mEq/L",
      si: "3.5–5.0 mmol/L",
    });
    expect(find("Creatinine")).toMatchObject({
      conventional: "0.6–1.2 mg/dL",
      si: "53–106 µmol/L",
    });
    expect(find("Hemoglobin, blood", "Female")).toMatchObject({
      conventional: "12.0–16.0 g/dL",
      si: "120–160 g/L",
    });
    expect(find("Thyroid-stimulating hormone (TSH)")).toMatchObject({
      conventional: "0.4–4.0 µU/mL",
      si: "0.4–4.0 mIU/L",
    });
    expect(find("pH")).toMatchObject({ conventional: "7.35–7.45", si: "[H⁺] 36–44 nmol/L" });
  });
});

describe("glossary", () => {
  it("names its source for every shipped term", () => {
    for (const term of GLOSSARY) {
      expect(term.source).toBe("uol-vocabulary-de-en");
      expect(term.de.trim()).toBe(term.de);
      expect(term.en.trim()).toBe(term.en);
    }
  });

  it("has no repeated pairs or ids", () => {
    expect(new Set(GLOSSARY.map((term) => term.id)).size).toBe(GLOSSARY.length);
    const pairs = GLOSSARY.map((term) => `${term.de.toLowerCase()}|${term.en.toLowerCase()}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("leaves out the two pairs whose clinical meaning differs", () => {
    const german = GLOSSARY.map((term) => term.de);
    expect(german).not.toContain("das Betäubungsmittel");
    expect(german).not.toContain("der Reizhusten");
  });
});
