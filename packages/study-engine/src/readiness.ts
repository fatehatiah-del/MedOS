import { type IsoDate, addDays, daysBetween, zonedDate } from "@medos/shared";

/*
 * Study readiness: the measures behind the /readiness dashboard. Every input
 * is the user's own recorded activity; nothing is estimated.
 *
 * - An activity heatmap: graded study events (flashcard reviews, MCQ answers,
 *   Question Bank ratings) per day on the campus calendar.
 * - Accuracy grouped by specialty (course) and by organ system.
 * - A readiness index with its breakdown. The index is the plain average of
 *   the components that have enough data, each shown with the counts behind
 *   it. It is a summary of recorded activity, not a prediction of an exam
 *   result, and a component without enough data is left out rather than
 *   counted as zero.
 */

const percent = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * 100) : null;

/* ----------------------------------------------------------------- heatmap */

export type ActivityKind = "flashcard" | "mcq" | "recall";

export interface ActivityEvent {
  at: Date;
  kind: ActivityKind;
}

export interface HeatmapDay {
  date: IsoDate;
  total: number;
  flashcard: number;
  mcq: number;
  recall: number;
  /** 0 for no activity, then 1–4 by the quarter of the busiest day it reaches. */
  level: 0 | 1 | 2 | 3 | 4;
  /** True for days after today that only fill the last week. */
  future: boolean;
}

export interface ActivityHeatmap {
  /** Weeks from oldest to newest, Monday first, seven days each. */
  weeks: HeatmapDay[][];
  /** Events in the window. */
  total: number;
  /** Days in the window with at least one event. */
  activeDays: number;
  /** The most events on one day. */
  peak: number;
}

/** Monday = 0 … Sunday = 6, for a calendar date. */
export function weekdayIndex(date: IsoDate): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** The level of a day's count against the busiest day: four even steps. */
export function heatLevel(count: number, peak: number): HeatmapDay["level"] {
  if (count <= 0 || peak <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / peak) * 4))) as HeatmapDay["level"];
}

/**
 * Events per day over the last `weeks` whole weeks, ending with the week of
 * today, on the campus calendar. Events after `now` are ignored.
 */
export function activityHeatmap(
  events: Iterable<ActivityEvent>,
  now: Date,
  options: { weeks?: number; timeZone: string },
): ActivityHeatmap {
  const weekCount = Math.max(1, Math.min(options.weeks ?? 26, 53));
  const today = zonedDate(now, options.timeZone);
  const start = addDays(today, -(weekdayIndex(today) + (weekCount - 1) * 7));
  const length = weekCount * 7;
  const days: HeatmapDay[] = Array.from({ length }, (_, index) => {
    const date = addDays(start, index);
    return {
      date,
      total: 0,
      flashcard: 0,
      mcq: 0,
      recall: 0,
      level: 0,
      future: daysBetween(today, date) > 0,
    };
  });
  for (const event of events) {
    if (event.at.getTime() > now.getTime()) continue;
    const offset = daysBetween(start, zonedDate(event.at, options.timeZone));
    if (offset < 0 || offset >= length) continue;
    const day = days[offset]!;
    day.total += 1;
    day[event.kind] += 1;
  }
  const peak = Math.max(0, ...days.map((day) => day.total));
  for (const day of days) day.level = heatLevel(day.total, peak);
  const weeks: HeatmapDay[][] = [];
  for (let index = 0; index < length; index += 7) weeks.push(days.slice(index, index + 7));
  return {
    weeks,
    total: days.reduce((sum, day) => sum + day.total, 0),
    activeDays: days.filter((day) => day.total > 0).length,
    peak,
  };
}

/** Days with at least one event among the `days` days ending today. */
export function activeDaysWithin(
  events: Iterable<ActivityEvent>,
  now: Date,
  days: number,
  timeZone: string,
): number {
  const today = zonedDate(now, timeZone);
  const seen = new Set<IsoDate>();
  for (const event of events) {
    if (event.at.getTime() > now.getTime()) continue;
    const date = zonedDate(event.at, timeZone);
    const back = daysBetween(date, today);
    if (back >= 0 && back < days) seen.add(date);
  }
  return seen.size;
}

/* ------------------------------------------------------------ organ system */

/*
 * The organ systems and keyword stems below are the same as in the clinical
 * analytics of the open "analytics, import and keyboard" change (PR #5), kept
 * under other names so both can be merged. Once both are in, this list should
 * be replaced by that module's `organSystemOf`.
 */
