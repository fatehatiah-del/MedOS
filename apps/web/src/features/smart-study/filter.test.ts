// @vitest-environment node
import type { SmartQueueEntry } from "@medos/database";
import { describe, expect, it } from "vitest";

import {
  NO_FILTER,
  filterLabel,
  filterQueue,
  isFiltered,
  matchesFilter,
  normalTopic,
  parseSmartStudyFilter,
  smartStudyHref,
} from "./filter";

const pharm = {
  id: "c1",
  slug: "pharmacology",
  name: "Pharmacology I",
  shortName: "Pharm",
  colorToken: null,
};
const anat = { id: "c2", slug: "anatomy", name: "Anatomy", shortName: "Anat", colorToken: null };

const entry = (overrides: Partial<SmartQueueEntry>): SmartQueueEntry =>
  ({
    key: "lecture:l1",
    kind: "lecture",
    label: "Lecture 1: Receptors",
    courseId: pharm.id,
    lectureId: "l1",
    priority: 10,
    reasons: [{ signal: "overdue-cards", text: "2 flashcards overdue" }],
    action: "review-cards",
    course: pharm,
    lecture: { id: "l1", number: 1, title: "Receptors", weekNumber: 1 },
    ...overrides,
  }) as SmartQueueEntry;

const queue = [
  entry({}),
  entry({
    key: "topic:c1|beta blockers",
    kind: "topic",
    label: "Beta  Blockers",
    action: "practise-mcq",
  }),
  entry({
    key: "topic:c1|diuretics",
    kind: "topic",
    label: "Diuretics",
    lectureId: null,
    lecture: null,
    action: "practise-mcq",
  }),
  entry({
    key: "lecture:l9",
    courseId: anat.id,
    course: anat,
    lectureId: "l9",
    label: "Lecture 9: Brachial plexus",
    lecture: { id: "l9", number: 9, title: "Brachial plexus", weekNumber: 3 },
  }),
];

describe("smartStudyHref", () => {
  it("puts the filter in the search params, encoded", () => {
    expect(smartStudyHref()).toBe("/smart-study");
    expect(smartStudyHref({ course: "pharmacology", topic: "Beta blockers & ACE" })).toBe(
      "/smart-study?course=pharmacology&topic=Beta+blockers+%26+ACE",
    );
    expect(smartStudyHref({ course: "anatomy", lecture: "l9", topic: "  " })).toBe(
      "/smart-study?course=anatomy&lecture=l9",
    );
  });

  it("round-trips through parseSmartStudyFilter", () => {
    const href = smartStudyHref({ course: "pharmacology", topic: "Beta blockers & ACE" });
    const params = Object.fromEntries(new URL(href, "http://medos.test").searchParams);
    expect(parseSmartStudyFilter(params)).toEqual({
      course: "pharmacology",
      topic: "Beta blockers & ACE",
      lecture: null,
    });
  });
});

describe("parseSmartStudyFilter", () => {
  it("reads the first value of each param and ignores blanks and others", () => {
    expect(parseSmartStudyFilter({ course: ["anatomy", "x"], topic: " ", other: "y" })).toEqual({
      course: "anatomy",
      topic: null,
      lecture: null,
    });
    expect(parseSmartStudyFilter({})).toEqual(NO_FILTER);
  });

  it("ignores values too long to be a slug, topic or id", () => {
    expect(parseSmartStudyFilter({ topic: "x".repeat(201) }).topic).toBeNull();
  });
});

describe("filterQueue", () => {
  it("keeps the whole queue without a filter", () => {
    expect(isFiltered(NO_FILTER)).toBe(false);
    expect(filterQueue(queue, NO_FILTER)).toEqual(queue);
  });

  it("narrows to a course", () => {
    const found = filterQueue(queue, { ...NO_FILTER, course: "anatomy" });
    expect(found.map((e) => e.key)).toEqual(["lecture:l9"]);
  });

  it("narrows to a topic, ignoring case and spacing", () => {
    const filter = { ...NO_FILTER, course: "pharmacology", topic: "beta blockers" };
    expect(filterQueue(queue, filter).map((e) => e.key)).toEqual(["topic:c1|beta blockers"]);
    expect(normalTopic("  Beta \n Blockers ")).toBe("beta blockers");
  });

  it("narrows to a lecture: its own entry and topics drawn only from it", () => {
    const filter = { ...NO_FILTER, course: "pharmacology", lecture: "l1" };
    expect(filterQueue(queue, filter).map((e) => e.key)).toEqual([
      "lecture:l1",
      "topic:c1|beta blockers",
    ]);
  });

  it("requires every part to hold", () => {
    expect(matchesFilter(queue[3]!, { ...NO_FILTER, course: "pharmacology", lecture: "l9" })).toBe(
      false,
    );
    expect(filterQueue(queue, { ...NO_FILTER, course: "unknown" })).toEqual([]);
  });
});

describe("filterLabel", () => {
  const courses = [pharm, anat];

  it("names the course by short name and the lecture by title", () => {
    const filter = { ...NO_FILTER, course: "anatomy", lecture: "l9" };
    expect(filterLabel(filter, courses, filterQueue(queue, filter))).toBe(
      "Anat · Lecture 9: Brachial plexus",
    );
  });

  it("falls back to the URL's values when nothing matches", () => {
    expect(filterLabel({ course: "gone", topic: "Shock", lecture: null }, courses, [])).toBe(
      "gone · Shock",
    );
    expect(filterLabel({ ...NO_FILTER, lecture: "l7" }, courses, [])).toBe("One lecture");
  });
});
