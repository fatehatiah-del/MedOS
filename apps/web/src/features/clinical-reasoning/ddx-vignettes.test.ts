import { describe, expect, it } from "vitest";

import { type Bilingual, hasUnmarkedFigure } from "./bilingual";
import { SPECIALTY_LABELS, SPECIALTY_ORDER, VIGNETTES, vignetteById } from "./ddx-vignettes";
import { REASONING_SOURCES } from "./sources";

function bilingualTexts(vignette: (typeof VIGNETTES)[number]): Bilingual[] {
  return [
    vignette.title,
    vignette.stem,
    vignette.vitals,
    vignette.explanation,
    ...vignette.pearls,
    ...vignette.findings.flatMap((finding) => [finding.text, finding.why]),
    ...vignette.diagnoses.map((diagnosis) => diagnosis.name),
    ...vignette.workup.flatMap((option) => [option.name, option.rationale]),
  ];
}

/** Teaching text, where every figure must carry [VERIFY]. Stems and vitals are patient data. */
function teachingTexts(vignette: (typeof VIGNETTES)[number]): string[] {
  return [
    vignette.explanation,
    ...vignette.pearls,
    ...vignette.findings.map((finding) => finding.why),
    ...vignette.workup.flatMap((option) => [option.name, option.rationale]),
  ].flatMap((text) => [text.en, text.de]);
}

describe("the vignette library", () => {
  it("has 12 vignettes, two in each of the six specialties", () => {
    expect(VIGNETTES).toHaveLength(12);
    for (const specialty of SPECIALTY_ORDER) {
      expect(VIGNETTES.filter((vignette) => vignette.specialty === specialty)).toHaveLength(2);
    }
    expect(Object.keys(SPECIALTY_LABELS).sort()).toEqual([...SPECIALTY_ORDER].sort());
  });

  it("uses unique vignette ids that can be looked up", () => {
    const ids = VIGNETTES.map((vignette) => vignette.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(vignetteById(id)?.id).toBe(id);
    expect(vignetteById("missing")).toBeUndefined();
  });

  it.each(VIGNETTES.map((vignette) => [vignette.id, vignette]))(
    "%s has a consistent answer key",
    (_id, vignette) => {
      const findingIds = vignette.findings.map((finding) => finding.id);
      const diagnosisIds = vignette.diagnoses.map((diagnosis) => diagnosis.id);
      const workupIds = vignette.workup.map((option) => option.id);
      expect(new Set(findingIds).size).toBe(findingIds.length);
      expect(new Set(diagnosisIds).size).toBe(diagnosisIds.length);
      expect(new Set(workupIds).size).toBe(workupIds.length);

      expect(vignette.findings.some((finding) => finding.redFlag)).toBe(true);
      expect(vignette.findings.some((finding) => !finding.redFlag)).toBe(true);

      expect(new Set(vignette.topThree).size).toBe(3);
      for (const id of vignette.topThree) expect(diagnosisIds).toContain(id);
      expect(vignette.diagnoses.length).toBeGreaterThan(3);
      const leading = vignette.diagnoses.find((diagnosis) => diagnosis.id === vignette.topThree[0]);
      expect(leading?.mustNotMiss).toBe(true);

      expect(workupIds).toContain(vignette.firstLineWorkupId);
      expect(vignette.workup.length).toBeGreaterThanOrEqual(3);

      expect(vignette.pearls.length).toBeGreaterThan(0);
      expect(vignette.sourceIds.length).toBeGreaterThan(0);
      for (const sourceId of vignette.sourceIds) expect(REASONING_SOURCES[sourceId]).toBeDefined();
    },
  );

  it.each(VIGNETTES.map((vignette) => [vignette.id, vignette]))(
    "%s has English and German text everywhere",
    (_id, vignette) => {
      for (const text of bilingualTexts(vignette)) {
        expect(text.en.trim()).not.toBe("");
        expect(text.de.trim()).not.toBe("");
      }
    },
  );

  it.each(VIGNETTES.map((vignette) => [vignette.id, vignette]))(
    "%s marks every figure in its teaching text with [VERIFY]",
    (_id, vignette) => {
      const unmarked = teachingTexts(vignette).filter(hasUnmarkedFigure);
      expect(unmarked).toEqual([]);
    },
  );

  it("marks [VERIFY] in both languages together", () => {
    for (const vignette of VIGNETTES) {
      const pairs: Bilingual[] = [
        vignette.explanation,
        ...vignette.pearls,
        ...vignette.findings.map((finding) => finding.why),
        ...vignette.workup.flatMap((option) => [option.name, option.rationale]),
      ];
      for (const pair of pairs) {
        const count = (text: string) => text.split("[VERIFY]").length - 1;
        expect(count(pair.de), `${vignette.id}: ${pair.en}`).toBe(count(pair.en));
      }
    }
  });

  it("cites every listed source at least once, each with an https link", () => {
    const cited = new Set(VIGNETTES.flatMap((vignette) => vignette.sourceIds));
    for (const source of Object.values(REASONING_SOURCES)) {
      expect(cited.has(source.id as never), source.id).toBe(true);
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.accessed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
