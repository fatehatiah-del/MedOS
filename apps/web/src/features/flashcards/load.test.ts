// @vitest-environment node
import type { Flashcard, UserScope } from "@medos/database";
import { newSchedule, review } from "@medos/fsrs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { courseBySlug, deckHref, reviewHref, sourceHrefs, toDeckCard, toReviewCard } =
  await import("./load");

const now = new Date("2026-11-02T09:00:00Z");

function card(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: "card-1",
    userId: "user-1",
    deckId: "deck-1",
    front: "First-line drug for absence seizures?",
    back: "Ethosuximide",
    origin: "manual",
    sourceResourceId: null,
    sourceSectionId: null,
    sourceUnitPath: null,
    sourceStart: null,
    sourceEnd: null,
    sourceQuote: null,
    ...newSchedule(now),
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  } as Flashcard;
}

describe("flashcard addresses", () => {
  it("builds deck and review addresses, with an optional deck filter", () => {
    expect(deckHref("pharmacology", "d-1")).toBe("/flashcards/pharmacology/decks/d-1");
    expect(reviewHref("pharmacology")).toBe("/flashcards/pharmacology/review");
    expect(reviewHref("pharmacology", "d-1")).toBe("/flashcards/pharmacology/review?deck=d-1");
  });
});

describe("courseBySlug", () => {
  it("looks up only well-formed slugs", async () => {
    const getBySlug = vi.fn(async () => ({ id: "c-1" }));
    const scope = { courses: { getBySlug } } as unknown as UserScope;
    expect(await courseBySlug(scope, "sem-1", "public-health")).toEqual({ id: "c-1" });
    for (const bad of ["", "Public-Health", "../x", "a--b", "-a", "a-", "a b"]) {
      expect(await courseBySlug(scope, "sem-1", bad)).toBeNull();
    }
    expect(getBySlug).toHaveBeenCalledOnce();
    expect(getBySlug).toHaveBeenCalledWith("sem-1", "public-health");
  });
});

describe("sourceHrefs", () => {
  it("links Study Guide cards to their passage and looks each guide up once", async () => {
    const get = vi.fn(async (id: string) =>
      id === "sg-1" ? { lectureId: "lec-1" } : id === "sg-orphan" ? { lectureId: null } : null,
    );
    const scope = { resources: { get } } as unknown as UserScope;
    const cards = [
      card({ id: "a", sourceResourceId: "sg-1", sourceSectionId: "s-2" }),
      card({ id: "b", sourceResourceId: "sg-1", sourceSectionId: null }),
      card({ id: "c", sourceResourceId: "sg-gone" }),
      card({ id: "d", sourceResourceId: "sg-orphan" }),
      card({ id: "e" }),
    ];
    const hrefs = await sourceHrefs(scope, "pharmacology", cards);
    expect(Object.fromEntries(hrefs)).toEqual({
      a: "/courses/pharmacology/lectures/lec-1/study-guide/sg-1#s-2",
      b: "/courses/pharmacology/lectures/lec-1/study-guide/sg-1",
    });
    expect(get.mock.calls.map(([id]) => id)).toEqual(["sg-1", "sg-gone", "sg-orphan"]);
  });
});

describe("toDeckCard", () => {
  it("labels new, due and scheduled cards", () => {
    expect(toDeckCard(card(), now, undefined).dueLabel).toBe("New");

    const learned = card({ ...review(newSchedule(now), "good", now) });
    expect(learned.state).not.toBe("new");
    expect(toDeckCard({ ...learned, due: now }, now, undefined).dueLabel).toBe("Due now");
    expect(
      toDeckCard({ ...learned, due: new Date(now.getTime() - 1) }, now, undefined).dueLabel,
    ).toBe("Due now");
    expect(
      toDeckCard({ ...learned, due: new Date(now.getTime() + 3 * 86_400_000) }, now, undefined)
        .dueLabel,
    ).toBe("Due in 3 d");
  });

  it("shows a source only when the card has both a link and a quote", () => {
    const quoted = card({ origin: "study-guide", sourceQuote: "Blocks T-type Ca channels" });
    expect(toDeckCard(quoted, now, "/x").source).toEqual({
      href: "/x",
      quote: "Blocks T-type Ca channels",
    });
    expect(toDeckCard(quoted, now, undefined).source).toBeNull();
    expect(toDeckCard(card(), now, "/x").source).toBeNull();
  });
});

describe("toReviewCard", () => {
  it("gives an interval label for every rating, growing from again to easy", () => {
    const reviewed = toReviewCard(card({ ...review(newSchedule(now), "good", now) }), now, "/x");
    expect(Object.keys(reviewed.intervals)).toEqual(["again", "hard", "good", "easy"]);
    for (const label of Object.values(reviewed.intervals)) {
      expect(label).toMatch(/^\d+(\.\d)? (min|h|d|mo|y)$/);
    }
    expect(reviewed.source).toEqual({ href: "/x" });
    expect(toReviewCard(card(), now, undefined).source).toBeNull();
  });
});
