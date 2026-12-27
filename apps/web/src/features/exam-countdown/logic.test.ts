import type { IsoDate } from "@medos/shared";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_PLANNER_SETTINGS,
  type ExamEntry,
  coverageTarget,
  dayLoad,
  examPacing,
  loadForecast,
  normalizeExam,
  sortExams,
} from "./logic";

// Monday 4 January 2027; the Fall 2026 final exam period starts on Monday 18 January.
const TODAY: IsoDate = "2027-01-04";

const exam = (overrides: Partial<ExamEntry> = {}): ExamEntry => ({
  id: "pharm",
  title: "Pharmacology I final",
  courseId: "pharmacology",
  date: "2027-01-18",
  topicsTotal: 24,
  topicsCovered: 0,
  newCards: 300,
  dueReviews: 70,
  ...overrides,
});

describe("examPacing", () => {
  it("spreads the work over the days before the review-only buffer", () => {
    const pacing = examPacing(exam(), TODAY);
    expect(pacing.phase).toBe("upcoming");
    expect(pacing.daysLeft).toBe(14);
    expect(pacing.bufferDays).toBe(2);
    expect(pacing.learningDays).toBe(12);
    expect(pacing.topicsPerDay).toBe(2);
    expect(pacing.newCardsPerDay).toBe(25);
    expect(pacing.reviewsPerDay).toBe(5);
    // 2 × 60 + 25 × 1 + 5 × 0.25 = 146.25
    expect(pacing.minutesPerLearningDay).toBe(146);
    expect(pacing.minutesPerReviewDay).toBe(1);
    expect(pacing.firstPassEnds).toBe("2027-01-15");
    expect(pacing.reviewStarts).toBe("2027-01-16");
    expect(pacing.coverage).toBe(0);
  });

  it("rounds daily targets up so the first pass always finishes in time", () => {
    const pacing = examPacing(exam({ topicsTotal: 25, newCards: 301 }), TODAY);
    expect(pacing.topicsPerDay).toBe(3);
    expect(pacing.newCardsPerDay).toBe(26);
    expect(pacing.firstPassEnds).toBe("2027-01-15");
  });

  it("ends the first pass early when the pace finishes the scope sooner", () => {
    const pacing = examPacing(exam({ topicsTotal: 5, newCards: 0 }), TODAY);
    expect(pacing.topicsPerDay).toBe(1);
    expect(pacing.firstPassEnds).toBe("2027-01-08");
  });

  it("subtracts topics already covered", () => {
    const pacing = examPacing(exam({ topicsCovered: 12 }), TODAY);
    expect(pacing.topicsLeft).toBe(12);
    expect(pacing.topicsPerDay).toBe(1);
    expect(pacing.coverage).toBe(0.5);
  });

  it("always keeps at least one learning day", () => {
    const tomorrow = examPacing(exam({ date: "2027-01-05" }), TODAY);
    expect(tomorrow.bufferDays).toBe(0);
    expect(tomorrow.learningDays).toBe(1);
    expect(tomorrow.topicsPerDay).toBe(24);
    expect(tomorrow.reviewStarts).toBeNull();
    const twoDays = examPacing(exam({ date: "2027-01-06" }), TODAY, {
      ...DEFAULT_PLANNER_SETTINGS,
      bufferDays: 5,
    });
    expect(twoDays.bufferDays).toBe(1);
    expect(twoDays.learningDays).toBe(1);
  });

  it("plans nothing on the exam day or after it", () => {
    expect(examPacing(exam({ date: TODAY }), TODAY).phase).toBe("exam-day");
    const past = examPacing(exam({ date: "2027-01-01" }), TODAY);
    expect(past.phase).toBe("past");
    expect(past.topicsPerDay).toBe(0);
    expect(past.firstPassEnds).toBeNull();
  });

  it("uses the user's own pace for the time estimate", () => {
    const pacing = examPacing(exam(), TODAY, {
      ...DEFAULT_PLANNER_SETTINGS,
      minutesPerTopic: 30,
      minutesPerNewCard: 0.5,
      minutesPerReview: 1,
    });
    // 2 × 30 + 25 × 0.5 + 5 × 1 = 77.5, rounded to whole minutes.
    expect(pacing.minutesPerLearningDay).toBe(78);
  });

  it("says nothing is left to learn when scope and cards are done", () => {
    const pacing = examPacing(exam({ topicsCovered: 24, newCards: 0 }), TODAY);
    expect(pacing.firstPassEnds).toBeNull();
    expect(pacing.topicsPerDay).toBe(0);
    expect(pacing.coverage).toBe(1);
  });
});

