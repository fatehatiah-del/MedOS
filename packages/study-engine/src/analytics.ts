import { type IsoDate, addDays, daysBetween, zonedDate } from "@medos/shared";

import { type Streak, streakOf } from "./progress";

/*
 * Clinical study analytics: review accuracy, mastery by organ system and
 * topic, a practice streak and a daily review forecast. Every number is a
 * count or share of the user's own recorded answers and reviews; nothing is
 * estimated. Mastery is a band from stated thresholds over MCQ answers (the
 * only activity that carries a topic), never a score, and every band shows the
 * answers behind it. Organ systems are matched from the quiz's own topic name
 * by the keyword rules below, so a topic that matches none stays unclassified.
 */

const DAY_MS = 86_400_000;

/** A share as a whole percentage, or null when there is nothing to measure. */
export const percentOf = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * 100) : null;

/* ---------------------------------------------------------------- accuracy */

/** One graded event: a flashcard review (recalled unless rated Again) or an MCQ answer. */
export interface GradedEvent {
  at: Date;
  success: boolean;
}

export interface AccuracyWindow {
  total: number;
  success: number;
  /** Whole percentage; null with no events. */
  share: number | null;
}

/** Events in the last `days` days before `now` (all of them when `days` is null). */
export function accuracyWithin(
  events: readonly GradedEvent[],
  now: Date,
  days: number | null,
): AccuracyWindow {
  const from = days === null ? -Infinity : now.getTime() - days * DAY_MS;
  let total = 0;
  let success = 0;
  for (const event of events) {
    const at = event.at.getTime();
    if (at <= from || at > now.getTime()) continue;
    total += 1;
    if (event.success) success += 1;
  }
  return { total, success, share: percentOf(success, total) };
}

export interface AccuracySummary {
  last7: AccuracyWindow;
  last30: AccuracyWindow;
  all: AccuracyWindow;
}

export function accuracySummary(events: readonly GradedEvent[], now: Date): AccuracySummary {
  return {
    last7: accuracyWithin(events, now, 7),
    last30: accuracyWithin(events, now, 30),
    all: accuracyWithin(events, now, null),
  };
}

/* ------------------------------------------------------------------ streak */

/**
 * Consecutive days with at least one flashcard review or MCQ answer, counted
 * on the campus calendar. Today without practice yet does not break it.
 */
export function practiceStreak(moments: Iterable<Date>, now: Date, timeZone: string): Streak {
  const days = new Set<IsoDate>();
  for (const moment of moments) days.add(zonedDate(moment, timeZone));
  return streakOf(days, zonedDate(now, timeZone));
}

/* ---------------------------------------------------------------- forecast */

export interface ForecastDay {
  date: IsoDate;
  /** Cards that fall due on this day; today's also counts every card already due. */
  due: number;
}

export interface ReviewForecast {
  /** Cards due now (included in today's count). */
  dueNow: number;
  days: ForecastDay[];
  /** All cards due within the forecast, today included. */
  total: number;
  /** The most cards on one day, for scaling a chart. */
  peak: number;
}

/**
 * Review cards (not new ones) falling due each day from today for `days`
 * days, on the campus calendar. A card already due counts today.
 */
export function reviewForecast(
  dues: Iterable<Date>,
  now: Date,
  options: { days?: number; timeZone: string },
): ReviewForecast {
  const length = Math.max(1, Math.min(options.days ?? 14, 60));
  const today = zonedDate(now, options.timeZone);
  const counts = new Array<number>(length).fill(0);
  let dueNow = 0;
  for (const due of dues) {
    if (due.getTime() <= now.getTime()) {
      dueNow += 1;
      counts[0]! += 1;
      continue;
    }
    const offset = daysBetween(today, zonedDate(due, options.timeZone));
    if (offset >= 0 && offset < length) counts[offset]! += 1;
  }
  const days = counts.map((due, index) => ({ date: addDays(today, index), due }));
  return {
    dueNow,
    days,
    total: counts.reduce((sum, value) => sum + value, 0),
    peak: Math.max(0, ...counts),
  };
}

/* ----------------------------------------------------------------- mastery */