export const READINESS_SYSTEMS = [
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
export type ReadinessSystem = (typeof READINESS_SYSTEMS)[number] | "General and unclassified";
export const UNCLASSIFIED_SYSTEM = "General and unclassified" satisfies ReadinessSystem;

const SYSTEM_STEMS: Readonly<Record<(typeof READINESS_SYSTEMS)[number], readonly string[]>> = {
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
  "Renal and urinary": ["renal", "kidney", "nephr", "glomerul", "urin", "diuret", "bladder"],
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

const SYSTEM_PATTERNS = READINESS_SYSTEMS.map((system) => ({
  system,
  pattern: new RegExp(`(?:^|[^a-z])(?:${SYSTEM_STEMS[system].join("|")})`, "i"),
}));

/** The organ system a topic name belongs to: the first whose stem starts a word in it. */
export function readinessSystemOf(topic: string): ReadinessSystem {
  const name = topic.normalize("NFKD").toLowerCase();
  return SYSTEM_PATTERNS.find(({ pattern }) => pattern.test(name))?.system ?? UNCLASSIFIED_SYSTEM;
}

/* ---------------------------------------------------------------- accuracy */

/** One MCQ question's answers, as the statistics read them. */
export interface AnsweredQuestion {
  courseId: string;
  lectureId: string;
  topic: string | null;
  answered: number;
  correct: number;
}

export interface TopicAccuracy {
  topic: string;
  answered: number;
  correct: number;
  accuracy: number;
  /** The lecture with the most wrong answers on this topic, to drill it. */
  drillLectureId: string | null;
  drillCourseId: string | null;
}

export interface SystemAccuracy {
  system: ReadinessSystem;
  answered: number;
  correct: number;
  accuracy: number;
  /** Weakest first. */
  topics: TopicAccuracy[];
}

/**
 * MCQ answers grouped by organ system, then topic (one topic whatever its
 * letter case). Questions without a topic are not grouped. Systems and topics
 * come weakest first, the unclassified group last.
 */
export function accuracyBySystem(questions: readonly AnsweredQuestion[]): SystemAccuracy[] {
  interface Tally {
    topic: string;
    answered: number;
    correct: number;
    wrongByLecture: Map<string, { courseId: string; wrong: number }>;
  }
  const topics = new Map<string, Tally>();
  for (const question of questions) {
    const name = question.topic?.trim();
    if (!name || question.answered <= 0) continue;
    const key = name.toLowerCase();
    const tally = topics.get(key) ?? {
      topic: name,
      answered: 0,
      correct: 0,
      wrongByLecture: new Map(),
    };
    const correct = Math.min(Math.max(0, question.correct), question.answered);
    tally.answered += question.answered;
    tally.correct += correct;
    const lecture = tally.wrongByLecture.get(question.lectureId) ?? {
      courseId: question.courseId,
      wrong: 0,
    };
    lecture.wrong += question.answered - correct;
    tally.wrongByLecture.set(question.lectureId, lecture);
    topics.set(key, tally);
  }

  const systems = new Map<ReadinessSystem, TopicAccuracy[]>();
  for (const tally of topics.values()) {
    let drill: [string, { courseId: string; wrong: number }] | null = null;
    for (const entry of tally.wrongByLecture) {
      if (entry[1].wrong > 0 && (!drill || entry[1].wrong > drill[1].wrong)) drill = entry;
    }
    const system = readinessSystemOf(tally.topic);
    const list = systems.get(system) ?? [];
    list.push({
      topic: tally.topic,
      answered: tally.answered,
      correct: tally.correct,
      accuracy: percent(tally.correct, tally.answered) ?? 0,
      drillLectureId: drill?.[0] ?? null,
      drillCourseId: drill?.[1].courseId ?? null,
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
        accuracy: percent(correct, answered) ?? 0,
        topics: list.sort(
          (a, b) =>
            a.accuracy - b.accuracy || b.answered - a.answered || a.topic.localeCompare(b.topic),
        ),
      };
    })
    .sort(
      (a, b) =>
        Number(a.system === UNCLASSIFIED_SYSTEM) - Number(b.system === UNCLASSIFIED_SYSTEM) ||
        a.accuracy - b.accuracy ||
        a.system.localeCompare(b.system),
    );
}

/* --------------------------------------------------------------- readiness */

/** The counts a readiness breakdown is made from, for the semester or one course. */
export interface ReadinessInput {
  lectures: number;
  completedLectures: number;
  mcqAnswered: number;
  mcqCorrect: number;
  /** Flashcard reviews in the last 30 days, and those not rated Again. */
  reviews30: number;
  remembered30: number;
  /** Question Bank items by their latest rating. */
  recallRated: number;
  recallGoodOrEasy: number;
  /** Flashcards reviewed at least once, and those of them due before now. */
  reviewedCards: number;
  overdueCards: number;
  /** Days with study activity among the last `consistencyDays`. */
  activeDays: number;
  consistencyDays: number;
}

export type ReadinessComponentKey =
  "coverage" | "mcq" | "retention" | "recall" | "backlog" | "consistency";

export interface ReadinessComponent {
  key: ReadinessComponentKey;
  label: string;
  /** Whole percentage, or null when there is not enough data for it. */
  value: number | null;
  /** The counts behind the value, in words. */
  evidence: string;
  /** What it measures, as the dashboard explains it. */
  rule: string;
}

export interface Readiness {
  /** Average of the components with data; null with fewer than `READINESS_RULES.minComponents`. */
  index: number | null;
  components: ReadinessComponent[];
  /** Components with data. */
  measured: number;
}

/** The minimum data for each component, and for the index, in one place. */
export const READINESS_RULES = {
  minMcqAnswers: 10,
  minReviews30: 10,
  minRecallRated: 5,
  minComponents: 3,
} as const;

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** The readiness breakdown of one scope, each component with its evidence. */
export function readinessOf(
  input: ReadinessInput,
  rules: typeof READINESS_RULES = READINESS_RULES,
): Readiness {
  const backlogClear = input.reviewedCards - Math.min(input.overdueCards, input.reviewedCards);
  const components: ReadinessComponent[] = [
    {
      key: "coverage",
      label: "Lectures completed",
      value: percent(input.completedLectures, input.lectures),
      evidence: `${input.completedLectures} of ${plural(input.lectures, "lecture")} marked complete`,
      rule: "Share of lectures you marked complete.",
    },
    {
      key: "mcq",
      label: "MCQ accuracy",
      value:
        input.mcqAnswered >= rules.minMcqAnswers
          ? percent(input.mcqCorrect, input.mcqAnswered)
          : null,
      evidence: `${input.mcqCorrect} of ${plural(input.mcqAnswered, "answer")} correct`,
      rule: `Share of MCQ answers correct, from ${rules.minMcqAnswers} answers.`,
    },
    {
      key: "retention",
      label: "Flashcard retention",
      value:
        input.reviews30 >= rules.minReviews30 ? percent(input.remembered30, input.reviews30) : null,
      evidence: `${input.remembered30} of ${plural(input.reviews30, "review")} in 30 days not rated Again`,
      rule: `Share of flashcard reviews in the last 30 days not rated Again, from ${rules.minReviews30} reviews.`,
    },
    {
      key: "recall",
      label: "Active recall",
      value:
        input.recallRated >= rules.minRecallRated
          ? percent(input.recallGoodOrEasy, input.recallRated)
          : null,
      evidence: `${input.recallGoodOrEasy} of ${plural(input.recallRated, "Question Bank item")} last rated Good or Easy`,
      rule: `Share of rated Question Bank items whose latest rating is Good or Easy, from ${rules.minRecallRated} items.`,
    },
    {
      key: "backlog",
      label: "Reviews on time",
      value: percent(backlogClear, input.reviewedCards),
      evidence: `${plural(Math.min(input.overdueCards, input.reviewedCards), "card")} overdue of ${input.reviewedCards} reviewed`,
      rule: "Share of reviewed flashcards that are not yet due.",
    },
    {
      key: "consistency",
      label: "Consistency",
      value: percent(input.activeDays, input.consistencyDays),
      evidence: `${input.activeDays} of the last ${input.consistencyDays} days with study activity`,
      rule: `Share of the last ${input.consistencyDays} days with a review, MCQ answer or recall rating.`,
    },
  ];
  const measured = components.filter((component) => component.value !== null);
  const index =
    measured.length >= rules.minComponents
      ? Math.round(measured.reduce((sum, component) => sum + component.value!, 0) / measured.length)
      : null;
  return { index, components, measured: measured.length };
}

/** A readiness band for the index, in words. Null without an index. */
export function readinessBand(index: number | null): "low" | "building" | "strong" | null {
  if (index === null) return null;
  if (index < 50) return "low";
  if (index < 75) return "building";
  return "strong";
}
