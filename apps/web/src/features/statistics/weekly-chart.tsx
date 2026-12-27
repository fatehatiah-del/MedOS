"use client";

import type { WeeklyStudy } from "@medos/database";
import { formatMinutes } from "@medos/shared";
import dynamic from "next/dynamic";
import { useId } from "react";

import { type WeekBar, dateLabel } from "./weekly-format";

// Loaded after the page, into a box of fixed height, so the layout does not move.
const WeeklyBars = dynamic(() => import("./weekly-bars").then((module) => module.WeeklyBars), {
  ssr: false,
});

/*
 * Study time per teaching week: one series, one hue, one axis. Bars are thin
 * with a rounded data end, the grid and axes stay quiet, every bar has a
 * tooltip, and the same numbers are available as a table for screen readers.
 * With nothing recorded there is no chart, only a sentence saying so.
 */

export function WeeklyChart({
  weeks,
  currentWeek,
  label,
}: {
  weeks: readonly WeeklyStudy[];
  /** The week to mark as current, if the term is under way. */
  currentWeek: number | null;
  /** What the bars count, for the accessible description. */
  label: string;
}) {
  const id = useId();
  const total = weeks.reduce((sum, week) => sum + week.minutes, 0);
  if (total === 0) {
    return (
      <p className="text-sm text-fg-muted">
        No study recorded yet. Time from the study timer appears here, week by week.
      </p>
    );
  }
  // Show the term up to the current week (or all of it once it is over).
  const shown = currentWeek ? weeks.slice(0, Math.max(currentWeek, 1)) : weeks;
  const data: WeekBar[] = shown.map((week) => ({
    name: `W${week.week}`,
    minutes: week.minutes,
    start: week.start,
    current: week.week === currentWeek,
  }));

  return (
    <figure className="space-y-2">
      <div aria-hidden="true" className="h-48 w-full">
        <WeeklyBars data={data} />
      </div>
      <figcaption id={id} className="text-xs text-fg-subtle">
        {label}: {formatMinutes(total)} in total. Active time only, from the study timer.
      </figcaption>
      <table className="sr-only" aria-describedby={id}>
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            <th scope="col">Starting</th>
            <th scope="col">Study time</th>
          </tr>
        </thead>
        <tbody>
          {data.map((week) => (
            <tr key={week.name}>
              <th scope="row">{week.name.slice(1)}</th>
              <td>{dateLabel(week.start)}</td>
              <td>{formatMinutes(week.minutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
