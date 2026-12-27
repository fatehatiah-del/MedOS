// @vitest-environment node
import { MAX_QUERY_LENGTH, type SearchResult, type UserScope } from "@medos/database";
import { describe, expect, it, vi } from "vitest";

import { hrefFor, search } from "./logic";

const course = {
  slug: "pharmacology",
  name: "Pharmacology I",
  shortName: "Pharma",
  colorToken: null,
};
const lecture = { id: "lec-1", number: 1, title: "Receptors", weekNumber: 2 };
const lectureBase = "/courses/pharmacology/lectures/lec-1";

function result(
  target: SearchResult["target"],
  overrides: Partial<SearchResult> = {},
): SearchResult {
  return {
    kind: "lecture",
    id: "item-1",
    title: "Receptors",
    snippet: null,
    course,
    lecture,
    target,
    ...overrides,
  };
}

describe("hrefFor", () => {
  it("opens courses and lectures by slug and id", () => {
    expect(hrefFor(result({ kind: "course" }))).toBe("/courses/pharmacology");
    expect(hrefFor(result({ kind: "lecture" }, { id: "lec-9" }))).toBe(
      "/courses/pharmacology/lectures/lec-9",
    );
  });

  it("opens a Study Guide at its annotation, else its section, else its top", () => {
    const target = { kind: "study-guide" as const, resourceId: "sg-1" };
    expect(hrefFor(result({ ...target, sectionId: "s1", annotationId: "a-7" }))).toBe(
      `${lectureBase}/study-guide/sg-1?annotation=a-7`,
    );
    expect(hrefFor(result({ ...target, sectionId: "big picture/1", annotationId: null }))).toBe(
      `${lectureBase}/study-guide/sg-1#big%20picture%2F1`,
    );
    expect(hrefFor(result({ ...target, sectionId: null, annotationId: null }))).toBe(
      `${lectureBase}/study-guide/sg-1`,
    );
  });

  it("opens the original lecture at its page, an MCQ, a question-bank item and a deck", () => {
    expect(hrefFor(result({ kind: "original-lecture", resourceId: "pdf-1", page: 12 }))).toBe(
      `${lectureBase}/original/pdf-1?page=12`,
    );
    expect(hrefFor(result({ kind: "mcq", resourceId: "q-1" }))).toBe(`${lectureBase}/mcq/q-1`);
    expect(hrefFor(result({ kind: "question-bank", resourceId: "qb-1", itemKey: "3" }))).toBe(
      `${lectureBase}/question-bank/qb-1?item=3`,
    );
    expect(hrefFor(result({ kind: "flashcard", deckId: "d-1" }))).toBe(
      "/flashcards/pharmacology/decks/d-1",
    );
  });

  it("still builds an address when the course or lecture is missing", () => {
    expect(
      hrefFor(result({ kind: "mcq", resourceId: "q-1" }, { course: null, lecture: null })),
    ).toBe("/courses//lectures//mcq/q-1");
  });
});

describe("search", () => {
  const scopeWith = (results: SearchResult[]) => {
    const query = vi.fn(async () => results);
    return { scope: { search: { query } } as unknown as UserScope, query };
  };

  it("returns the user's results with their addresses and without the raw target", async () => {
    const { scope, query } = scopeWith([result({ kind: "mcq", resourceId: "q-1" })]);
    const hits = await search(scope, { query: "beta blockers" });
    expect(query).toHaveBeenCalledWith("beta blockers");
    expect(hits).toEqual([
      expect.objectContaining({ id: "item-1", href: `${lectureBase}/mcq/q-1` }),
    ]);
    expect(hits[0]).not.toHaveProperty("target");
  });

  it("rejects input that is not a bounded query without touching the database", async () => {
    const { scope, query } = scopeWith([result({ kind: "course" })]);
    for (const bad of [null, "text", { query: 42 }, { query: "x".repeat(MAX_QUERY_LENGTH + 1) }]) {
      expect(await search(scope, bad)).toEqual([]);
    }
    expect(query).not.toHaveBeenCalled();
  });

  it("accepts a query at the length limit", async () => {
    const { scope, query } = scopeWith([]);
    await search(scope, { query: "x".repeat(MAX_QUERY_LENGTH) });
    expect(query).toHaveBeenCalledOnce();
  });
});
