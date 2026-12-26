import {
  DEFAULT_STUDY_AVAILABILITY,
  type IsoDate,
  type StudyAvailability,
  addDays,
  availableMinutesFor,
  daysBetween,
} from "@medos/shared";

/*
 * The exam countdown planner. Given the exams the user has entered and how
 * much is left for each, it spreads the remaining work evenly over the days
 * before each exam, keeping the last days free for review only.
 *
 * Everything is deterministic arithmetic the user can check (specification
 * §20: no opaque planning). Per exam:
 *
 *   daysLeft      = days from today to the exam (today counts, exam day not)
 *   bufferDays    = review-only days just before the exam, never all of them
 *   learningDays  = daysLeft − bufferDays
 *   topics/day    = ⌈topics left ÷ learningDays⌉
 *   new cards/day = ⌈new cards ÷ learningDays⌉
 *   reviews/day   = ⌈review backlog ÷ daysLeft⌉
 *
 * Minutes use the user's own pace (minutes per topic, per new card and per
 * review): these are editable settings, not evidence-based constants.
 * Reviews of cards learned during the window are not forecast here; the
 * flashcard scheduler's daily due count stays the authority for reviews.
 */

export interface ExamEntry {
  id: string;
  title: string;
  /** A Semester 5 course id, or null for anything else (e.g. a Semester 6 block). */
  courseId: string | null;
  date: IsoDate;
  /** Topics or lectures in the exam's scope. */
  topicsTotal: number;
  /** Topics already studied once. */
  topicsCovered: number;
  /** Flashcards in scope not yet learned. */
  newCards: number;
  /** Flashcards due for review now. */
  dueReviews: number;
}

export interface PlannerSettings {
  /** Review-only days kept free just before each exam. */
  bufferDays: number;
  minutesPerTopic: number;
  minutesPerNewCard: number;
  minutesPerReview: number;
  availability: StudyAvailability;
}

export const DEFAULT_PLANNER_SETTINGS: PlannerSettings = {
  bufferDays: 2,
  minutesPerTopic: 60,
  minutesPerNewCard: 1,
  minutesPerReview: 0.25,
  availability: DEFAULT_STUDY_AVAILABILITY,
};

export type ExamPhase = "upcoming" | "exam-day" | "past";

export interface ExamPacing {
  exam: ExamEntry;
  daysLeft: number;
  phase: ExamPhase;
  bufferDays: number;
  learningDays: number;
  topicsLeft: number;
  topicsPerDay: number;
  newCardsPerDay: number;
  reviewsPerDay: number;
  /** Estimated minutes per day while learning, at the user's pace. */
  minutesPerLearningDay: number;
  /** Estimated minutes per day in the review-only days. */
  minutesPerReviewDay: number;
  /** Last day of the first pass over all topics, or null when nothing is left to learn. */
  firstPassEnds: IsoDate | null;
  /** First review-only day, or null when there are none. */
  reviewStarts: IsoDate | null;
  /** Share of topics covered so far, 0–1. */
  coverage: number;
}

const whole = (value: number) => Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));

/** Clamps an entry to non-negative whole numbers with covered ≤ total. */
export function normalizeExam(exam: ExamEntry): ExamEntry {
  const topicsTotal = whole(exam.topicsTotal);
  return {
    ...exam,
    title: exam.title.trim(),
    topicsTotal,
    topicsCovered: Math.min(whole(exam.topicsCovered), topicsTotal),
    newCards: whole(exam.newCards),
    dueReviews: whole(exam.dueReviews),
  };
}

export function examPacing(
  entry: ExamEntry,
  today: IsoDate,
  settings: PlannerSettings = DEFAULT_PLANNER_SETTINGS,
): ExamPacing {
  const exam = normalizeExam(entry);
  const daysLeft = daysBetween(today, exam.date);
  const topicsLeft = exam.topicsTotal - exam.topicsCovered;
  const coverage = exam.topicsTotal === 0 ? 1 : exam.topicsCovered / exam.topicsTotal;
  const idle = {
    exam,
    daysLeft,
    bufferDays: 0,
    learningDays: 0,
    topicsLeft,
    topicsPerDay: 0,
    newCardsPerDay: 0,
    reviewsPerDay: 0,
    minutesPerLearningDay: 0,
    minutesPerReviewDay: 0,
    firstPassEnds: null,
    reviewStarts: null,
    coverage,
  };
  if (daysLeft < 0) return { ...idle, phase: "past" };
  if (daysLeft === 0) return { ...idle, phase: "exam-day" };

  // Keep at least one learning day, so a close exam still gets a plan.
  const bufferDays = Math.min(whole(settings.bufferDays), daysLeft - 1);
  const learningDays = daysLeft - bufferDays;
  const topicsPerDay = Math.ceil(topicsLeft / learningDays);
  const newCardsPerDay = Math.ceil(exam.newCards / learningDays);
  const reviewsPerDay = Math.ceil(exam.dueReviews / daysLeft);
  const reviewMinutes = reviewsPerDay * settings.minutesPerReview;
  const minutesPerLearningDay = Math.round(
    topicsPerDay * settings.minutesPerTopic +
      newCardsPerDay * settings.minutesPerNewCard +
      reviewMinutes,
  );
  const nothingToLearn = topicsLeft === 0 && exam.newCards === 0;
  // Days actually needed for the first pass, at the paced rate.
  const passDays = nothingToLearn
    ? 0
    : Math.max(
        topicsPerDay > 0 ? Math.ceil(topicsLeft / topicsPerDay) : 0,
        newCardsPerDay > 0 ? Math.ceil(exam.newCards / newCardsPerDay) : 0,
      );
  return {
    exam,
    daysLeft,
    phase: "upcoming",
    bufferDays,
    learningDays,
    topicsLeft,
    topicsPerDay,
    newCardsPerDay,
    reviewsPerDay,
    minutesPerLearningDay,
    minutesPerReviewDay: Math.round(reviewMinutes),
    firstPassEnds: passDays > 0 ? addDays(today, passDays - 1) : null,
    reviewStarts: bufferDays > 0 ? addDays(today, learningDays) : null,
    coverage,
  };
}

