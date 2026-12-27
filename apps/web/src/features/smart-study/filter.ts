import type { SmartQueueEntry } from "@medos/database";

/*
 * Smart Study narrowed to one weak area: a course, and within it a topic or a
 * lecture. The Readiness dashboard's Drill links open Smart Study this way,
 * so the queue shows only what that weak area needs. The filter lives in the
 * URL, so a drill link can be bookmarked and the browser's Back works.
 */

export const SMART_STUDY_HREF = "/smart-study";

export interface SmartStudyFilter {
  /** Course slug. */
  course: string | null;
  /** MCQ topic name, compared ignoring case and spacing. */
  topic: string | null;
  /** Lecture id. */
  lecture: string | null;
}

export const NO_FILTER: SmartStudyFilter = { course: null, topic: null, lecture: null };

/** The longest value read from the URL; longer ones are ignored. */
const MAX_PARAM_LENGTH = 200;

type SearchParams = Record<string, string | string[] | undefined>;

function readParam(params: SearchParams, name: keyof SmartStudyFilter): string | null {
  const raw = params[name];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value && value.length <= MAX_PARAM_LENGTH ? value : null;
}

/** The filter in a Smart Study URL's search params. Unknown params are ignored. */
export function parseSmartStudyFilter(params: SearchParams): SmartStudyFilter {
  return {
    course: readParam(params, "course"),
    topic: readParam(params, "topic"),
    lecture: readParam(params, "lecture"),
  };
}

export const isFiltered = (filter: SmartStudyFilter): boolean =>
  filter.course !== null || filter.topic !== null || filter.lecture !== null;

/** `/smart-study`, with the given filter in its search params. */
export function smartStudyHref(filter: Partial<SmartStudyFilter> = {}): string {
  const params = new URLSearchParams();
  for (const name of ["course", "topic", "lecture"] as const) {
    const value = filter[name]?.trim();
    if (value) params.set(name, value);
  }
  const query = params.toString();
  return query ? `${SMART_STUDY_HREF}?${query}` : SMART_STUDY_HREF;
}

/** Topic names as the queue keys them: lower case, spacing collapsed. */
export const normalTopic = (label: string): string =>
  label.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Whether a queue entry belongs to the weak area. A topic filter keeps that
 * topic's entry; a lecture filter keeps the lecture's entry and topics whose
 * questions all come from it. Every part of the filter must hold.
 */
export function matchesFilter(entry: SmartQueueEntry, filter: SmartStudyFilter): boolean {
  if (filter.course !== null && entry.course.slug !== filter.course) return false;
  if (filter.lecture !== null && entry.lectureId !== filter.lecture) return false;
  if (filter.topic !== null) {
    if (entry.kind !== "topic" || normalTopic(entry.label) !== normalTopic(filter.topic)) {
      return false;
    }
  }
  return true;
}

/** The queue entries in the weak area, in queue order. */
export function filterQueue(
  queue: readonly SmartQueueEntry[],
  filter: SmartStudyFilter,
): SmartQueueEntry[] {
  return isFiltered(filter) ? queue.filter((entry) => matchesFilter(entry, filter)) : [...queue];
}

/**
 * How the page names the filter: "Pharm · Beta blockers". The course is
 * named by its short name when the user has it; a lecture by its title when
 * one of the matching entries carries it.
 */
export function filterLabel(
  filter: SmartStudyFilter,
  courses: readonly { slug: string; shortName: string }[],
  matches: readonly SmartQueueEntry[],
): string {
  const parts: string[] = [];
  if (filter.course !== null) {
    parts.push(courses.find((course) => course.slug === filter.course)?.shortName ?? filter.course);
  }
  if (filter.topic !== null) parts.push(filter.topic);
  if (filter.lecture !== null) {
    const lecture = matches.find((entry) => entry.lecture?.id === filter.lecture)?.lecture;
    parts.push(lecture ? `Lecture ${lecture.number}: ${lecture.title}` : "One lecture");
  }
  return parts.join(" · ");
}
