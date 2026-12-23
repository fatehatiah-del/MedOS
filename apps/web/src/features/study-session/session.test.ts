// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { ReviewCard } from "@/features/flashcards/review-runner";

import { REQUEUE_WITHIN_MS, UNDO_DEPTH, initialSession, sessionReducer } from "./session";

const intervals = { again: "1 min", hard: "6 min", good: "10 min", easy: "4 d" };
const card = (id: string): ReviewCard => ({
  id,
  front: `Front ${id}`,
  back: "Back",
  intervals,
  source: null,
});
const NOW = Date.parse("2026-12-23T10:00:00Z");
const inDays = (days: number) => new Date(NOW + days * 86_400_000).toISOString();
const soon = new Date(NOW + REQUEUE_WITHIN_MS - 1).toISOString();

const rated = (reviewId: string, due = inDays(4), next = intervals) =>
  ({ type: "rated", rating: "good", reviewId, due, intervals: next, now: NOW }) as const;

describe("sessionReducer", () => {
  it("flips only a hidden card", () => {
    const start = initialSession([card("a")]);
    const flipped = sessionReducer(start, { type: "flip" });
    expect(flipped.shown).toBe(true);
    expect(sessionReducer(flipped, { type: "flip" })).toBe(flipped);
    expect(sessionReducer(initialSession([]), { type: "flip" }).shown).toBe(false);
  });

  it("moves on after a rating and keeps it for undo", () => {
    let state = sessionReducer(initialSession([card("a"), card("b")]), { type: "flip" });
    state = sessionReducer(state, rated("r1"));
    expect(state.queue.map((c) => c.id)).toEqual(["b"]);
    expect(state).toMatchObject({ shown: false, reviewed: 1 });
    expect(state.history).toEqual([
      { card: card("a"), reviewId: "r1", rating: "good", requeued: false },
    ]);
  });

  it("brings a card due again soon back at the end, with its new intervals", () => {
    const next = { ...intervals, good: "15 min" };
    const state = sessionReducer(initialSession([card("a"), card("b")]), rated("r1", soon, next));
    expect(state.queue.map((c) => c.id)).toEqual(["b", "a"]);
    expect(state.queue[1]!.intervals.good).toBe("15 min");
    expect(state.history[0]!.requeued).toBe(true);
  });

  it("undoes a rating: the card returns first, answer showing, with its old intervals", () => {
    let state = initialSession([card("a"), card("b")]);
    state = sessionReducer(state, rated("r1", soon, { ...intervals, good: "15 min" }));
    expect(state.queue.map((c) => c.id)).toEqual(["b", "a"]);
    state = sessionReducer(state, { type: "undone" });
    expect(state.queue.map((c) => c.id)).toEqual(["a", "b"]);
    expect(state.queue[0]!.intervals.good).toBe("10 min");
    expect(state).toMatchObject({ shown: true, reviewed: 0, history: [] });
  });

  it("undoes the last card of a session, back from the end screen", () => {
    let state = sessionReducer(initialSession([card("a")]), rated("r1"));
    expect(state.queue).toEqual([]);
    state = sessionReducer(state, { type: "undone" });
    expect(state.queue.map((c) => c.id)).toEqual(["a"]);
  });

  it("does nothing to undo with no ratings", () => {
    const state = initialSession([card("a")]);
    expect(sessionReducer(state, { type: "undone" })).toBe(state);
  });

  it("keeps only the most recent ratings for undo", () => {
    let state = initialSession(Array.from({ length: UNDO_DEPTH + 5 }, (_, i) => card(`c${i}`)));
    for (let i = 0; i < UNDO_DEPTH + 5; i += 1) state = sessionReducer(state, rated(`r${i}`));
    expect(state.history).toHaveLength(UNDO_DEPTH);
    expect(state.history[0]!.reviewId).toBe("r5");
  });

  it("flags and unflags the current card, remembering its front", () => {
    let state = initialSession([card("a"), card("b")]);
    state = sessionReducer(state, { type: "toggle-flag" });
    expect(state.flagged).toEqual(["a"]);
    expect(state.flaggedFronts).toEqual({ a: "Front a" });
    // The flag outlives the card leaving the queue.
    state = sessionReducer(state, rated("r1"));
    expect(state.flagged).toEqual(["a"]);
    state = sessionReducer(state, { type: "toggle-flag" });
    expect(state.flagged).toEqual(["a", "b"]);
    state = sessionReducer(state, { type: "toggle-flag" });
    expect(state.flagged).toEqual(["a"]);
    expect(state.flaggedFronts).toEqual({ a: "Front a" });
    expect(sessionReducer(initialSession([]), { type: "toggle-flag" }).flagged).toEqual([]);
  });

  it("opens and closes the help", () => {
    let state = initialSession([card("a")]);
    state = sessionReducer(state, { type: "toggle-help" });
    expect(state.helpOpen).toBe(true);
    state = sessionReducer(state, { type: "close-help" });
    expect(state.helpOpen).toBe(false);
    expect(sessionReducer(state, { type: "close-help" })).toBe(state);
  });
});