/**
 * Topics that should be covered by the end of `date` to stay on pace: the
 * covered count plus the daily target for each learning day up to and
 * including `date`, never more than the total.
 */
export function coverageTarget(pacing: ExamPacing, today: IsoDate, date: IsoDate): number {
  const { exam } = pacing;
  if (pacing.phase === "past" || pacing.phase === "exam-day") return exam.topicsCovered;
  const elapsed = daysBetween(today, date) + 1;
  if (elapsed <= 0) return exam.topicsCovered;
  const days = Math.min(elapsed, pacing.learningDays);
  return Math.min(exam.topicsTotal, exam.topicsCovered + days * pacing.topicsPerDay);
}

export interface DayLoadItem {
  examId: string;
  title: string;
  phase: "learning" | "review";
  topics: number;
  newCards: number;
  reviews: number;
  minutes: number;
}

export interface DayLoad {
  date: IsoDate;
  items: DayLoadItem[];
  minutes: number;
  availableMinutes: number;
  /** Minutes beyond what is available that day; 0 when the load fits. */
  overBy: number;
}

/**
 * The combined load on `date` across every upcoming exam, compared with the
 * study time available that day. Each exam's daily targets are constant over
 * its learning days and its review days, so this is exact for any date.
 */
export function dayLoad(
  exams: readonly ExamEntry[],
  today: IsoDate,
  date: IsoDate,
  settings: PlannerSettings = DEFAULT_PLANNER_SETTINGS,
): DayLoad {
  const items: DayLoadItem[] = [];
  const offset = daysBetween(today, date);
  for (const entry of exams) {
    const pacing = examPacing(entry, today, settings);
    if (pacing.phase === "past" || pacing.phase === "exam-day") continue;
    if (offset < 0 || offset >= pacing.daysLeft) continue;
    const learning = offset < pacing.learningDays;
    const passOver = pacing.firstPassEnds === null || date > pacing.firstPassEnds;
    const topics = learning && !passOver ? pacing.topicsPerDay : 0;
    const newCards = learning && !passOver ? pacing.newCardsPerDay : 0;
    const reviews = pacing.reviewsPerDay;
    const minutes = Math.round(
      topics * settings.minutesPerTopic +
        newCards * settings.minutesPerNewCard +
        reviews * settings.minutesPerReview,
    );
    if (topics === 0 && newCards === 0 && reviews === 0 && learning) continue;
    items.push({
      examId: pacing.exam.id,
      title: pacing.exam.title,
      phase: learning ? "learning" : "review",
      topics,
      newCards,
      reviews,
      minutes,
    });
  }
  const minutes = items.reduce((sum, item) => sum + item.minutes, 0);
  const availableMinutes = availableMinutesFor(date, settings.availability);
  return {
    date,
    items,
    minutes,
    availableMinutes,
    overBy: Math.max(0, minutes - availableMinutes),
  };
}

/** Day loads from `today` for `days` days, for a short look ahead. */
export function loadForecast(
  exams: readonly ExamEntry[],
  today: IsoDate,
  days: number,
  settings: PlannerSettings = DEFAULT_PLANNER_SETTINGS,
): DayLoad[] {
  return Array.from({ length: Math.max(0, days) }, (_, index) =>
    dayLoad(exams, today, addDays(today, index), settings),
  );
}

/** Upcoming exams first by date, then the ones already sat. */
export function sortExams(exams: readonly ExamEntry[], today: IsoDate): ExamEntry[] {
  return [...exams].sort((a, b) => {
    const pastA = a.date < today;
    const pastB = b.date < today;
    if (pastA !== pastB) return pastA ? 1 : -1;
    return pastA ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
  });
}
