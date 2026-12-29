"use client";

import { type IsoDate, addDays, formatDate } from "@medos/shared";
import {
  type CalendarDay,
  type CalendarLevel,
  STUDY_CALENDAR_WEEKS,
  studyCalendar,
} from "@medos/study-engine";
import { Button, Field, Input, SectionHeading, Surface, cn } from "@medos/ui";
import { type FormEvent, useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";

import { pluralKey } from "@/i18n/catalog";
import { type Translate, useLocale, useT } from "@/i18n/locale";

import {
  type CalendarStore,
  type ServerDay,
  calendarStore,
  minutesByDay,
  validateLog,
  withManualEntry,
  withTimerDays,
  withoutEntry,
} from "./storage";

/*
 * The study streak calendar: twelve weeks of study minutes, one square per
 * day, with the current and longest streak. The squares are a real table, so
 * a screen reader reads each day's date and minutes; the shades are never the
 * only way to tell a day's study. Kept in this browser (see ./storage).
 */

const LEVEL_CLASS: Record<CalendarLevel, string> = {
  0: "bg-subtle border border-border",
  1: "bg-accent/25",
  2: "bg-accent/50",
  3: "bg-accent/75",
  4: "bg-accent",
};

const LEVELS = [0, 1, 2, 3, 4] as const;
/** Monday to Sunday: the table's rows. */
const WEEKDAY_ROWS = [0, 1, 2, 3, 4, 5, 6] as const;

/** "45 min", "2 h", "1 h 30 min" in the interface language. */
export function durationLabel(t: Translate, minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return t("duration.minutes", { minutes: rest });
  if (rest === 0) return t("duration.hours", { hours });
  return t("duration.hoursMinutes", { hours, minutes: rest });
}

export const dateLocale = (locale: "en" | "de") => (locale === "de" ? "de-DE" : "en-GB");

/** The words for one square, as a screen reader and the tooltip give them. */
export function dayLabel(t: Translate, day: CalendarDay, locale: "en" | "de"): string {
  const date = formatDate(day.date, { weekday: true, year: true, locale: dateLocale(locale) });
  const named = day.today ? `${date} (${t("streak.cell.today")})` : date;
  if (day.future) return t("streak.cell.future", { date: named });
  if (day.minutes === 0) return t("streak.cell.none", { date: named });
  return t("streak.cell.minutes", { date: named, duration: durationLabel(t, day.minutes) });
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `manual-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export interface StudyStreakCalendarProps {
  /** Today on the campus calendar. */
  today: IsoDate;
  /** The server's minutes of timed study per day. */
  serverDays: readonly ServerDay[];
  store?: CalendarStore;
}

export function StudyStreakCalendar({
  today,
  serverDays,
  store = calendarStore,
}: StudyStreakCalendarProps) {
  const t = useT();
  const locale = useLocale();
  const { state, saveFailed } = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.getServerSnapshot,
  );

  // Bring this browser's copy of the timer days up to date with the server.
  useEffect(() => {
    store.update((current) => withTimerDays(current, serverDays));
  }, [store, serverDays]);

  const calendar = useMemo(() => studyCalendar(minutesByDay(state), today), [state, today]);
  const { streak } = calendar;
  const days = (count: number) => t(pluralKey("streak.days", count), { count });
  const short = (date: IsoDate) => formatDate(date, { locale: dateLocale(locale) });
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="space-y-3.5">
      <SectionHeading id={headingId}>{t("streak.title")}</SectionHeading>
      <p className="text-sm text-fg-muted">{t("streak.description")}</p>

      <dl className="grid gap-3 sm:grid-cols-3">
        <Surface padding="md">
          <dt className="text-[13px] text-fg-muted">{t("streak.current")}</dt>
          <dd className="text-2xl font-semibold text-fg tabular-nums">
            {streak.current === 0 ? t("streak.none") : days(streak.current)}
          </dd>
          <dd className="text-[12px] text-fg-subtle">
            {streak.studiedToday ? t("streak.studiedToday") : t("streak.notToday")}
          </dd>
        </Surface>
        <Surface padding="md">
          <dt className="text-[13px] text-fg-muted">{t("streak.longest")}</dt>
          <dd className="text-2xl font-semibold text-fg tabular-nums">
            {streak.best === 0 ? t("streak.none") : days(streak.best)}
          </dd>
        </Surface>
        <Surface padding="md">
          <dt className="text-[13px] text-fg-muted">{t("streak.window")}</dt>
          <dd className="text-2xl font-semibold text-fg tabular-nums">
            {durationLabel(t, calendar.totalMinutes)}
          </dd>
          <dd className="text-[12px] text-fg-subtle">
            {t(pluralKey("streak.windowDetail", calendar.activeDays), {
              count: calendar.activeDays,
            })}
          </dd>
        </Surface>
      </dl>

      <Surface padding="md" className="space-y-3">
        <div
          role="region"
          aria-label={t("streak.scrollRegion")}
          // Focusable so the calendar can be scrolled with the keyboard on a narrow screen.
          tabIndex={0}
          className="overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <table className="border-separate border-spacing-[3px]">
            <caption className="sr-only">
              {t("streak.caption", { from: short(calendar.from), to: short(calendar.to) })}
            </caption>
            <thead>
              <tr>
                <td />
                {calendar.weeks.map((week) => (
                  <th key={week[0]!.date} scope="col" className="p-0">
                    <span className="sr-only">
                      {t("streak.weekOf", { date: short(week[0]!.date) })}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {WEEKDAY_ROWS.map((weekday) => (
                <tr key={weekday}>
                  <th
                    scope="row"
                    className="pr-1.5 text-left text-[10px] leading-3 font-normal text-fg-subtle"
                  >
                    {t(`streak.weekday.${weekday}`)}
                  </th>
                  {calendar.weeks.map((week) => {
                    const day = week[weekday]!;
                    const label = dayLabel(t, day, locale);
                    return (
                      <td key={day.date} className="p-0">
                        <span
                          title={label}
                          data-level={day.future ? undefined : day.level}
                          className={cn(
                            "block size-3.5 rounded-[3px]",
                            day.future ? "bg-transparent" : LEVEL_CLASS[day.level],
                            day.today && "outline-2 outline-offset-1 outline-fg",
                          )}
                        />
                        <span className="sr-only">{label}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-fg-muted">
          <span className="font-medium">{t("streak.legend")}</span>
          <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {LEVELS.map((level) => (
              <li key={level} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={cn("block size-3.5 rounded-[3px]", LEVEL_CLASS[level])}
                />
                {t(`streak.band.${level}`)}
              </li>
            ))}
          </ul>
        </div>
      </Surface>

      {saveFailed ? (
        <p role="alert" className="text-sm text-danger">
          {t("streak.saveFailed")}
        </p>
      ) : null}

      <ManualLog
        today={today}
        firstDay={addDays(today, -(STUDY_CALENDAR_WEEKS * 7 - 1))}
        entries={state.entries.filter((entry) => entry.source === "manual")}
        onAdd={(entry) => store.update((current) => withManualEntry(current, entry))}
        onRemove={(id) => store.update((current) => withoutEntry(current, id))}
      />
    </section>
  );
}

interface ManualLogProps {
  today: IsoDate;
  firstDay: IsoDate;
  entries: readonly { id: string; date: IsoDate; minutes: number }[];
  onAdd: (entry: { id: string; date: IsoDate; minutes: number }) => void;
  onRemove: (id: string) => void;
}

function ManualLog({ today, firstDay, entries, onAdd, onRemove }: ManualLogProps) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  const [date, setDate] = useState<string>(today);
  const [minutes, setMinutes] = useState("");
  const [error, setError] = useState<"date" | "future" | "minutes" | null>(null);
  const [status, setStatus] = useState("");
  const errorId = `${id}-error`;
  const long = (day: IsoDate) =>
    formatDate(day, { weekday: true, year: true, locale: dateLocale(locale) });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(minutes);
    const problem = validateLog(date, value, today);
    setError(problem);
    if (problem) {
      setStatus("");
      return;
    }
    onAdd({ id: newId(), date: date as IsoDate, minutes: value });
    setStatus(
      t("streak.log.added", { duration: durationLabel(t, value), date: long(date as IsoDate) }),
    );
    setMinutes("");
  };

  const shown = [...entries]
    .filter((entry) => entry.date >= firstDay)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  return (
    <Surface padding="md" className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-[15px] font-medium text-fg">{t("streak.log.title")}</h3>
        <p id={`${id}-hint`} className="text-[13px] text-fg-muted">
          {t("streak.log.hint")}
        </p>
      </div>
      <form
        onSubmit={submit}
        noValidate
        aria-describedby={`${id}-hint`}
        className="flex flex-wrap items-end gap-3"
      >
        <Field label={t("streak.log.date")} htmlFor={`${id}-date`} className="w-44">
          <Input
            id={`${id}-date`}
            type="date"
            value={date}
            max={today}
            required
            aria-invalid={error === "date" || error === "future" ? true : undefined}
            aria-describedby={error === "date" || error === "future" ? errorId : undefined}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Field label={t("streak.log.minutes")} htmlFor={`${id}-minutes`} className="w-32">
          <Input
            id={`${id}-minutes`}
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            step={1}
            required
            value={minutes}
            aria-invalid={error === "minutes" ? true : undefined}
            aria-describedby={error === "minutes" ? errorId : undefined}
            onChange={(event) => setMinutes(event.target.value)}
          />
        </Field>
        <Button type="submit">{t("streak.log.add")}</Button>
      </form>
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {t(`streak.log.error.${error}`)}
        </p>
      ) : null}
      <p role="status" className="text-sm text-fg-muted">
        {status}
      </p>

      <div className="space-y-2">
        <h4 className="text-[13px] font-medium text-fg-muted">{t("streak.manual.heading")}</h4>
        {shown.length === 0 ? (
          <p className="text-sm text-fg-subtle">{t("streak.manual.none")}</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {shown.map((entry) => {
              const duration = durationLabel(t, entry.minutes);
              const day = long(entry.date);
              return (
                <li key={entry.id} className="flex items-center justify-between gap-3 py-1.5">
                  <span>{t("streak.manual.entry", { date: day, duration })}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t("streak.manual.removeLabel", { date: day, duration })}
                    onClick={() => {
                      onRemove(entry.id);
                      setStatus(t("streak.manual.removed", { date: day, duration }));
                    }}
                  >
                    {t("streak.manual.remove")}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Surface>
  );
}