export const ORGAN_SYSTEMS = [
  "Cardiovascular",
  "Respiratory",
  "Renal and urinary",
  "Gastrointestinal and hepatobiliary",
  "Endocrine and metabolic",
  "Nervous system",
  "Blood and immune system",
  "Musculoskeletal and skin",
  "Reproductive",
] as const;
export type OrganSystem = (typeof ORGAN_SYSTEMS)[number];
export const UNCLASSIFIED = "General and unclassified";
export type SystemLabel = OrganSystem | typeof UNCLASSIFIED;

/**
 * Keyword stems per organ system, matched at the start of a word in the
 * topic name, case-insensitively. The first system that matches wins, in
 * this order. A topic that matches none is "General and unclassified".
 */
export const ORGAN_SYSTEM_KEYWORDS: Readonly<Record<OrganSystem, readonly string[]>> = {
  Cardiovascular: [
    "cardi",
    "heart",
    "coronar",
    "myocard",
    "endocard",
    "pericard",
    "arrhythm",
    "angina",
    "hypertens",
    "antihypertens",
    "atheroscl",
    "vascul",
    "vasculitis",
    "aort",
    "valv",
    "anticoagul",
    "antiarrhythm",
  ],
  Respiratory: [
    "respirat",
    "lung",
    "pulmon",
    "pneumon",
    "asthma",
    "copd",
    "bronch",
    "pleura",
    "tubercul",
    "airway",
  ],
  "Renal and urinary": [
    "renal",
    "kidney",
    "nephr",
    "glomerul",
    "urinar",
    "urin",
    "diuret",
    "bladder",
  ],
  "Gastrointestinal and hepatobiliary": [
    "gastr",
    "intestin",
    "bowel",
    "colon",
    "colitis",
    "oesophag",
    "esophag",
    "liver",
    "hepat",
    "biliar",
    "gall",
    "pancrea",
    "peptic",
    "crohn",
    "diarrh",
  ],
  "Endocrine and metabolic": [
    "endocrin",
    "diabet",
    "insulin",
    "thyro",
    "adrenal",
    "pituitar",
    "cortico",
    "hormon",
    "metabol",
    "obesity",
    "lipid",
  ],
  "Nervous system": [
    "neur",
    "brain",
    "cereb",
    "cns",
    "spinal",
    "epilep",
    "seizure",
    "stroke",
    "dementia",
    "parkinson",
    "mening",
    "autonomic",
    "cholinerg",
    "adrenerg",
    "anaesthe",
    "anesthe",
    "analges",
    "opioid",
    "antidepress",
    "antipsychot",
  ],
  "Blood and immune system": [
    "haemat",
    "hemat",
    "anaemi",
    "anemi",
    "blood",
    "leuk",
    "lymph",
    "coagul",
    "thromb",
    "platelet",
    "immun",
    "hypersensitiv",
    "autoimmun",
    "transplant",
  ],
  "Musculoskeletal and skin": [
    "musculo",
    "bone",
    "osteo",
    "joint",
    "arthr",
    "muscle",
    "skin",
    "dermat",
    "gout",
  ],
  Reproductive: [
    "reproduct",
    "pregnan",
    "obstet",
    "gynae",
    "gyne",
    "uter",
    "ovar",
    "testic",
    "testes",
    "prostat",
    "breast",
    "contracept",
  ],
};

const SYSTEM_PATTERNS = ORGAN_SYSTEMS.map((system) => ({
  system,
  pattern: new RegExp(`(?:^|[^a-z])(?:${ORGAN_SYSTEM_KEYWORDS[system].join("|")})`, "i"),
}));

/** The organ system a topic name belongs to, by the keyword rules. */
export function organSystemOf(topic: string): SystemLabel {
  const name = topic.normalize("NFKD").toLowerCase();
  return SYSTEM_PATTERNS.find(({ pattern }) => pattern.test(name))?.system ?? UNCLASSIFIED;
}

/** The thresholds behind each mastery band, shown to the user as they are. */
export const MASTERY_RULES = {
  /** Fewer answers than this: not enough to say. */
  minAnswers: 5,
  /** Under this share correct: weak (the weakness engine's topic threshold). */
  weakBelow: 70,
  /** At least this share correct, over at least `secureAnswers` answers: secure. */
  secureFrom: 85,
  secureAnswers: 10,
} as const;

export type MasteryBand = "too-few" | "weak" | "developing" | "secure";

export const MASTERY_LABELS: Readonly<Record<MasteryBand, string>> = {
  "too-few": "Too few answers",
  weak: "Weak",
  developing: "Developing",
  secure: "Secure",
};

