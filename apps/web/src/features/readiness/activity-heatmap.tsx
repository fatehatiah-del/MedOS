import type { ActivityHeatmap, HeatmapDay } from "@medos/study-engine";
import { formatDate } from "@medos/shared";
import { cn } from "@medos/ui";

/*
 * Graded study per day: one square per day, a column per week, Monday at the
 * top. The shade steps in quarters of the busiest day. Screen readers get the
 * totals in words; each square also names its day and counts on hover.
 */

const LEVEL_CLASS: Record<HeatmapDay["level"], string> = {
  0: "bg-subtle",
  1: "bg-accent/25",
  2: "bg-accent/50",
  3: "bg-accent/75",
  4: "bg-accent",
};

const ROW_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

export function dayTitle(day: HeatmapDay): string {
  const date = formatDate(day.date, { weekday: true });
  if (day.future) return date;
  if (day.total === 0) return `${date}: no study activity`;
  const parts = [
    day.flashcard
      ? `${day.flashcard} flashcard ${day.flashcard === 1 ? "review" : "reviews"}`
      : null,
    day.mcq ? `${day.mcq} MCQ ${day.mcq === 1 ? "answer" : "answers"}` : null,
    day.recall ? `${day.recall} recall ${day.recall === 1 ? "rating" : "ratings"}` : null,
  ].filter(Boolean);
  return `${date}: ${parts.join(", ")}`;
}

export function ActivityHeatmapView({ heatmap }: { heatmap: ActivityHeatmap }) {
  const weeks = heatmap.weeks.length;
  const summary =
    heatmap.total === 0
      ? `No study activity in the last ${weeks} weeks.`
      : `${heatmap.total} graded study events on ${heatmap.activeDays} days in the last ${weeks} weeks; the busiest day had ${heatmap.peak}.`;
  return (
    <figure className="space-y-3">
      <div className="overflow-x-auto">
        <div
          role="img"
          aria-label={summary}
          className="inline-grid grid-flow-col grid-rows-7 gap-[3px]"
          style={{ gridTemplateColumns: `auto repeat(${weeks}, 0.75rem)` }}
        >
          {ROW_LABELS.map((label, index) => (
            <span
              key={`row-${index}`}
              aria-hidden="true"
              className="pr-1.5 text-[10px] leading-3 text-fg-subtle"
            >
              {label}
            </span>
          ))}
          {heatmap.weeks.flat().map((day) => (
            <span
              key={day.date}
              aria-hidden="true"
              title={dayTitle(day)}
              data-level={day.future ? undefined : day.level}
              className={cn(
                "size-3 rounded-[3px]",
                day.future ? "bg-transparent" : LEVEL_CLASS[day.level],
              )}
            />
          ))}
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-fg-subtle">
        <span>{summary}</span>
        <span aria-hidden="true" className="flex items-center gap-1">
          Less
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span key={level} className={cn("size-3 rounded-[3px]", LEVEL_CLASS[level])} />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  );
}
