import { describe, expect, it } from "vitest";

import * as analytics from "./analytics";
import * as clinicalSearch from "./clinical-search";
import * as engine from "./index";
import {
  CLINICAL_SYSTEMS,
  CLINICAL_SYSTEM_GROUPS,
  type ClinicalSystem,
  ORGAN_SYSTEMS,
  ORGAN_SYSTEM_KEYWORDS,
  UNCLASSIFIED,
  classifyOrganSystems,
  clinicalSystemsIn,
  foldText,
  organSystemOf,
} from "./organ-systems";
import * as readiness from "./readiness";

const facetIds = CLINICAL_SYSTEMS.map((system) => system.id as ClinicalSystem);

describe("organ-system taxonomy", () => {
  it("has one keyword list per grouped system, folded and non-empty", () => {
    expect(Object.keys(ORGAN_SYSTEM_KEYWORDS).sort()).toEqual([...ORGAN_SYSTEMS].sort());
    for (const system of ORGAN_SYSTEMS) {
      const stems = ORGAN_SYSTEM_KEYWORDS[system];
      expect(stems.length, system).toBeGreaterThan(0);
      for (const stem of stems) expect(foldText(stem), `${system}: ${stem}`).toBe(stem);
    }
  });

  it("has unique facet ids and rolls every facet up to a grouped system", () => {
    expect(new Set(facetIds).size).toBe(facetIds.length);
    expect(Object.keys(CLINICAL_SYSTEM_GROUPS).sort()).toEqual([...facetIds].sort());
    const labels = new Set<string>([...ORGAN_SYSTEMS, UNCLASSIFIED]);
    for (const id of facetIds) expect(labels.has(CLINICAL_SYSTEM_GROUPS[id]), id).toBe(true);
  });

  it("gives every grouped system at least one facet", () => {
    for (const system of ORGAN_SYSTEMS) {
      expect(clinicalSystemsIn(system).length, system).toBeGreaterThan(0);
    }
    expect(clinicalSystemsIn("Nervous system")).toEqual(["nervous", "psychiatric"]);
    expect(clinicalSystemsIn("Blood and immune system")).toEqual(["hematologic", "immune"]);
    expect(clinicalSystemsIn(UNCLASSIFIED)).toEqual(["infectious"]);
  });

  it("puts a topic in the grouped system its facets roll up to", () => {
    const topics = [
      "Beta blockers in heart failure",
      "Community-acquired pneumonia",
      "Acute kidney injury",
      "Liver cirrhosis",
      "Thyroid disorders",
      "Epilepsy and antiepileptic drugs",
      "Iron deficiency anaemia",
      "Osteoporosis",
      "Oral contraceptives",
    ];
    for (const topic of topics) {
      const grouped = organSystemOf(topic);
      const rolledUp = classifyOrganSystems(topic).map((id) => CLINICAL_SYSTEM_GROUPS[id]);
      expect(grouped, topic).not.toBe(UNCLASSIFIED);
      expect(rolledUp, topic).toContain(grouped);
    }
  });

  it("leaves material that matches no rule unclassified in both views", () => {
    expect(organSystemOf("Pharmacokinetics")).toBe(UNCLASSIFIED);
    expect(classifyOrganSystems("Pharmacokinetics")).toEqual([]);
  });
});

describe("backwards-compatible names", () => {
  it("re-exports the grouped view from the statistics module unchanged", () => {
    expect(analytics.ORGAN_SYSTEMS).toBe(ORGAN_SYSTEMS);
    expect(analytics.ORGAN_SYSTEM_KEYWORDS).toBe(ORGAN_SYSTEM_KEYWORDS);
    expect(analytics.UNCLASSIFIED).toBe(UNCLASSIFIED);
    expect(analytics.organSystemOf).toBe(organSystemOf);
  });

  it("re-exports the facets from the clinical search module unchanged", () => {
    expect(clinicalSearch.CLINICAL_SYSTEMS).toBe(CLINICAL_SYSTEMS);
    expect(clinicalSearch.classifyOrganSystems).toBe(classifyOrganSystems);
    expect(clinicalSearch.foldText).toBe(foldText);
  });

  it("keeps the readiness names as aliases of the grouped view", () => {
    expect(readiness.READINESS_SYSTEMS).toBe(ORGAN_SYSTEMS);
    expect(readiness.UNCLASSIFIED_SYSTEM).toBe(UNCLASSIFIED);
    expect(readiness.readinessSystemOf).toBe(organSystemOf);
  });

  it("exposes one binding for each name from the package entry point", () => {
    expect(engine.ORGAN_SYSTEMS).toBe(ORGAN_SYSTEMS);
    expect(engine.organSystemOf).toBe(organSystemOf);
    expect(engine.readinessSystemOf).toBe(organSystemOf);
    expect(engine.CLINICAL_SYSTEMS).toBe(CLINICAL_SYSTEMS);
    expect(engine.CLINICAL_SYSTEM_GROUPS).toBe(CLINICAL_SYSTEM_GROUPS);
    expect(engine.clinicalSystemsIn).toBe(clinicalSystemsIn);
  });
});
