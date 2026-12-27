import { describe, expect, it } from "vitest";

import { type ForecastCard, newSchedule, review, reviewForecast } from "./index";

const DAY = 86_400_000;
const now = new Date("2026-12-24T10:00:00Z");
const midnight = new Date("2026-12-23T23:00:00Z"); // 00:00 in Berlin
const dayStarts = Array.from({ length: 8 }, (_, i) => new Date(midnight.getTime() + i * DAY));

function learnt(due: Date, stability = 10, lastReview = new Date(now.getTime() - 5 * DAY)) {
  return { due, stability, lastReview, state: "review" } satisfies ForecastCard;
}

describe("review forecast", () => {
  it("counts overdue, per-day, later and new cards separately", () => {
    const cards: ForecastCard[] = [
      learnt(new Date(now.getTime() - 2 * DAY)), // overdue
      learnt(now), // due exactly now: overdue
      learnt(new Date(now.getTime() + 3_600_000)), // later today
      learnt(new Date(dayStarts[1]!.getTime())), // tomorrow, first instant
      learnt(new Date(dayStarts[6]!.getTime() + 1)), // day 6
      learnt(new Date(dayStarts[7]!.getTime())), // after the window
      newSchedule(now),
    ];
    const forecast = reviewForecast(cards, { now, dayStarts });
    expect(forecast.overdue).toBe(2);
    expect(forecast.days.map((day) => day.due)).toEqual([1, 1, 0, 0, 0, 0, 1]);
    expect(forecast.days[0]!.start).toEqual(dayStarts[0]);
    expect(forecast.later).toBe(1);
    expect(forecast.fresh).toBe(1);
  });

  it("follows the caller's day boundaries, so a 23-hour day is one day", () => {
    const starts = [
      new Date("2027-03-27T23:00:00Z"),
      new Date("2027-03-28T22:00:00Z"), // after the switch to summer time
      new Date("2027-03-29T22:00:00Z"),
    ];
    const at = new Date("2027-03-28T01:00:00Z");
    const forecast = reviewForecast([learnt(new Date("2027-03-28T22:30:00Z"))], {
      now: at,
      dayStarts: starts,
    });
    expect(forecast.days.map((day) => day.due)).toEqual([0, 1]);
  });

  it("reports mean recall and the cards below the desired retention", () => {
    const fresh = learnt(new Date(now.getTime() + DAY), 10, now); // just reviewed: recall 1
    const faded = learnt(new Date(now.getTime() - DAY), 10, new Date(now.getTime() - 30 * DAY));
    const forecast = reviewForecast([fresh, faded], { now, dayStarts });
    expect(forecast.averageRetrievability).toBeGreaterThan(0.5);
    expect(forecast.averageRetrievability).toBeLessThan(1);
    expect(forecast.belowTarget).toBe(1);
    expect(
      reviewForecast([fresh, faded], { now, dayStarts, desiredRetention: 0.7 }).belowTarget,
    ).toBe(reviewForecast([faded], { now, dayStarts, desiredRetention: 0.7 }).belowTarget);
  });

  it("has no recall to report without learnt cards, and works with real schedules", () => {
    expect(reviewForecast([], { now, dayStarts }).averageRetrievability).toBeNull();
    const card = review(newSchedule(now), "good", now);
    const forecast = reviewForecast([card], { now, dayStarts });
    expect(forecast.overdue + forecast.later + forecast.days.reduce((s, d) => s + d.due, 0)).toBe(
      1,
    );
  });

  it("rejects days out of order", () => {
    expect(() => reviewForecast([], { now, dayStarts: [dayStarts[1]!, dayStarts[0]!] })).toThrow(
      RangeError,
    );
  });
});
