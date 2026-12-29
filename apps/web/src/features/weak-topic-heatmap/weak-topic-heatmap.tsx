"use client";

import type { HeatBand, HeatCell, WeakTopicHeatmap } from "@medos/study-engine";
import { SectionHeading, Surface, cn } from "@medos/ui";
import Link from "next/link";
import { useId } from "react";

import { pluralKey } from "@/i18n/catalog";
import { type Translate, useT } from "@/i18n/locale";

import { systemFilterHref } from "../smart-study/system-filter";
import { BAND_KEYS, SYSTEM_KEYS } from "./labels";

/*
 * Weak areas as a table: courses down, organ systems across. Each cell with
 * evidence is a link into Smart Study narrowed to that course and system.
 * The band is written in the cell, so colour is never the only cue, and the
 * link's name carries the evidence behind it in words.
 */

const BAND_CLASS: Record<HeatBand, string> = {
  weak: "bg-danger-soft border-danger/40",
  developing: "bg-warning-soft border-warning/40",
  secure: "bg-success-soft border-success/40",
  "too-few": "bg-subtle border-border",
  none: "border-transparent",
};

const LEGEND: readonly HeatBand[] = ["weak", "developing", "secure", "too-few"];

export interface HeatmapCourse {
  id: string;
  slug: string;
  shortName: string;
}

/** The evidence of a cell in words: MCQ, flashcards and the most-missed topics. */
export function cellDetails(t: Translate, cell: HeatCell): string[] {
  const parts: string[] = [];
  if (cell.mcq.answered > 0) {
    parts.push(
      `${t("weak.cell.mcq", {
        correct: cell.mcq.correct,
        answered: cell.mcq.answered,
        accuracy: cell.mcq.accuracy ?? 0,
        misses: cell.mcq.misses,
      })}.`,
    );
  }
  if (cell.cards.learnt > 0 || cell.cards.lapses > 0) {
    parts.push(
      `${t("weak.cell.cards", {
        belowTarget: cell.cards.belowTarget,
        learnt: cell.cards.learnt,
        lapses: cell.cards.lapses,
      })}.`,
    );
  }
  const missed = cell.mcq.misses > 0 ? cell.topics.slice(0, 3) : [];
  if (missed.length > 0) parts.push(`${t("weak.cell.topics", { topics: missed.join(", ") })}.`);
  return parts;
}

/** The short figure shown in a cell: MCQ accuracy, else the share of fading cards. */
export function cellFigure(t: Translate, cell: HeatCell): string | null {
  if (cell.mcq.accuracy !== null && cell.mcq.band !== "too-few") {
    return t("weak.short.mcq", { accuracy: cell.mcq.accuracy });
  }
  if (cell.cards.fadingShare !== null && cell.cards.band !== "too-few") {
    return t("weak.short.cards", { share: cell.cards.fadingShare });
  }
  return null;
}

export function WeakTopicHeatmapView({
  heatmap,
  courses,
}: {
  heatmap: WeakTopicHeatmap;
  courses: readonly HeatmapCourse[];
}) {
  const t = useT();
  const headingId = useId();
  const rulesId = useId();
  const courseById = new Map(courses.map((course) => [course.id, course]));

  return (
    <section aria-labelledby={headingId} className="space-y-3.5">
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <SectionHeading id={headingId}>{t("weak.title")}</SectionHeading>
        {heatmap.rows.length > 0 ? (
          <span className="text-[13px] text-fg-subtle">
            {t(pluralKey("weak.weakCount", heatmap.weakCells), { count: heatmap.weakCells })}
          </span>
        ) : null}
      </div>
      <p className="text-sm text-fg-muted">{t("weak.description")}</p>

      {heatmap.rows.length === 0 ? (
        <Surface padding="md">
          <p className="text-sm text-fg-muted">{t("weak.empty")}</p>
        </Surface>
      ) : (
        <Surface padding="md" className="space-y-3">
          <div
            role="region"
            aria-label={t("weak.scrollRegion")}
            tabIndex={0}
            className="overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <table
              className="w-full border-separate border-spacing-1 text-[12px]"
              aria-describedby={rulesId}
            >
              <caption className="sr-only">{t("weak.caption")}</caption>
              <thead>
                <tr>
                  <th scope="col" className="px-1 text-left font-medium text-fg-muted">
                    {t("weak.course")}
                  </th>
                  {heatmap.systems.map((system) => (
                    <th
                      key={system}
                      scope="col"
                      className="min-w-24 px-1 text-left align-bottom font-medium text-fg-muted"
                    >
                      {t(SYSTEM_KEYS[system])}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmap.rows.map((row) => {
                  const course = courseById.get(row.courseId);
                  if (!course) return null;
                  return (
                    <tr key={row.courseId}>
                      <th scope="row" className="px-1 text-left text-[13px] font-medium text-fg">
                        {course.shortName}
                      </th>
                      {row.cells.map((cell) => (
                        <td key={cell.system} className="p-0">
                          <Cell
                            t={t}
                            cell={cell}
                            course={course}
                            systemLabel={t(SYSTEM_KEYS[cell.system])}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-fg-muted">
            <span className="font-medium">{t("weak.legend")}</span>
            <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {LEGEND.map((band) => (
                <li key={band} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn("block size-3.5 rounded-[3px] border", BAND_CLASS[band])}
                  />
                  {t(BAND_KEYS[band])}
                </li>
              ))}
            </ul>
          </div>
          <p id={rulesId} className="text-[12px] leading-relaxed text-fg-subtle">
            {t("weak.rules")}
          </p>
        </Surface>
      )}
    </section>
  );
}

function Cell({
  t,
  cell,
  course,
  systemLabel,
}: {
  t: Translate;
  cell: HeatCell;
  course: HeatmapCourse;
  systemLabel: string;
}) {
  const band = t(BAND_KEYS[cell.band]);
  if (cell.band === "none") {
    return (
      <span className="block px-2 py-1.5 text-fg-subtle">
        <span aria-hidden="true">—</span>
        <span className="sr-only">{band}</span>
      </span>
    );
  }
  const figure = cellFigure(t, cell);
  const details = cellDetails(t, cell);
  return (
    <Link
      href={systemFilterHref({ course: course.slug, system: cell.system })}
      title={details.join(" ")}
      data-band={cell.band}
      className={cn(
        "block rounded-md border px-2 py-1.5 text-fg transition-colors duration-150",
        "hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
        BAND_CLASS[cell.band],
      )}
    >
      <span className="block font-medium">{band}</span>{" "}
      {figure ? <span className="block tabular-nums">{figure}</span> : null}{" "}
      <span className="sr-only">
        {[
          t("weak.cell.context", { course: course.shortName, system: systemLabel }),
          ...details,
          t("weak.cell.openHint"),
        ].join(" ")}
      </span>
    </Link>
  );
}
