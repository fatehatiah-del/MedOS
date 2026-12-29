import { CURRENT_SEMESTER } from "@medos/shared";
import { weakTopicHeatmap } from "@medos/study-engine";
import { Badge, EmptyState, Notice, PageHeader, Section, Surface } from "@medos/ui";
import { Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { RetentionForm } from "@/features/smart-study/retention-form";
import { byCourse, forecastRows, percentLabel, queueLinks } from "@/features/smart-study/logic";
import {
  filterBySystem,
  isSystemFiltered,
  parseSystemFilter,
} from "@/features/smart-study/system-filter";
import { SystemFilterEmpty, SystemFilterNotice } from "@/features/smart-study/system-filter-notice";
import { WeakTopicHeatmapView } from "@/features/weak-topic-heatmap/weak-topic-heatmap";
import { getWorkspace } from "@/server/workspace";

export const metadata: Metadata = { title: "Smart Study" };

interface SmartStudyPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * What to revise next, from the user's own evidence: weak lectures and
 * topics ranked for exam review, the FSRS review forecast and the target
 * recall the cards are scheduled for. Review itself stays per course.
 * Above the queue, the weak-topic heatmap; each of its cells opens this page
 * narrowed to one course and organ system (`?course=&system=`).
 */
export default async function SmartStudyPage({ searchParams }: SmartStudyPageProps) {
  const filter = parseSystemFilter(await searchParams);
  const { scope, semester } = await getWorkspace();
  const [courses, overview] = await Promise.all([
    scope.courses.list(),
    scope.smartStudy.overview(),
  ]);
  const inSemester = new Set(
    courses.filter((course) => course.semesterId === semester.id).map((course) => course.id),
  );
  const filtered = isSystemFiltered(filter);
  const queue = filterBySystem(
    overview.queue.filter((entry) => inSemester.has(entry.courseId)),
    filter,
  ).slice(0, 30);
  const semesterCourses = courses.filter((course) => inSemester.has(course.id));
  const heatmap = weakTopicHeatmap(
    overview.items,
    semesterCourses.map((course) => course.id),
  );
  const courseForecasts = overview.courseForecasts.filter((row) => inSemester.has(row.course.id));
  const { forecast } = overview;
  const rows = forecastRows(forecast, CURRENT_SEMESTER.timeZone);
  const peak = Math.max(1, ...rows.map((row) => row.due));

  return (
    <div className="space-y-10">
      <PageHeader
        title="Smart Study"
        description="What to revise next, ranked from your own answers and flashcards, and what is coming up for review."
      />

      {filtered ? null : (
        <WeakTopicHeatmapView
          heatmap={heatmap}
          courses={semesterCourses.map(({ id, slug, shortName }) => ({ id, slug, shortName }))}
        />
      )}

      <Section
        title="What to revise next"
        aside={queue.length > 0 ? `${queue.length} items` : null}
      >
        {filtered ? (
          <SystemFilterNotice
            courseName={
              semesterCourses.find((course) => course.slug === filter.course)?.shortName ??
              filter.course
            }
            system={filter.system}
          />
        ) : null}
        {queue.length === 0 && filtered ? (
          <SystemFilterEmpty />
        ) : queue.length === 0 ? (
          <EmptyState
            icon={<Target />}
            title="Nothing stands out yet"
            description="Lectures and topics appear here when cards are overdue or fading, or MCQ answers show a weak spot."
          />
        ) : (
          <div className="space-y-6">
            {byCourse(queue).map(({ course, entries }) => (
              <div key={course.id} className="space-y-2.5">
                <h3 className="text-[13px] font-medium text-fg-muted">{course.name}</h3>
                <ol className="space-y-2.5">
                  {entries.map((entry) => (
                    <li key={entry.key}>
                      <Surface padding="md" className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-medium text-fg">{entry.label}</span>
                          <Badge tone="outline">
                            {entry.kind === "topic" ? "Topic" : "Lecture"}
                          </Badge>
                        </div>
                        <ul className="list-disc space-y-0.5 pl-5 text-sm text-fg-muted">
                          {entry.reasons.map((reason) => (
                            <li key={reason.signal}>{reason.text}</li>
                          ))}
                        </ul>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                          {queueLinks(entry).map((link) => (
                            <Link
                              key={link.href}
                              href={link.href}
                              className="text-accent hover:underline"
                            >
                              {link.label}
                            </Link>
                          ))}
                        </div>
                      </Surface>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Review forecast" aside="Next 14 days">
        <div className="grid gap-3 sm:grid-cols-3">
          <Surface padding="md">
            <p className="text-[13px] text-fg-muted">Overdue now</p>
            <p className="text-2xl font-semibold text-fg tabular-nums">{forecast.overdue}</p>
          </Surface>
          <Surface padding="md">
            <p className="text-[13px] text-fg-muted">Estimated recall now</p>
            <p className="text-2xl font-semibold text-fg tabular-nums">
              {percentLabel(forecast.averageRetrievability)}
            </p>
          </Surface>
          <Surface padding="md">
            <p className="text-[13px] text-fg-muted">Below your target</p>
            <p className="text-2xl font-semibold text-fg tabular-nums">{forecast.belowTarget}</p>
          </Surface>
        </div>
        <Surface padding="md">
          <table className="w-full text-sm">
            <caption className="sr-only">Learnt cards falling due each day</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Cards due</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="w-28 py-1 pr-3 text-left font-normal text-fg-muted">
                    {row.label}
                  </th>
                  <td className="py-1">
                    <div className="flex items-center gap-3">
                      <div
                        aria-hidden="true"
                        className="h-2 rounded-full bg-accent"
                        style={{
                          width: `${(row.due / peak) * 100}%`,
                          minWidth: row.due > 0 ? 4 : 0,
                        }}
                      />
                      <span className="text-fg tabular-nums">{row.due}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[13px] text-fg-subtle">
            {forecast.later} later · {forecast.fresh} new cards wait for the daily new-card limit
          </p>
        </Surface>
        {courseForecasts.length > 1 ? (
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {courseForecasts.map(({ course, forecast: own }) => (
              <li key={course.id} className="flex justify-between gap-3 text-fg-muted">
                <span>{course.name}</span>
                <span className="tabular-nums">
                  {own.overdue} overdue · {own.days.reduce((sum, day) => sum + day.due, 0)} in 14
                  days
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Section>

      <Section title="Target recall">
        <Notice icon={<Target />} title="Spaced repetition with FSRS.">
          Cards are scheduled so you recall them with about this chance when they fall due. A higher
          target brings reviews closer together; a lower one spaces them out. Your current target is{" "}
          {percentLabel(overview.desiredRetention)}.
        </Notice>
        <RetentionForm percent={Math.round(overview.desiredRetention * 100)} />
      </Section>
    </div>
  );
}
