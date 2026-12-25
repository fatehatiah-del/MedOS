import { CURRENT_SEMESTER } from "@medos/shared";
import { PageHeader, Section } from "@medos/ui";
import type { Metadata } from "next";
import Link from "next/link";

import { CourseMark } from "@/components/course-mark";
import { lectureHref } from "@/features/courses/progress";
import { ActivityHeatmapView } from "@/features/readiness/activity-heatmap";
import { buildReadinessView } from "@/features/readiness/logic";
import { ReadinessBreakdown, ReadinessIndex } from "@/features/readiness/readiness-breakdown";
import { getWorkspace } from "@/server/workspace";

export const metadata: Metadata = { title: "Readiness" };

const percent = (value: number | null) => (value === null ? "—" : `${value}%`);

const cell = "px-4 py-2.5 text-right text-fg-muted tabular-nums";
const head = "px-4 py-2.5 text-right font-medium";

export default async function ReadinessPage() {
  const { scope } = await getWorkspace();
  const now = new Date();
  const [data, weaknesses] = await Promise.all([
    scope.readiness.overview(now),
    scope.statistics.weaknesses(),
  ]);
  const view = buildReadinessView(data, weaknesses, now, CURRENT_SEMESTER.timeZone);
  const courseSlug = new Map(data.courses.map((course) => [course.id, course.slug]));

  return (
    <div className="space-y-12">
      <PageHeader
        title="Readiness"
        description="How ready your recorded study says you are, and where to practise next. Every number shows the counts behind it."
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 @4xl:grid-cols-[minmax(0,1fr)_340px] @4xl:gap-14">
        <Section title={`${CURRENT_SEMESTER.label} readiness`}>
          <div className="space-y-5">
            <ReadinessIndex readiness={view.semester} />
            <ReadinessBreakdown readiness={view.semester} />
          </div>
        </Section>

        <Section title="Weak areas to drill">
          {view.drills.length === 0 ? (
            <p className="text-sm text-fg-muted">
              No weak areas yet. They appear once your answers, ratings or lapses meet a weakness
              rule.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
              {view.drills.map((drill) => (
                <li key={drill.key} className="space-y-1 px-4 py-3">
                  <p className="flex items-center gap-2 text-[14px] font-medium text-fg">
                    {drill.course ? <CourseMark token={drill.course.colorToken} /> : null}
                    <span className="truncate">{drill.label}</span>
                  </p>
                  <p className="text-[12.5px] text-fg-muted">
                    {drill.course ? `${drill.course.shortName} · ` : ""}
                    {drill.reason}
                  </p>
                  <Link
                    href={drill.href}
                    className="text-[13px] font-medium text-accent hover:underline"
                  >
                    {drill.action}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title="Daily review activity">
        <ActivityHeatmapView heatmap={view.heatmap} />
      </Section>

      <Section title="By specialty">
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="border-b border-border text-left text-[12px] text-fg-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Course
                </th>
                <th scope="col" className={head}>
                  Readiness
                </th>
                <th scope="col" className={head}>
                  MCQ accuracy
                </th>
                <th scope="col" className={head}>
                  Retention, 30 days
                </th>
                <th scope="col" className={head}>
                  Overdue cards
                </th>
                <th scope="col" className={head}>
                  Lectures complete
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {view.specialties.map((row) => (
                <tr key={row.course.id}>
                  <th scope="row" className="px-4 py-2.5 text-left font-normal">
                    <Link
                      href={`/statistics?course=${row.course.slug}`}
                      className="flex items-center gap-2 text-fg hover:underline"
                    >
                      <CourseMark token={row.course.colorToken} />
                      {row.course.shortName}
                    </Link>
                  </th>
                  <td className={cell}>{row.readiness.index ?? "—"}</td>
                  <td className={cell}>
                    {percent(row.mcqAccuracy)}
                    {row.mcqAnswered > 0 ? (
                      <span className="text-fg-subtle"> · {row.mcqAnswered}</span>
                    ) : null}
                  </td>
                  <td className={cell}>
                    {percent(row.retention30)}
                    {row.reviews30 > 0 ? (
                      <span className="text-fg-subtle"> · {row.reviews30}</span>
                    ) : null}
                  </td>
                  <td className={cell}>
                    {row.overdueCards === 0 ? (
                      "0"
                    ) : (
                      <Link
                        href={`/flashcards/${row.course.slug}/review`}
                        className="text-accent hover:underline"
                      >
                        {row.overdueCards}
                      </Link>
                    )}
                  </td>
                  <td className={cell}>
                    {row.lectures === 0 ? "—" : `${row.completedLectures} / ${row.lectures}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[12px] text-fg-subtle">
          Small numbers after a share are the answers or reviews behind it. A course needs at least
          three measured components for a readiness index.
        </p>
      </Section>

      <Section title="By organ system">
        {view.systems.length === 0 ? (
          <p className="text-sm text-fg-muted">
            No MCQ answers with a topic yet. Systems are matched from each quiz&apos;s own topic
            names.
          </p>
        ) : (
          <div className="space-y-4">
            {view.systems.map((system) => (
              <details
                key={system.system}
                className="rounded-xl border border-border bg-surface px-4 py-3"
              >
                <summary className="flex cursor-pointer items-baseline justify-between gap-4 text-[14px]">
                  <span className="font-medium text-fg">{system.system}</span>
                  <span className="text-fg-muted tabular-nums">
                    {system.accuracy}% · {system.correct} of {system.answered}
                  </span>
                </summary>
                <ul className="mt-2 space-y-1 text-[13px]">
                  {system.topics.map((topic) => {
                    const slug = topic.drillCourseId ? courseSlug.get(topic.drillCourseId) : null;
                    return (
                      <li key={topic.topic} className="flex items-baseline justify-between gap-4">
                        <span className="text-fg">{topic.topic}</span>
                        <span className="flex items-baseline gap-3 text-fg-muted tabular-nums">
                          {topic.accuracy}% · {topic.correct} of {topic.answered}
                          {slug && topic.drillLectureId ? (
                            <Link
                              href={lectureHref(slug, topic.drillLectureId)}
                              className="text-accent hover:underline"
                            >
                              Drill
                            </Link>
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            ))}
            <p className="text-[12px] text-fg-subtle">
              Organ systems are matched from topic names by keyword; a topic that matches none is
              listed as general and unclassified.
            </p>
          </div>
        )}
      </Section>
    </div>
  );
}
