import type { SmartQueueEntry } from "@medos/database";
import { HEATMAP_SYSTEMS, type SystemLabel, systemOfQueueItem } from "@medos/study-engine";

/*
 * Smart Study narrowed to one cell of the weak-topic heatmap: a course and an
 * organ system, as `/smart-study?course=<slug>&system=<organ system>`. The
 * queue keeps the entries of that course whose topic or lecture the shared
 * organ-system rules place in that system, the same rule the heatmap uses.
 *
 * PR #15 adds `?course=&topic=&lecture=` (features/smart-study/filter.ts);
 * `course` here means the same thing, so after #15 merges `system` becomes
 * one more field of that filter.
 */

export const SMART_STUDY_HREF = "/smart-study";

export interface SystemFilter {
  /** Course slug. */
  course: string | null;
  system: SystemLabel | null;
}

/** The longest course slug read from the URL. */
const MAX_PARAM_LENGTH = 200;

type SearchParams = Record<string, string | string[] | undefined>;

function read(params: SearchParams, name: string): string | null {
  const raw = params[name];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value && value.length <= MAX_PARAM_LENGTH ? value : null;
}

/** The filter in Smart Study's search params; an unknown organ system is ignored. */
export function parseSystemFilter(params: SearchParams): SystemFilter {
  const system = read(params, "system");
  return {
    course: read(params, "course"),
    system: HEATMAP_SYSTEMS.find((label) => label === system) ?? null,
  };
}

export const isSystemFiltered = (filter: SystemFilter): boolean =>
  filter.course !== null || filter.system !== null;

/** `/smart-study` with the filter in its search params. */
export function systemFilterHref(filter: Partial<SystemFilter> = {}): string {
  const params = new URLSearchParams();
  if (filter.course) params.set("course", filter.course);
  if (filter.system) params.set("system", filter.system);
  const query = params.toString();
  return query ? `${SMART_STUDY_HREF}?${query}` : SMART_STUDY_HREF;
}

export function matchesSystemFilter(entry: SmartQueueEntry, filter: SystemFilter): boolean {
  if (filter.course !== null && entry.course.slug !== filter.course) return false;
  if (filter.system !== null && systemOfQueueItem(entry) !== filter.system) return false;
  return true;
}

/** The queue entries in the area, in queue order. */
export function filterBySystem(
  queue: readonly SmartQueueEntry[],
  filter: SystemFilter,
): SmartQueueEntry[] {
  return isSystemFiltered(filter)
    ? queue.filter((entry) => matchesSystemFilter(entry, filter))
    : [...queue];
}
