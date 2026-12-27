import { describe, expect, it } from "vitest";

import {
  MASTERY_RULES,
  UNCLASSIFIED,
  accuracySummary,
  accuracyWithin,
  masteryBand,
  masteryBySystem,
  organSystemOf,
  percentOf,
  practiceStreak,
  reviewForecast,
  studyAnalytics,
} from "./analytics";

const ZONE = "Europe/Berlin";
const now = new Date("2026-12-23T10:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
const daysAgo = (days: number) => hoursAgo(days * 24);

describe("percentOf", () => {
  it("is null with nothing to measure and a whole percentage otherwise", () => {
    expect(percentOf(0, 0)).toBeNull();
    expect(percentOf(2, 3)).toBe(67);
    expect(percentOf(3, 3)).toBe(100);
  });
});

describe("accuracy", () => {
  const events = [
    { at: hoursAgo(1), success: true },
    { at: daysAgo(3), success: false },
    { at: daysAgo(10), success: true },
    { at: daysAgo(40), success: false },
    // A clock ahead of the server: not counted yet.
    { at: new Date(now.getTime() + 60_000), success: true },
  ];

  it("counts only events inside the window", () => {
    expect(accuracyWithin(events, now, 7)).toEqual({ total: 2, success: 1, share: 50 });
    expect(accuracyWithin(events, now, 30)).toEqual({ total: 3, success: 2, share: 67 });
    expect(accuracyWithin(events, now, null)).toEqual({ total: 4, success: 2, share: 50 });
  });

  it("is null, not zero, without events", () => {
    expect(accuracySummary([], now).last7).toEqual({ total: 0, success: 0, share: null });
  });

  it("leaves an event exactly at the window's start out", () => {
    expect(accuracyWithin([{ at: daysAgo(7), success: true }], now, 7).total).toBe(0);
  });
});

describe("practiceStreak", () => {
  it("counts consecutive campus days, keeping the streak alive before today's practice", () => {
    const streak = practiceStreak([daysAgo(1), daysAgo(2), daysAgo(2.1), daysAgo(5)], now, ZONE);
    expect(streak).toEqual({ current: 2, best: 2, studiedToday: false });
  });

  it("uses the campus day, not UTC", () => {
    // 23:30 UTC on Dec 22 is already Dec 23 in Frankfurt.
    const lateEvening = new Date("2026-12-22T23:30:00Z");
    expect(practiceStreak([lateEvening], now, ZONE).studiedToday).toBe(true);
  });

  it("is zero with no practice", () => {
    expect(practiceStreak([], now, ZONE).current).toBe(0);
  });
});

describe("reviewForecast", () => {
  it("puts cards already due into today and counts later days on the campus calendar", () => {
    const forecast = reviewForecast(
      [
        daysAgo(3),
        hoursAgo(1),
        new Date("2026-12-23T20:00:00Z"), // later today in Frankfurt
        new Date("2026-12-23T23:30:00Z"), // 00:30 on Dec 24 in Frankfurt
        new Date("2026-12-26T09:00:00Z"),
        new Date("2027-03-01T09:00:00Z"), // beyond the forecast
      ],
      now,
      { days: 7, timeZone: ZONE },
    );
    expect(forecast.dueNow).toBe(2);
    expect(forecast.days).toHaveLength(7);
    expect(forecast.days[0]).toEqual({ date: "2026-12-23", due: 3 });
    expect(forecast.days[1]).toEqual({ date: "2026-12-24", due: 1 });
    expect(forecast.days[3]).toEqual({ date: "2026-12-26", due: 1 });
    expect(forecast.days[6]!.date).toBe("2026-12-29");
    expect(forecast.total).toBe(5);
    expect(forecast.peak).toBe(3);
  });

  it("keeps the horizon between 1 and 60 days", () => {
    expect(reviewForecast([], now, { days: 0, timeZone: ZONE }).days).toHaveLength(1);
    expect(reviewForecast([], now, { days: 500, timeZone: ZONE }).days).toHaveLength(60);
    expect(reviewForecast([], now, { timeZone: ZONE }).days).toHaveLength(14);
  });

  it("has a peak of zero with nothing due", () => {
    expect(reviewForecast([], now, { timeZone: ZONE })).toMatchObject({ total: 0, peak: 0 });
  });
});

describe("organSystemOf", () => {
  it.each([
    ["Antiarrhythmic drugs", "Cardiovascular"],
    ["Heart failure", "Cardiovascular"],
    ["Asthma and COPD", "Respiratory"],
    ["Loop diuretics", "Renal and urinary"],
    ["Peptic ulcer disease", "Gastrointestinal and hepatobiliary"],
    ["Viral hepatitis", "Gastrointestinal and hepatobiliary"],
    ["Insulin and oral antidiabetics", "Endocrine and metabolic"],
    ["Cholinergic agonists", "Nervous system"],
    ["Iron-deficiency anaemia", "Blood and immune system"],
    ["Type I hypersensitivity", "Blood and immune system"],
    ["Osteoporosis", "Musculoskeletal and skin"],
    ["Oral contraceptives", "Reproductive"],
  ])("%s → %s", (topic, system) => {
    expect(organSystemOf(topic)).toBe(system);
  });

  it("matches keywords only at the start of a word", () => {
    // "testing" must not read as testes; "computer" must not read as uterus.
    expect(organSystemOf("Diagnostic testing")).toBe(UNCLASSIFIED);
    expect(organSystemOf("Computer-aided review")).toBe(UNCLASSIFIED);
  });

  it("leaves general topics unclassified", () => {
    expect(organSystemOf("Pharmacokinetics")).toBe(UNCLASSIFIED);
    expect(organSystemOf("Cell injury")).toBe(UNCLASSIFIED);
    expect(organSystemOf("")).toBe(UNCLASSIFIED);
  });
});

describe("masteryBand", () => {
  it("applies the stated thresholds", () => {
    expect(masteryBand(0, 0)).toBe("too-few");
    expect(masteryBand(MASTERY_RULES.minAnswers - 1, 4)).toBe("too-few");
    expect(masteryBand(10, 6)).toBe("weak");
    expect(masteryBand(10, 7)).toBe("developing");
    expect(masteryBand(10, 9)).toBe("secure");
    // 100% over too few answers to call secure.
    expect(masteryBand(6, 6)).toBe("developing");
  });
});

describe("masteryBySystem", () => {
  it("groups topics by system, merges letter case and orders weakest first", () => {
    const systems = masteryBySystem([
      { topic: "Loop diuretics", answered: 10, correct: 9 },
      { topic: "Heart failure", answered: 4, correct: 1 },
      { topic: "heart failure", answered: 4, correct: 2 },
      { topic: "Antiarrhythmic drugs", answered: 10, correct: 10 },
      { topic: "Pharmacokinetics", answered: 20, correct: 5 },
      { topic: "  ", answered: 3, correct: 3 },
      { topic: "Nothing answered", answered: 0, correct: 0 },
    ]);
    expect(systems.map((system) => system.system)).toEqual([
      "Cardiovascular",
      "Renal and urinary",
      UNCLASSIFIED,
    ]);
    const [cardio] = systems;
    expect(cardio).toMatchObject({ answered: 18, correct: 13, accuracy: 72, band: "developing" });
    expect(cardio!.topics.map((topic) => [topic.topic, topic.band, topic.accuracy])).toEqual([
      ["Heart failure", "weak", 38],
      ["Antiarrhythmic drugs", "secure", 100],
    ]);
    // Unclassified comes last even though it is the weakest.
    expect(systems[2]).toMatchObject({ band: "weak", accuracy: 25 });
  });

  it("never counts more correct answers than answers", () => {
    const [system] = masteryBySystem([{ topic: "Asthma", answered: 5, correct: 9 }]);
    expect(system).toMatchObject({ correct: 5, accuracy: 100 });
  });

  it("is empty without topics", () => {
    expect(masteryBySystem([])).toEqual([]);
  });
});

describe("studyAnalytics", () => {
  it("brings every measure together from the same events", () => {
    const analytics = studyAnalytics(
      {
        cardReviews: [
          { at: hoursAgo(2), success: true },
          { at: daysAgo(1), success: false },
        ],
        mcqAnswers: [{ at: daysAgo(2), success: true }],
        topics: [{ topic: "Asthma", answered: 1, correct: 1 }],
        cardDues: [hoursAgo(1)],
      },
      now,
      { timeZone: ZONE, forecastDays: 3 },
    );
    expect(analytics.flashcardAccuracy.last7.share).toBe(50);
    expect(analytics.mcqAccuracy.all.share).toBe(100);
    expect(analytics.streak).toEqual({ current: 3, best: 3, studiedToday: true });
    expect(analytics.forecast.days.map((day) => day.due)).toEqual([1, 0, 0]);
    expect(analytics.mastery[0]).toMatchObject({ system: "Respiratory", band: "too-few" });
  });
});
