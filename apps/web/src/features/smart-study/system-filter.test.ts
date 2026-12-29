import type { SmartQueueEntry } from "@medos/database";
import { describe, expect, it } from "vitest";

import {
  filterBySystem,
  isSystemFiltered,
  parseSystemFilter,
  systemFilterHref,
} from "./system-filter";

/* Smart Study narrowed to one heatmap cell: a course and an organ system. */

const entry = (slug: string, kind: "lecture" | "topic", label: string) =>
  ({ key: `${kind}:${label}`, kind, label, course: { slug } }) as SmartQueueEntry;

const queue = [
  entry("pharmacology", "topic", "Antiarrhythmics"),
  entry("pharmacology", "lecture", "Lecture 3: Asthma drugs"),
  entry("pharmacology", "lecture", "Lecture 4: Heart failure"),
  entry("pathology", "topic", "Myocarditis"),
  entry("pharmacology", "topic", "Pharmacokinetics"),
];

describe("parseSystemFilter", () => {
  it("reads the course and a known organ system", () => {
    expect(parseSystemFilter({ course: "pharmacology", system: "Cardiovascular" })).toEqual({
      course: "pharmacology",
      system: "Cardiovascular",
    });
    expect(
      parseSystemFilter({ course: ["pathology", "x"], system: "General and unclassified" }),
    ).toEqual({
      course: "pathology",
      system: "General and unclassified",
    });
  });

  it("ignores unknown systems, blanks and over-long values", () => {
    expect(parseSystemFilter({ system: "Cardio" })).toEqual({ course: null, system: null });
    expect(parseSystemFilter({ course: "  ", system: undefined })).toEqual({
      course: null,
      system: null,
    });
    expect(parseSystemFilter({ course: "x".repeat(201) }).course).toBeNull();
    expect(isSystemFiltered(parseSystemFilter({}))).toBe(false);
  });
});

describe("systemFilterHref", () => {
  it("round-trips through the URL", () => {
    const href = systemFilterHref({ course: "pharmacology", system: "Renal and urinary" });
    expect(href).toBe("/smart-study?course=pharmacology&system=Renal+and+urinary");
    const params = Object.fromEntries(new URL(href, "https://medos.test").searchParams);
    expect(parseSystemFilter(params)).toEqual({
      course: "pharmacology",
      system: "Renal and urinary",
    });
    expect(systemFilterHref()).toBe("/smart-study");
  });
});

describe("filterBySystem", () => {
  it("keeps the course's topics and lectures placed in that system, in order", () => {
    const kept = filterBySystem(queue, { course: "pharmacology", system: "Cardiovascular" });
    expect(kept.map((item) => item.label)).toEqual(["Antiarrhythmics", "Lecture 4: Heart failure"]);
  });

  it("filters by course or system alone, and passes everything without a filter", () => {
    expect(filterBySystem(queue, { course: "pathology", system: null })).toHaveLength(1);
    expect(
      filterBySystem(queue, { course: null, system: "General and unclassified" }).map(
        (item) => item.label,
      ),
    ).toEqual(["Pharmacokinetics"]);
    expect(filterBySystem(queue, { course: null, system: null })).toEqual(queue);
  });
});
