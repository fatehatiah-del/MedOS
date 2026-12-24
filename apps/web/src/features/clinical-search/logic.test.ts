import type { CatalogueItem } from "@medos/database";
import { CLINICAL_SYSTEMS } from "@medos/study-engine";
import { describe, expect, it } from "vitest";

import { SYSTEM_LABELS, excerpt, toSearchItems } from "./logic";

const course = {
  slug: "pharmacology",
  name: "Pharmacology I",
  shortName: "Pharma",
  colorToken: null,
};
const lecture = { id: "l1", number: 3, title: "Receptors", weekNumber: 2 };

function entry(overrides: Partial<CatalogueItem>): CatalogueItem {
  return {
    id: "x",
    kind: "mcq",
    title: "T",
    text: "",
    courseId: "c1",
    lectureId: "l1",
    organSystems: [],
    languages: [],
    difficulty: null,
    mastery: null,
    bookmarked: false,
    course,
    lecture,
    target: { kind: "mcq", resourceId: "r1" },
    ...overrides,
  };
}

describe("toSearchItems", () => {
  it("gives each item its address and source, and drops the raw target", () => {
    const [mcq, section, card] = toSearchItems([
      entry({}),
      entry({
        kind: "study-guide",
        target: {
          kind: "study-guide",
          resourceId: "sg",
          sectionId: "2-asthma",
          annotationId: null,
        },
      }),
      entry({ kind: "flashcard", lecture: null, target: { kind: "flashcard", deckId: "d1" } }),
    ]);
    expect(mcq).toMatchObject({
      href: "/courses/pharmacology/lectures/l1/mcq/r1",
      context: "Pharma · Week 2 · L3 Receptors",
    });
    expect(mcq).not.toHaveProperty("target");
    expect(section!.href).toBe("/courses/pharmacology/lectures/l1/study-guide/sg#2-asthma");
    expect(card).toMatchObject({ href: "/flashcards/pharmacology/decks/d1", context: "Pharma" });
  });
});

describe("labels and excerpts", () => {
  it("labels every organ system and the unclassified bucket", () => {
    for (const system of CLINICAL_SYSTEMS) expect(SYSTEM_LABELS[system.id]).toBe(system.label);
    expect(SYSTEM_LABELS.unclassified).toBe("No organ system");
  });

  it("shows text around the first matched word, or the start", () => {
    const text = `${"filler ".repeat(30)}beta blockers reduce mortality ${"tail ".repeat(40)}`;
    expect(excerpt(text, ["beta"])).toMatch(/^….*beta blockers reduce mortality.*…$/);
    expect(excerpt("Short text", [])).toBe("Short text");
    expect(excerpt("Short text", ["absent"])).toBe("Short text");
  });
});
