import { type IsoDate, addDays, daysBetween, isIsoDate } from "@medos/shared";

import { type Streak, streakOf } from "./progress";

/*
 * The study streak calendar: minutes of study per day over the last twelve
 * weeks, one square per day, with the current and longest streak.
 *
 * - A day counts as a study day from one minute of study, the same rule the
 *   server's own streak uses for timed study.
 * - A square's shade comes from fixed minute bands (STUDY_MINUTE_BANDS), not
 *   from the busiest day, so a square means the same thing every week.
 * - Streaks are counted over every day given, not only the twelve weeks
 *   shown, so a long streak is not cut at the edge of the calendar.
 *
 * Pure: the caller says what today is (on the campus calendar) and passes the
 * minutes per day. Nothing is estimated.
 */

/** Weeks the calendar shows, ending with the week of today. */
export const STUDY_CALENDAR_WEEKS = 12;

/** Minutes from which a day counts as a study day. */
export const STUDY_DAY_MINUTES = 1;

/** The most minutes one day can hold; anything more is a recording error. */
export const MAX_DAY_MINUTES = 24 * 60;

/**
 * The lower bound of shades 1 to 4, in minutes: 1–29, 30–59, 60–119, 120 or
 * more. Shade 0 is a day without study.
 */
export const STUDY_MINUTE_BANDS = [STUDY_DAY_MINUTES, 30, 60, 120] as const;

export type CalendarLevel = 0 | 1 | 2 | 3 | 4;

export interface CalendarDay {
  date: IsoDate;
  minutes: number;
  level: CalendarLevel;
  /** After today: only fills the last week and holds no study. */
  future: boolean;
  today: boolean;
}

export interface StudyCalendar {
  /** Weeks from oldest to newest, Monday first, seven days each. */
  weeks: CalendarDay[][];
  /** The first and last day shown. */
  from: IsoDate;
  to: IsoDate;
  /** Minutes of study in the days shown, up to today. */
  totalMinutes: number;
  /** Days shown with at least STUDY_DAY_MINUTES of study. */
  activeDays: number;
  /** The most minutes on one day shown. */
  peakMinutes: number;
  /** Current and longest streak, over every day given. */
  streak: Streak;
}

/** The shade of a day's minutes. */
export function minuteLevel(minutes: number): CalendarLevel {
  let level: CalendarLevel = 0;
  for (const [index, from] of STUDY_MINUTE_BANDS.entries()) {
    if (minutes >= from) level = (index + 1) as CalendarLevel;
  }
  return level;
}

/** Monday = 0 … Sunday = 6. */
function weekday(date: IsoDate): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/**
 * Minutes per day from any list of (day, minutes) pairs: pairs for the same
 * day are added, invalid days and minutes that are not positive numbers are
 * dropped, whole minutes only, and a day holds at most MAX_DAY_MINUTES.
 */
export function minutesPerDay(entries: Iterable<readonly [string, number]>): Map<IsoDate, number> {
  const days = new Map<IsoDate, number>();
  for (const [date, minutes] of entries) {
    if (!isIsoDate(date) || !Number.isFinite(minutes) || minutes <= 0) continue;
    const day = date as IsoDate;
    days.set(day, Math.min(MAX_DAY_MINUTES, (days.get(day) ?? 0) + Math.floor(minutes)));
  }
  return days;
}

/** The calendar for `today` from the minutes studied per day. */
export function studyCalendar(
  minutesByDay: ReadonlyMap<IsoDate, number>,
  today: IsoDate,
  weekCount: number = STUDY_CALENDAR_WEEKS,
): StudyCalendar {
  const count = Math.max(1, Math.min(Math.floor(weekCount), 53));
  const from = addDays(today, -(weekday(today) + (count - 1) * 7));
  const days: CalendarDay[] = Array.from({ length: count * 7 }, (_, index) => {
    const date = addDays(from, index);
    const future = daysBetween(today, date) > 0;
    const minutes = future ? 0 : Math.max(0, Math.floor(minutesByDay.get(date) ?? 0));
    return { date, minutes, level: minuteLevel(minutes), future, today: date === today };
  });
  const weeks: CalendarDay[][] = [];
  for (let index = 0; index < days.length; index += 7) weeks.push(days.slice(index, index + 7));
  const studyDays = [...minutesByDay]
    .filter(([, minutes]) => minutes >= STUDY_DAY_MINUTES)
    .map(([day]) => day);
  return {
    weeks,
    from,
    to: days.at(-1)!.date,
    totalMinutes: days.reduce((sum, day) => sum + day.minutes, 0),
    activeDays: days.filter((day) => day.minutes >= STUDY_DAY_MINUTES).length,
    peakMinutes: Math.max(0, ...days.map((day) => day.minutes)),
    streak: streakOf(studyDays, today),
  };
}
