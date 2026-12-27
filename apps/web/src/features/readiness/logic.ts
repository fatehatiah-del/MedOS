import type { ReadinessCourse, ReadinessData } from "@medos/database";
import {
  type ActivityHeatmap,
  type Readiness,
  type SystemAccuracy,
  type Weakness,
  accuracyBySystem,
  activeDaysWithin,
  activityHeatmap,
  readinessOf,
} from "@medos/study-engine";

import { smartStudyHref } from "@/features/smart-study/filter";

/*
 * The readiness dashboard's view, built from the user's own data: the
 * semester's readiness and each course's, the activity heatmap, accuracy by
 * organ system, and the weak areas with a link to drill each one.
 */

/** Days of activity the consistency component looks back over. */
export const CONSISTENCY_DAYS = 14;
/** Weeks the heatmap shows. */
export const HEATMAP_WEEKS = 26;

export interface CourseLink {
  id: string;
  slug: string;
  shortName: string;
  colorToken: string | null;
}

export interface SpecialtyRow {
  course: CourseLink;
  readiness: Readiness;
  mcqAnswered: number;
  /** Whole percentages, null without data. */
  mcqAccuracy: number | null;
  retention30: number | null;
  reviews30: number;
  overdueCards: number;
  completedLectures: number;
  lectures: number;
}

export interface DrillLink {
  key: string;
  label: string;
  kind: Weakness["kind"];
  course: CourseLink | null;
  /** First piece of evidence, shown beside the link. */
  reason: string;
  /** Smart Study, filtered to the weak area's course and its topic or lecture. */
  href: string;
  action: string;
}

export interface ReadinessView {
  semester: Readiness;
  specialties: SpecialtyRow[];
  heatmap: ActivityHeatmap;
  systems: SystemAccuracy[];
  drills: DrillLink[];
}

const share = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : null;

type Counts = Omit<ReadinessCourse, "id" | "slug" | "name" | "shortName" | "colorToken">;

const COUNT_KEYS = [
  "lectures",
  "completedLectures",
  "mcqAnswered",
  "mcqCorrect",
  "reviews30",
  "remembered30",
  "recallRated",
  "recallGoodOrEasy",
  "reviewedCards",
  "overdueCards",
] as const satisfies readonly (keyof Counts)[];

/** The semester's counts: every course's added together. */
export function totalCounts(courses: readonly ReadinessCourse[]): Counts {
  const total = Object.fromEntries(COUNT_KEYS.map((key) => [key, 0])) as Counts;
  for (const course of courses) for (const key of COUNT_KEYS) total[key] += course[key];
  return total;
}

/**
 * Where to drill a weak area, and what to call the link: Smart Study,
 * filtered to the course and to the weak topic, or to the lecture for weak
 * lectures and marked concepts. A concept without a lecture opens the course.
 */
export function drillTarget(
  weakness: Pick<Weakness, "kind" | "label" | "lectureId">,
  course: CourseLink | undefined,
): { href: string; action: string } | null {
  if (!course) return null;
  if (weakness.kind === "topic") {
    return {
      href: smartStudyHref({ course: course.slug, topic: weakness.label }),
      action: "Drill topic",
    };
  }
  if (weakness.lectureId) {
    return {
      href: smartStudyHref({ course: course.slug, lecture: weakness.lectureId }),
      action: "Drill lecture",
    };
  }
  return { href: smartStudyHref({ course: course.slug }), action: "Drill course" };
}

export function buildReadinessView(
  data: ReadinessData,
  weaknesses: readonly Weakness[],
  now: Date,
  timeZone: string,
  options: { drillLimit?: number } = {},
): ReadinessView {
  const links = new Map<string, CourseLink>(
    data.courses.map(({ id, slug, shortName, colorToken }) => [
      id,
      { id, slug, shortName, colorToken },
    ]),
  );
  const activeDays = (courseId?: string) =>
    activeDaysWithin(
      courseId ? data.events.filter((event) => event.courseId === courseId) : data.events,
      now,
      CONSISTENCY_DAYS,
      timeZone,
    );

  const specialties: SpecialtyRow[] = data.courses.map((course) => ({
    course: links.get(course.id)!,
    readiness: readinessOf({
      ...course,
      activeDays: activeDays(course.id),
      consistencyDays: CONSISTENCY_DAYS,
    }),
    mcqAnswered: course.mcqAnswered,
    mcqAccuracy: share(course.mcqCorrect, course.mcqAnswered),
    retention30: share(course.remembered30, course.reviews30),
    reviews30: course.reviews30,
    overdueCards: course.overdueCards,
    completedLectures: course.completedLectures,
    lectures: course.lectures,
  }));

  const drills = weaknesses.flatMap((weakness): DrillLink[] => {
    const course = links.get(weakness.courseId);
    const target = drillTarget(weakness, course);
    if (!target) return [];
    return [
      {
        key: weakness.key,
        label: weakness.label,
        kind: weakness.kind,
        course: course ?? null,
        reason: weakness.evidence[0]?.text ?? "",
        ...target,
      },
    ];
  });

  return {
    semester: readinessOf({
      ...totalCounts(data.courses),
      activeDays: activeDays(),
      consistencyDays: CONSISTENCY_DAYS,
    }),
    specialties,
    heatmap: activityHeatmap(data.events, now, { weeks: HEATMAP_WEEKS, timeZone }),
    systems: accuracyBySystem(data.questions),
    drills: drills.slice(0, options.drillLimit ?? 12),
  };
}
