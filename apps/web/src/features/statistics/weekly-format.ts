const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "6 Oct" for a week's first day (YYYY-MM-DD). */
export const dateLabel = (date: string) => SHORT.format(new Date(`${date}T00:00:00Z`));

/** One bar of the weekly study chart. */
export interface WeekBar {
  name: string;
  minutes: number;
  start: string;
  current: boolean;
}
