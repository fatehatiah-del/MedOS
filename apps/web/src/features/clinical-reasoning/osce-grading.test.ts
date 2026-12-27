import { describe, expect, it } from "vitest";

import { roundPercent, scoreStation } from "./osce-grading";
import { DOMAIN_LABELS, OSCE_STATIONS, type OsceStation, stationById } from "./osce-stations";
import { OSCE_PHASES } from "./osce-timer";
import { bi } from "./bilingual";

const t = bi("x", "x");
const station: OsceStation = {
  id: "fixture",
  title: t,
  brief: t,
  items: [
    { id: "a", phase: "history", domain: "history", weight: 3, label: t },
    { id: "b", phase: "history", domain: "communication", weight: 1, label: t },
    { id: "c", phase: "examination", domain: "examination", weight: 2, label: t },
    { id: "d", phase: "management", domain: "management", weight: 2, label: t },
  ],
};

describe("scoreStation", () => {
  it("weights each ticked item", () => {
    const score = scoreStation(station, ["a", "c"]);
    expect(score).toMatchObject({ earned: 5, possible: 8, percent: 62.5 });
  });

  it("breaks the score down by domain and by phase, leaving out empty parts", () => {
    const score = scoreStation(station, ["a", "d"]);
    expect(score.byDomain.map((part) => [part.key, part.earned, part.possible])).toEqual([
      ["communication", 0, 1],
      ["history", 3, 3],
      ["examination", 0, 2],
      ["management", 2, 2],
    ]);
    expect(score.byPhase.map((part) => [part.key, part.percent])).toEqual([
      ["history", 75],
      ["examination", 0],
      ["management", 100],
    ]);
  });

  it("ignores ids that are not on the station", () => {
    expect(scoreStation(station, ["zzz"]).earned).toBe(0);
  });
});

describe("roundPercent", () => {
  it("rounds to one decimal and handles an empty total", () => {
    expect(roundPercent(1, 3)).toBe(33.3);
    expect(roundPercent(0, 0)).toBe(0);
  });
});

describe("the sample stations", () => {
  it("has four stations with unique ids", () => {
    expect(OSCE_STATIONS).toHaveLength(4);
    const ids = OSCE_STATIONS.map((item) => item.id);
    expect(new Set(ids).size).toBe(4);
    for (const id of ids) expect(stationById(id)?.id).toBe(id);
  });

  it.each(OSCE_STATIONS.map((item) => [item.id, item]))(
    "%s covers every phase with valid, bilingual items",
    (_id, item) => {
      const itemIds = item.items.map((entry) => entry.id);
      expect(new Set(itemIds).size).toBe(itemIds.length);
      for (const phase of OSCE_PHASES) {
        expect(item.items.some((entry) => entry.phase === phase.id)).toBe(true);
      }
      for (const entry of item.items) {
        expect([1, 2, 3]).toContain(entry.weight);
        expect(DOMAIN_LABELS[entry.domain]).toBeDefined();
        expect(entry.label.en.trim()).not.toBe("");
        expect(entry.label.de.trim()).not.toBe("");
      }
      expect(item.title.de.trim()).not.toBe("");
      expect(item.brief.de.trim()).not.toBe("");
      expect(scoreStation(item, itemIds).percent).toBe(100);
    },
  );
});
