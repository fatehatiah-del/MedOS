import type { CardSchedule } from "./index";
import { DEFAULT_RETENTION, forgettingCurve, normaliseRetention } from "./memory";

/*
 * The review forecast: how many cards fall due on each coming day, and how
 * well the cards already learnt are remembered now. Days are given by the
 * caller as their start instants, so the forecast follows the user's own
 * time zone and calendar (including daylight-saving days of 23 or 25 hours).
 */

export type ForecastCard = Pick<CardSchedule, "due" | "state" | "stability" | "lastReview">;

export interface ForecastDay {
  /** The day's first instant. */
  start: Date;
  /** Learnt cards that fall due during the day (after `now` for the first day). */
  due: number;
}

export interface ReviewForecast {
  /** Learnt cards due at or before `now`. */
  overdue: number;
  days: ForecastDay[];
  /** Learnt cards due after the last day of the forecast. */
  later: number;
  /** Cards never reviewed; they enter through the daily new-card limit, not the forecast. */
  fresh: number;
  /** Mean chance of recall now over learnt cards; null when none are learnt. */
  averageRetrievability: number | null;
  /** Learnt cards whose chance of recall now is below the desired retention. */
  belowTarget: number;
}

const DAY_MS = 86_400_000;

/**
 * The forecast for `dayStarts.length - 1` days: day i runs from
 * `dayStarts[i]` up to `dayStarts[i + 1]`. `dayStarts` must be increasing.
 */
export function reviewForecast(
  cards: readonly ForecastCard[],
  options: { now: Date; dayStarts: readonly Date[]; desiredRetention?: number },
): ReviewForecast {
  const { now, dayStarts } = options;
  for (let i = 1; i < dayStarts.length; i++) {
    if (dayStarts[i]!.getTime() <= dayStarts[i - 1]!.getTime()) {
      throw new RangeError("Forecast days must be in increasing order.");
    }
  }
  const target = normaliseRetention(options.desiredRetention ?? DEFAULT_RETENTION);
  const days: ForecastDay[] = dayStarts.slice(0, -1).map((start) => ({ start, due: 0 }));
  const end = dayStarts.at(-1)?.getTime() ?? Number.NEGATIVE_INFINITY;
  let overdue = 0;
  let later = 0;
  let fresh = 0;
  let learnt = 0;
  let recallSum = 0;
  let belowTarget = 0;

  for (const card of cards) {
    if (card.state === "new" || card.lastReview === null) {
      fresh++;
      continue;
    }
    learnt++;
    const recall = forgettingCurve(
      (now.getTime() - card.lastReview.getTime()) / DAY_MS,
      card.stability,
    );
    recallSum += recall;
    if (recall < target) belowTarget++;

    const due = card.due.getTime();
    if (due <= now.getTime()) {
      overdue++;
    } else if (due >= end) {
      later++;
    } else {
      // The last day whose start is at or before the due time; before the first day counts as day 0.
      let index = 0;
      for (let i = days.length - 1; i >= 0; i--) {
        if (dayStarts[i]!.getTime() <= due) {
          index = i;
          break;
        }
      }
      days[index]!.due++;
    }
  }

  return {
    overdue,
    days,
    later,
    fresh,
    averageRetrievability: learnt > 0 ? recallSum / learnt : null,
    belowTarget,
  };
}
