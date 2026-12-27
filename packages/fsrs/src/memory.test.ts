import { default_w, forgetting_curve } from "ts-fsrs";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_DECAY,
  DEFAULT_RETENTION,
  FSRS5_DECAY,
  RETENTION_RANGE,
  curveFactor,
  forgettingCurve,
  intervalForRetention,
  isValidRetention,
  memoryState,
  newSchedule,
  normaliseRetention,
  previewDue,
  retrievability,
  review,
} from "./index";

const start = new Date("2026-10-05T09:00:00Z");
const DAY = 86_400_000;
const days = (n: number) => new Date(start.getTime() + n * DAY);

describe("forgetting curve", () => {
  it("recalls 90 % at t = S for any decay, and 100 % right after a review", () => {
    for (const decay of [FSRS5_DECAY, DEFAULT_DECAY, 0.2]) {
      expect(forgettingCurve(12, 12, decay)).toBeCloseTo(0.9, 12);
      expect(forgettingCurve(0, 12, decay)).toBe(1);
    }
  });

  it("uses F = 19/81 for FSRS-4.5 and FSRS-5", () => {
    expect(curveFactor(FSRS5_DECAY)).toBeCloseTo(19 / 81, 12);
  });

  it("matches ts-fsrs's own forgetting curve for the parameters MedOS schedules with", () => {
    for (const [t, s] of [
      [1, 3],
      [10, 4.5],
      [40, 22],
      [365, 90],
    ] as const) {
      expect(forgettingCurve(t, s)).toBeCloseTo(forgetting_curve(default_w, t, s), 6);
    }
  });

  it("falls monotonically with time and treats negative time as no time", () => {
    const values = [0, 1, 5, 30, 300].map((t) => forgettingCurve(t, 10));
    for (let i = 1; i < values.length; i++) expect(values[i]).toBeLessThan(values[i - 1]!);
    expect(forgettingCurve(-3, 10)).toBe(1);
  });

  it("gives no recall for a card without stability", () => {
    expect(forgettingCurve(1, 0)).toBe(0);
    expect(intervalForRetention(0, 0.9)).toBe(0);
  });
});

describe("interval for a desired retention", () => {
  it("is the stability itself at 90 %, and inverts the curve at other targets", () => {
    expect(intervalForRetention(17, 0.9)).toBeCloseTo(17, 10);
    for (const r of [0.75, 0.85, 0.95]) {
      const t = intervalForRetention(17, r);
      expect(forgettingCurve(t, 17)).toBeCloseTo(r, 10);
    }
  });

  it("is longer for a lower target and shorter for a higher one", () => {
    expect(intervalForRetention(10, 0.8)).toBeGreaterThan(intervalForRetention(10, 0.9));
    expect(intervalForRetention(10, 0.95)).toBeLessThan(intervalForRetention(10, 0.9));
  });
});

describe("desired retention", () => {
  it("accepts only the stated range", () => {
    expect(isValidRetention(RETENTION_RANGE.min)).toBe(true);
    expect(isValidRetention(RETENTION_RANGE.max)).toBe(true);
    for (const bad of [0.69, 0.98, Number.NaN, "0.9", null, undefined]) {
      expect(isValidRetention(bad)).toBe(false);
    }
  });

  it("normalises missing, out-of-range and fractional values", () => {
    expect(normaliseRetention()).toBe(DEFAULT_RETENTION);
    expect(normaliseRetention(null)).toBe(DEFAULT_RETENTION);
    expect(normaliseRetention(Number.NaN)).toBe(DEFAULT_RETENTION);
    expect(normaliseRetention(0.5)).toBe(RETENTION_RANGE.min);
    expect(normaliseRetention(0.999)).toBe(RETENTION_RANGE.max);
    expect(normaliseRetention(0.8549)).toBe(0.85);
  });
});

describe("scheduling with a desired retention", () => {
  const learnt = () => {
    let card = review(newSchedule(start), "good", start);
    card = review(card, "good", card.due);
    return review(card, "good", card.due);
  };

  it("keeps the old behaviour when no retention is given", () => {
    const card = learnt();
    const now = card.due;
    expect(review(card, "good", now)).toEqual(review(card, "good", now, { desiredRetention: 0.9 }));
    expect(previewDue(card, now)).toEqual(previewDue(card, now, { desiredRetention: null }));
  });

  it("spaces reviews further apart for a lower target and closer for a higher one", () => {
    const card = learnt();
    const now = card.due;
    const at = (desiredRetention: number) =>
      review(card, "good", now, { desiredRetention }).due.getTime();
    expect(at(0.8)).toBeGreaterThan(at(0.9));
    expect(at(0.95)).toBeLessThan(at(0.9));
    expect(previewDue(card, now, { desiredRetention: 0.8 }).good.getTime()).toBe(at(0.8));
  });

  it("does not change stability or difficulty, only when the card is next due", () => {
    const card = learnt();
    const now = card.due;
    const low = review(card, "good", now, { desiredRetention: 0.8 });
    const high = review(card, "good", now, { desiredRetention: 0.95 });
    expect(low.stability).toBeCloseTo(high.stability, 10);
    expect(low.difficulty).toBeCloseTo(high.difficulty, 10);
  });

  it("is deterministic for the same history and target", () => {
    const card = learnt();
    expect(review(card, "hard", card.due, { desiredRetention: 0.85 })).toEqual(
      review(card, "hard", card.due, { desiredRetention: 0.85 }),
    );
  });
});

describe("memory state", () => {
  it("has no recall for a new card", () => {
    const state = memoryState(newSchedule(start), start);
    expect(state).toMatchObject({
      retrievability: null,
      elapsedDays: null,
      intervalAtRetention: null,
    });
    expect(state.daysUntilDue).toBe(0);
  });

  it("agrees with the scheduler's retrievability and reports overdue days", () => {
    const card = review(newSchedule(start), "good", start);
    const later = days(30);
    const state = memoryState(card, later);
    expect(state.elapsedDays).toBeCloseTo(30, 10);
    expect(state.daysUntilDue).toBeLessThan(0);
    expect(state.retrievability).toBeCloseTo(retrievability(card, later)!, 2);
    expect(state.intervalAtRetention).toBeCloseTo(card.stability, 8);
    expect(memoryState(card, later, { desiredRetention: 0.8 }).intervalAtRetention).toBeGreaterThan(
      card.stability,
    );
  });
});
