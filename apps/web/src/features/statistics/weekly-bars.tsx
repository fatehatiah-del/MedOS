"use client";

import { formatMinutes } from "@medos/shared";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { type WeekBar, dateLabel } from "./weekly-format";

/*
 * The bars of the weekly study chart. Recharts is large, so this part is
 * loaded on its own after the page; the figure around it (caption and the
 * table screen readers use) renders straight away.
 */

const hours = (minutes: number) =>
  minutes === 0 ? "0" : `${Math.round((minutes / 60) * 10) / 10}h`;

export function WeeklyBars({ data }: { data: WeekBar[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        margin={{ top: 8, right: 4, bottom: 0, left: -12 }}
        barCategoryGap="28%"
      >
        <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="0" />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={{ stroke: "var(--color-border-strong)" }}
          tick={{ fill: "var(--color-fg-subtle)", fontSize: 11 }}
          interval="preserveStartEnd"
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={44}
          tick={{ fill: "var(--color-fg-subtle)", fontSize: 11 }}
          tickFormatter={hours}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ fill: "var(--color-hover)" }}
          content={({ active, payload }) => {
            const point = active ? payload?.[0]?.payload : null;
            if (!point) return null;
            return (
              <div className="rounded-lg border border-border bg-surface px-3 py-2 text-[12.5px] shadow-lg">
                <p className="font-medium text-fg">
                  Week {point.name.slice(1)}
                  {point.current ? " (this week)" : ""}
                </p>
                <p className="text-fg-muted">From {dateLabel(point.start)}</p>
                <p className="mt-1 text-fg tabular-nums">{formatMinutes(point.minutes)} studied</p>
              </div>
            );
          }}
        />
        <Bar dataKey="minutes" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
