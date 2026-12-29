import type { IsoDate } from "@medos/shared";
import { describe, expect, it } from "vitest";

import {
  MAX_DAY_MINUTES,
  STUDY_CALENDAR_WEEKS,
  minuteLevel,
  minutesPerDay,
  studyCalendar,
} from "./study-calendar";

/* The study streak calendar: minute bands, the twelve-week grid and streak math. */

const days = (entries: Record<string, number>) => minutesPerDay(Object.entries(entries));

describe("minuteLevel", () => {
  it("uses the fixed minute bands", () => {
    expect([0, 1, 29, 30, 59, 60, 119, 120, 600].map(minuteLevel)).toEqual([
      0, 1, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });

  it("treats less than a minute as no study", () => {
    expect(minuteLevel(0.5)).toBe(0);
    expect(minuteLevel(-10)).toBe(0);
  });
});

describe("minutesPerDay", () => {
  it("adds entries for the same day and keeps whole minutes", () => {
    const result = minutesPerDay([
      ["2026-12-01", 20.9],
      ["2026-12-01", 15],
      ["2026-12-02", 5],
    ]);
    expect(result.get("2026-12-01")).toBe(35);
    expect(result.get("2026-12-02")).toBe(5);
  });

  it("drops invalid dates and minutes that are not positive numbers", () => {
    const result = minutesPerDay([
      ["2026-02-31", 30],
      ["yesterday", 30],
      ["2026-12-03", 0],
      ["2026-12-04", -5],
      ["2026-12-05", Number.NaN],
      ["2026-12-06", Number.POSITIVE_INFINITY],
    ]);
    expect(result.size).toBe(0);
  });

  it("caps a day at 24 hours", () => {
    expect(
      minutesPerDay([
        ["2026-12-01", 1000],
        ["2026-12-01", 1000],
      ]).get("2026-12-01"),
    ).toBe(MAX_DAY_MINUTES);
  });
});

describe("studyCalendar", () => {
  // 2026-12-29 is a Tuesday.
  const today: IsoDate = "2026-12-29";

  it("shows twelve whole weeks, Monday first, ending with the week of today", () => {
    const calendar = studyCalendar(new Map(), today);
    expect(calendar.weeks).toHaveLength(STUDY_CALENDAR_WEEKS);
    expect(calendar.weeks.every((week) => week.length === 7)).toBe(true);
    expect(calendar.from).toBe("2026-10-12"); // a Monday, 11 weeks before 2026-12-28
    expect(calendar.to).toBe("2027-01-03"); // the Sunday of this week
    expect(calendar.weeks.at(-1)![0]!.date).toBe("2026-12-28");
  });

  it("marks today and the days after it", () => {
    const week = studyCalendar(new Map(), today).weeks.at(-1)!;
    expect(week.map((day) => day.today)).toEqual([false, true, false, false, false, false, false]);
    expect(week.map((day) => day.future)).toEqual([false, false, true, true, true, true, true]);
  });

  it("never counts minutes recorded for a future day", () => {
    const calendar = studyCalendar(days({ "2026-12-31": 90 }), today);
    const day = calendar.weeks.flat().find((entry) => entry.date === "2026-12-31")!;
    expect(day.minutes).toBe(0);
    expect(day.level).toBe(0);
    expect(calendar.totalMinutes).toBe(0);
    expect(calendar.streak).toEqual({ current: 0, best: 0, studiedToday: false });
  });

  it("totals minutes and study days in the window only", () => {
    const calendar = studyCalendar(
      days({ "2026-12-29": 45, "2026-12-01": 120, "2026-06-01": 300 }),
      today,
    );
    expect(calendar.totalMinutes).toBe(165);
    expect(calendar.activeDays).toBe(2);
    expect(calendar.peakMinutes).toBe(120);
  });

  it("counts the current streak through yesterday when today has no study yet", () => {
    const calendar = studyCalendar(
      days({ "2026-12-26": 10, "2026-12-27": 10, "2026-12-28": 10 }),
      today,
    );
    expect(calendar.streak).toEqual({ current: 3, best: 3, studiedToday: false });
  });

  it("includes today once there is a minute of study", () => {
    const calendar = studyCalendar(days({ "2026-12-28": 10, "2026-12-29": 1 }), today);
    expect(calendar.streak).toEqual({ current: 2, best: 2, studiedToday: true });
  });

  it("breaks the current streak after a day without study, keeping the longest", () => {
    const calendar = studyCalendar(
      days({
        "2026-12-01": 30,
        "2026-12-02": 30,
        "2026-12-03": 30,
        "2026-12-04": 30,
        "2026-12-27": 30,
      }),
      today,
    );
    expect(calendar.streak).toEqual({ current: 0, best: 4, studiedToday: false });
  });

  it("counts the longest streak beyond the twelve weeks shown", () => {
    const long: Record<string, number> = {};
    for (let day = 1; day <= 20; day += 1) long[`2026-03-${String(day).padStart(2, "0")}`] = 25;
    const calendar = studyCalendar(days(long), today);
    expect(calendar.activeDays).toBe(0);
    expect(calendar.streak.best).toBe(20);
  });

  it("crosses month and year ends", () => {
    const calendar = studyCalendar(
      days({ "2026-12-30": 5, "2026-12-31": 5, "2027-01-01": 5, "2027-01-02": 5 }),
      "2027-01-02",
    );
    expect(calendar.streak).toEqual({ current: 4, best: 4, studiedToday: true });
  });

  it("shows a shorter or longer window on request, within limits", () => {
    expect(studyCalendar(new Map(), today, 1).weeks).toHaveLength(1);
    expect(studyCalendar(new Map(), today, 0).weeks).toHaveLength(1);
    expect(studyCalendar(new Map(), today, 99).weeks).toHaveLength(53);
  });
});
