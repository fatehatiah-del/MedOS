import { default_w } from "ts-fsrs";

import type { CardSchedule } from "./index";

/*
 * The memory model behind FSRS, as plain formulas MedOS can show and test.
 *
 * A card's memory has three numbers. Stability S is the number of days after
 * which recall falls to 90 %. Difficulty D (1–10) is how hard the card is to
 * make stable. Retrievability R is the chance of recalling it right now, and
 * falls with time along the forgetting curve
 *
 *   R(t, S) = (1 + F · t / S)^(−d),   with F = 0.9^(−1/d) − 1,
 *
 * so that R(S, S) = 90 % for any decay d. FSRS-4.5 and FSRS-5 fix d = 0.5
 * (F = 19/81); FSRS-6, which MedOS schedules with through ts-fsrs, learns d
 * and ships 0.1542 as its default. Solving the curve for t gives the interval
 * at which recall falls to a desired retention r:
 *
 *   I(r, S) = S / F · (r^(−1/d) − 1).
 *
 * Everything here is pure and works in fractional days.
 */

const DAY_MS = 86_400_000;

/** The decay of the forgetting curve in the parameters MedOS schedules with (FSRS-6 default). */
export const DEFAULT_DECAY: number = default_w[20] ?? 0.5;
/** The decay FSRS-4.5 and FSRS-5 use. */
export const FSRS5_DECAY = 0.5;

/** The desired retention a user may choose: lower stops teaching, higher multiplies reviews. */
export const RETENTION_RANGE = { min: 0.7, max: 0.97 } as const;
/** Desired retention when the user has not chosen one. */
export const DEFAULT_RETENTION = 0.9;

/** Whether a value is a desired retention MedOS accepts. */
export function isValidRetention(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= RETENTION_RANGE.min &&
    value <= RETENTION_RANGE.max
  );
}

/**
 * A desired retention to schedule with: the default when missing or not a
 * number, held inside the accepted range, and rounded to whole percent so the
 * same choice always gives the same schedule.
 */
export function normaliseRetention(value?: number | null): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_RETENTION;
  const held = Math.min(RETENTION_RANGE.max, Math.max(RETENTION_RANGE.min, value));
  return Math.round(held * 100) / 100;
}

/** F for a decay d: the factor that makes R(S, S) = 0.9. */
export const curveFactor = (decay: number = DEFAULT_DECAY): number => 0.9 ** (-1 / decay) - 1;

/** R(t, S): the chance of recalling a card `elapsedDays` after its last review. */
export function forgettingCurve(
  elapsedDays: number,
  stability: number,
  decay: number = DEFAULT_DECAY,
): number {
  if (!(stability > 0)) return 0;
  const t = Math.max(0, elapsedDays);
  return (1 + (curveFactor(decay) * t) / stability) ** -decay;
}

/** I(r, S): days after a review at which recall falls to `retention`. */
export function intervalForRetention(
  stability: number,
  retention: number,
  decay: number = DEFAULT_DECAY,
): number {
  if (!(stability > 0)) return 0;
  return (stability / curveFactor(decay)) * (retention ** (-1 / decay) - 1);
}

export interface MemoryState {
  /** Days for recall to fall to 90 %. */
  stability: number;
  /** 1 (easy) to 10 (hard). */
  difficulty: number;
  /** Chance of recall now (0–1); null for a card never reviewed. */
  retrievability: number | null;
  /** Days since the last review; null for a card never reviewed. */
  elapsedDays: number | null;
  /** Days until the card is due; negative when overdue. */
  daysUntilDue: number;
  /** Days from the last review until recall falls to the desired retention; null for a new card. */
  intervalAtRetention: number | null;
}

/** The memory of one card at `now`, for showing and for ranking. */
export function memoryState(
  schedule: CardSchedule,
  now: Date,
  options: { desiredRetention?: number } = {},
): MemoryState {
  const reviewed = schedule.state !== "new" && schedule.lastReview !== null;
  const elapsedDays = reviewed
    ? Math.max(0, (now.getTime() - schedule.lastReview!.getTime()) / DAY_MS)
    : null;
  return {
    stability: schedule.stability,
    difficulty: schedule.difficulty,
    retrievability: elapsedDays === null ? null : forgettingCurve(elapsedDays, schedule.stability),
    elapsedDays,
    daysUntilDue: (schedule.due.getTime() - now.getTime()) / DAY_MS,
    intervalAtRetention: reviewed
      ? intervalForRetention(schedule.stability, normaliseRetention(options.desiredRetention))
      : null,
  };
}