describe("coverageTarget", () => {
  it("adds the daily target for each learning day up to the date", () => {
    const pacing = examPacing(exam({ topicsCovered: 2 }), TODAY);
    expect(coverageTarget(pacing, TODAY, TODAY)).toBe(4);
    expect(coverageTarget(pacing, TODAY, "2027-01-06")).toBe(8);
    expect(coverageTarget(pacing, TODAY, "2027-01-17")).toBe(24);
    expect(coverageTarget(pacing, TODAY, "2027-01-03")).toBe(2);
  });
});

describe("dayLoad", () => {
  const microbiology = exam({
    id: "micro",
    title: "Microbiology I final",
    courseId: "microbiology",
    date: "2027-01-20",
    topicsTotal: 16,
    newCards: 0,
    dueReviews: 0,
  });

  it("adds every exam's targets for the day and compares with the time available", () => {
    const load = dayLoad([exam(), microbiology], TODAY, TODAY);
    expect(load.items.map((item) => item.examId)).toEqual(["pharm", "micro"]);
    // micro: 16 topics over 16 − 2 = 14 learning days → 2 per day.
    expect(load.items[1]).toMatchObject({ topics: 2, newCards: 0, reviews: 0, minutes: 120 });
    expect(load.minutes).toBe(146 + 120);
    expect(load.availableMinutes).toBe(150);
    expect(load.overBy).toBe(116);
  });

  it("drops new material in the review-only days and stops on exam day", () => {
    const reviewDay = dayLoad([exam()], TODAY, "2027-01-16");
    expect(reviewDay.items[0]).toMatchObject({
      phase: "review",
      topics: 0,
      newCards: 0,
      reviews: 5,
    });
    expect(reviewDay.availableMinutes).toBe(240);
    expect(dayLoad([exam()], TODAY, "2027-01-18").items).toEqual([]);
  });

  it("skips past exams and days before today", () => {
    expect(dayLoad([exam({ date: "2027-01-01" })], TODAY, TODAY).items).toEqual([]);
    expect(dayLoad([exam()], TODAY, "2027-01-03").items).toEqual([]);
  });

  it("forecasts consecutive days", () => {
    const days = loadForecast([exam()], TODAY, 7);
    expect(days.map((day) => day.date)).toEqual([
      "2027-01-04",
      "2027-01-05",
      "2027-01-06",
      "2027-01-07",
      "2027-01-08",
      "2027-01-09",
      "2027-01-10",
    ]);
    expect(days[5]?.availableMinutes).toBe(240);
  });
});

describe("normalizeExam and sortExams", () => {
  it("clamps counts to whole, non-negative numbers with covered ≤ total", () => {
    expect(
      normalizeExam(
        exam({
          title: "  Path  ",
          topicsTotal: 10.7,
          topicsCovered: 40,
          newCards: -3,
          dueReviews: Number.NaN,
        }),
      ),
    ).toMatchObject({
      title: "Path",
      topicsTotal: 10,
      topicsCovered: 10,
      newCards: 0,
      dueReviews: 0,
    });
  });

  it("puts upcoming exams first by date, then past ones, most recent first", () => {
    const sorted = sortExams(
      [
        exam({ id: "late", date: "2027-01-29" }),
        exam({ id: "old", date: "2026-11-12" }),
        exam({ id: "soon", date: "2027-01-18" }),
        exam({ id: "recent", date: "2026-11-18" }),
      ],
      TODAY,
    );
    expect(sorted.map((item) => item.id)).toEqual(["soon", "late", "recent", "old"]);
  });
});
