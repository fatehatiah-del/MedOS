import type { SmartQueueEntry, UserScope } from "@medos/database";
import { RETENTION_RANGE, type ReviewForecast } from "@medos/fsrs";
import { z } from "zod";

import { courseHref } from "@/config/navigation";
import { lectureHref } from "@/features/courses/progress";

/*
 * Smart Study as the page and its one Server Function use it: saving the
 * desired retention (untrusted input, whole percent), and turning the
 * forecast and queue into what the page shows.
 */

/** A course's flashcard review session (as on the Flashcards page). */
const reviewHref = (courseSlug: string) => `/flashcards/${courseSlug}/review`;

export type ActionResult = { ok: true } | { ok: false; error: string };

export const RETENTION_PERCENT = {
  min: Math.round(RETENTION_RANGE.min * 100),
  max: Math.round(RETENTION_RANGE.max * 100),
} as const;

export const MESSAGES = {
  retention: `Choose a target between ${RETENTION_PERCENT.min}% and ${RETENTION_PERCENT.max}%.`,
} as const;

export async function setRetention(scope: UserScope, input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({ percent: z.number().int().min(RETENTION_PERCENT.min).max(RETENTION_PERCENT.max) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: MESSAGES.retention };
  const saved = await scope.flashcardSettings.setDesiredRetention(parsed.data.percent / 100);
  return saved ? { ok: true } : { ok: false, error: MESSAGES.retention };
}

/** "84%" for a chance between 0 and 1; "–" when there is nothing to measure. */
export const percentLabel = (value: number | null): string =>
  value === null ? "–" : `${Math.round(value * 100)}%`;

export interface ForecastRow {
  label: string;
  due: number;
}

/** One row per forecast day: "Today", "Tomorrow", then "Sat 26 Dec". */
export function forecastRows(forecast: ReviewForecast, timeZone: string): ForecastRow[] {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return forecast.days.map((day, index) => ({
    label: index === 0 ? "Today" : index === 1 ? "Tomorrow" : format.format(day.start),
    due: day.due,
  }));
}

export interface QueueLink {
  href: string;
  label: string;
}

/** What each queue entry offers: its course's review session and its lecture. */
export function queueLinks(entry: SmartQueueEntry): QueueLink[] {
  const links: QueueLink[] = [];
  if (entry.action !== "practise-mcq") {
    links.push({
      href: reviewHref(entry.course.slug),
      label: `Review ${entry.course.shortName} cards`,
    });
  }
  links.push(
    entry.lecture
      ? { href: lectureHref(entry.course.slug, entry.lecture.id), label: "Open lecture" }
      : { href: courseHref(entry.course.slug), label: `Open ${entry.course.shortName}` },
  );
  return links;
}

/** Queue entries grouped by course, in the queue's order of first appearance. */
export function byCourse(queue: readonly SmartQueueEntry[]) {
  const groups = new Map<
    string,
    { course: SmartQueueEntry["course"]; entries: SmartQueueEntry[] }
  >();
  for (const entry of queue) {
    const group = groups.get(entry.course.id) ?? { course: entry.course, entries: [] };
    group.entries.push(entry);
    groups.set(entry.course.id, group);
  }
  return [...groups.values()];
}