export function masteryBand(
  answered: number,
  correct: number,
  rules: typeof MASTERY_RULES = MASTERY_RULES,
): MasteryBand {
  const share = percentOf(correct, answered);
  if (share === null || answered < rules.minAnswers) return "too-few";
  if (share < rules.weakBelow) return "weak";
  if (share >= rules.secureFrom && answered >= rules.secureAnswers) return "secure";
  return "developing";
}

export interface TopicTally {
  topic: string;
  answered: number;
  correct: number;
}

export interface TopicMastery extends TopicTally {
  accuracy: number;
  band: MasteryBand;
}

export interface SystemMastery {
  system: SystemLabel;
  answered: number;
  correct: number;
  accuracy: number;
  band: MasteryBand;
  /** Weakest first. */
  topics: TopicMastery[];
}

const BAND_ORDER: Record<MasteryBand, number> = { weak: 0, developing: 1, secure: 2, "too-few": 3 };

const byWeakness = <T extends { band: MasteryBand; accuracy: number; answered: number }>(
  a: T,
  b: T,
) => BAND_ORDER[a.band] - BAND_ORDER[b.band] || a.accuracy - b.accuracy || b.answered - a.answered;

/**
 * MCQ answers grouped by organ system, then topic. Topics with the same name
 * in any letter case are one topic. Systems and topics come weakest first;
 * unclassified topics come last.
 */
export function masteryBySystem(tallies: readonly TopicTally[]): SystemMastery[] {
  const topics = new Map<string, TopicTally>();
  for (const tally of tallies) {
    const name = tally.topic.trim();
    if (!name || tally.answered <= 0) continue;
    const key = name.toLowerCase();
    const row = topics.get(key) ?? { topic: name, answered: 0, correct: 0 };
    row.answered += tally.answered;
    row.correct += Math.min(tally.correct, tally.answered);
    topics.set(key, row);
  }
  const systems = new Map<SystemLabel, TopicMastery[]>();
  for (const row of topics.values()) {
    const system = organSystemOf(row.topic);
    const list = systems.get(system) ?? [];
    list.push({
      ...row,
      accuracy: percentOf(row.correct, row.answered) ?? 0,
      band: masteryBand(row.answered, row.correct),
    });
    systems.set(system, list);
  }
  return [...systems.entries()]
    .map(([system, list]) => {
      const answered = list.reduce((sum, row) => sum + row.answered, 0);
      const correct = list.reduce((sum, row) => sum + row.correct, 0);
      return {
        system,
        answered,
        correct,
        accuracy: percentOf(correct, answered) ?? 0,
        band: masteryBand(answered, correct),
        topics: list.sort(byWeakness),
      };
    })
    .sort(
      (a, b) =>
        Number(a.system === UNCLASSIFIED) - Number(b.system === UNCLASSIFIED) || byWeakness(a, b),
    );
}

/* --------------------------------------------------------------- dashboard */

export interface AnalyticsInput {
  /** Flashcard reviews: when, and whether rated anything but Again. */
  cardReviews: readonly GradedEvent[];
  /** MCQ answers that could be marked: when, and whether correct. */
  mcqAnswers: readonly GradedEvent[];
  /** MCQ answers per topic (answers without a topic are left out). */
  topics: readonly TopicTally[];
  /** When each live, already-introduced card is next due. */
  cardDues: readonly Date[];
}

export interface StudyAnalytics {
  flashcardAccuracy: AccuracySummary;
  mcqAccuracy: AccuracySummary;
  streak: Streak;
  forecast: ReviewForecast;
  mastery: SystemMastery[];
}

export function studyAnalytics(
  input: AnalyticsInput,
  now: Date,
  options: { timeZone: string; forecastDays?: number },
): StudyAnalytics {
  return {
    flashcardAccuracy: accuracySummary(input.cardReviews, now),
    mcqAccuracy: accuracySummary(input.mcqAnswers, now),
    streak: practiceStreak(
      [...input.cardReviews, ...input.mcqAnswers].map((event) => event.at),
      now,
      options.timeZone,
    ),
    forecast: reviewForecast(input.cardDues, now, {
      days: options.forecastDays,
      timeZone: options.timeZone,
    }),
    mastery: masteryBySystem(input.topics),
  };
}
