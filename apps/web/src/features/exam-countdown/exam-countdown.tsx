"use client";

import {
  COURSES,
  CURRENT_SEMESTER,
  type IsoDate,
  formatDate,
  formatDateRange,
  formatMinutes,
  isIsoDate,
} from "@medos/shared";
import { Badge, Button, EmptyState, Field, Input, Notice, Progress, Surface } from "@medos/ui";
import { AlertTriangle, CalendarClock, Trash2 } from "lucide-react";
import { type FormEvent, useId, useMemo, useState, useSyncExternalStore } from "react";

import {
  type ExamEntry,
  type ExamPacing,
  type PlannerSettings,
  coverageTarget,
  dayLoad,
  examPacing,
  loadForecast,
  sortExams,
} from "./logic";
import { type CountdownState, type CountdownStore, countdownStore } from "./storage";

/*
 * Exam countdown and daily study load. Exams are entered by hand; each card
 * shows the days left and the daily pace that finishes the first pass before
 * the review-only days. Today's combined load is compared with the study time
 * available today. Everything is kept in this browser.
 */

const FORECAST_DAYS = 7;

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `exam-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const toCount = (value: string) => {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : 0;
};

export function ExamCountdown({
  today,
  store = countdownStore,
}: {
  today: IsoDate;
  store?: CountdownStore;
}) {
  const { state, saveFailed } = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.getServerSnapshot,
  );
  const setState = (change: (current: CountdownState) => CountdownState) => store.update(change);

  const exams = useMemo(() => sortExams(state.exams, today), [state.exams, today]);
  const pacings = useMemo(
    () => exams.map((exam) => examPacing(exam, today, state.settings)),
    [exams, today, state.settings],
  );
  const todayLoad = useMemo(
    () => dayLoad(exams, today, today, state.settings),
    [exams, today, state.settings],
  );
  const forecast = useMemo(
    () => loadForecast(exams, today, FORECAST_DAYS, state.settings),
    [exams, today, state.settings],
  );

  const addExam = (exam: ExamEntry) =>
    setState((current) => ({ ...current, exams: [...current.exams, exam] }));
  const updateExam = (id: string, patch: Partial<ExamEntry>) =>
    setState((current) => ({
      ...current,
      exams: current.exams.map((exam) => (exam.id === id ? { ...exam, ...patch } : exam)),
    }));
  const removeExam = (id: string) =>
    setState((current) => ({ ...current, exams: current.exams.filter((exam) => exam.id !== id) }));
  const updateSettings = (patch: Partial<PlannerSettings>) =>
    setState((current) => ({ ...current, settings: { ...current.settings, ...patch } }));

  return (
    <div className="grid gap-10 @4xl:grid-cols-[minmax(0,1fr)_320px] @4xl:gap-14">
      <div className="min-w-0 space-y-8">
        {saveFailed ? (
          <Notice tone="warning" icon={<AlertTriangle />}>
            This browser would not save the countdown, so changes last only until the page is
            closed.
          </Notice>
        ) : null}

        <section aria-labelledby="today-load-heading" className="space-y-3">
          <h2 id="today-load-heading" className="text-base font-semibold text-fg">
            Today’s exam load
          </h2>
          {todayLoad.items.length === 0 ? (
            <p className="text-sm text-fg-muted">No exam work is scheduled for today.</p>
          ) : (
            <Surface className="space-y-3 p-5">
              <ul className="space-y-2 text-sm">
                {todayLoad.items.map((item) => (
                  <li
                    key={item.examId}
                    className="flex flex-wrap items-baseline justify-between gap-2"
                  >
                    <span className="font-medium text-fg">{item.title}</span>
                    <span className="text-fg-muted tabular-nums">
                      {item.phase === "review" ? "Review only · " : ""}
                      {item.topics} topics · {item.newCards} new cards · {item.reviews} reviews · ~
                      {formatMinutes(item.minutes)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-fg-muted" data-testid="today-total">
                About {formatMinutes(todayLoad.minutes)} of{" "}
                {formatMinutes(todayLoad.availableMinutes)} available today.
              </p>
              {todayLoad.overBy > 0 ? (
                <Notice tone="warning" icon={<AlertTriangle />} title="Over today’s study time.">
                  The paced load is {formatMinutes(todayLoad.overBy)} more than you have. Start
                  earlier, lower the scope, or accept a later first pass.
                </Notice>
              ) : null}
            </Surface>
          )}
        </section>

        <section aria-labelledby="exams-heading" className="space-y-3">
          <h2 id="exams-heading" className="text-base font-semibold text-fg">
            Exams
          </h2>
          {pacings.length === 0 ? (
            <EmptyState
              icon={<CalendarClock />}
              title="No exams yet"
              description="Add an exam with its date and what is left to study, and MedOS paces the days until then."
            />
          ) : (
            <ul className="space-y-4">
              {pacings.map((pacing) => (
                <li key={pacing.exam.id}>
                  <ExamCard
                    pacing={pacing}
                    today={today}
                    onChange={(patch) => updateExam(pacing.exam.id, patch)}
                    onRemove={() => removeExam(pacing.exam.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        {exams.length > 0 ? (
          <section aria-labelledby="forecast-heading" className="space-y-3">
            <h2 id="forecast-heading" className="text-base font-semibold text-fg">
              Next {FORECAST_DAYS} days
            </h2>
            <ol className="divide-y divide-border rounded-xl border border-border text-sm">
              {forecast.map((day) => (
                <li key={day.date} className="flex items-center justify-between gap-3 px-4 py-2">
                  <span className="text-fg">{formatDate(day.date, { weekday: true })}</span>
                  <span
                    className={
                      day.overBy > 0 ? "text-warning tabular-nums" : "text-fg-muted tabular-nums"
                    }
                  >
                    {formatMinutes(day.minutes)} / {formatMinutes(day.availableMinutes)}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>

      <aside className="space-y-8">
        <AddExamForm today={today} onAdd={addExam} />
        <SettingsForm settings={state.settings} onChange={updateSettings} />
      </aside>
    </div>
  );
}

function ExamCard({
  pacing,
  today,
  onChange,
  onRemove,
}: {
  pacing: ExamPacing;
  today: IsoDate;
  onChange: (patch: Partial<ExamEntry>) => void;
  onRemove: () => void;
}) {
  const { exam } = pacing;
  const id = useId();
  const course = COURSES.find((item) => item.id === exam.courseId);
  const countdown =
    pacing.phase === "past"
      ? "Done"
      : pacing.phase === "exam-day"
        ? "Today"
        : `${pacing.daysLeft} ${pacing.daysLeft === 1 ? "day" : "days"}`;
  const targetToday = coverageTarget(pacing, today, today);

  return (
    <Surface className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-fg">{exam.title}</h3>
          <p className="text-sm text-fg-muted">
            {formatDate(exam.date, { weekday: true, year: true })}
            {course ? ` · ${course.shortName}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={pacing.phase === "upcoming" && pacing.daysLeft <= 7 ? "warning" : "neutral"}>
            {countdown}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove ${exam.title}`}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="space-y-1">
        <Progress
          value={exam.topicsCovered}
          max={Math.max(1, exam.topicsTotal)}
          label={`Topics covered for ${exam.title}`}
          valueText={`${exam.topicsCovered} of ${exam.topicsTotal} topics`}
        />
        <p className="text-xs text-fg-subtle tabular-nums">
          {exam.topicsCovered} of {exam.topicsTotal} topics covered
          {pacing.phase === "upcoming" ? ` · target by tonight: ${targetToday}` : ""}
        </p>
      </div>

      {pacing.phase === "upcoming" ? (
        <dl
          className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm @xl:grid-cols-4"
          data-testid="exam-pacing"
        >
          <Stat label="Topics / day" value={pacing.topicsPerDay} />
          <Stat label="New cards / day" value={pacing.newCardsPerDay} />
          <Stat label="Reviews / day" value={pacing.reviewsPerDay} />
          <Stat label="Time / day" value={formatMinutes(pacing.minutesPerLearningDay)} />
        </dl>
      ) : null}

      {pacing.phase === "upcoming" ? (
        <p className="text-xs text-fg-subtle">
          {pacing.firstPassEnds
            ? `First pass done by ${formatDate(pacing.firstPassEnds, { weekday: true })}. `
            : "Nothing new left to learn. "}
          {pacing.reviewStarts
            ? `Review only from ${formatDate(pacing.reviewStarts, { weekday: true })} (${pacing.bufferDays} ${pacing.bufferDays === 1 ? "day" : "days"}).`
            : "No review-only days left before the exam."}
        </p>
      ) : null}

      <details className="text-sm">
        <summary className="cursor-pointer text-fg-muted">Update progress</summary>
        <div className="mt-3 grid grid-cols-2 gap-3 @xl:grid-cols-4">
          <NumberInput
            id={`${id}-covered`}
            label="Topics covered"
            value={exam.topicsCovered}
            onChange={(v) => onChange({ topicsCovered: v })}
          />
          <NumberInput
            id={`${id}-total`}
            label="Topics in scope"
            value={exam.topicsTotal}
            onChange={(v) => onChange({ topicsTotal: v })}
          />
          <NumberInput
            id={`${id}-new`}
            label="New cards left"
            value={exam.newCards}
            onChange={(v) => onChange({ newCards: v })}
          />
          <NumberInput
            id={`${id}-due`}
            label="Reviews due"
            value={exam.dueReviews}
            onChange={(v) => onChange({ dueReviews: v })}
          />
        </div>
      </details>
    </Surface>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="font-medium text-fg tabular-nums">{value}</dd>
    </div>
  );
}

function NumberInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <Input
        id={id}
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        value={String(value)}
        onChange={(event) => onChange(toCount(event.target.value))}
      />
    </Field>
  );
}

function AddExamForm({ today, onAdd }: { today: IsoDate; onAdd: (exam: ExamEntry) => void }) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim();
    const date = String(data.get("date") ?? "");
    const courseId = String(data.get("course") ?? "");
    if (!title) return setError("Give the exam a name.");
    if (!isIsoDate(date)) return setError("Choose the exam date.");
    if (date < today) return setError("The exam date has already passed.");
    const topicsTotal = toCount(String(data.get("topicsTotal") ?? "0"));
    onAdd({
      id: newId(),
      title,
      courseId: courseId || null,
      date,
      topicsTotal,
      topicsCovered: Math.min(topicsTotal, toCount(String(data.get("topicsCovered") ?? "0"))),
      newCards: toCount(String(data.get("newCards") ?? "0")),
      dueReviews: toCount(String(data.get("dueReviews") ?? "0")),
    });
    setError(null);
    form.reset();
  };

  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-3">
      <h2 id={`${id}-heading`} className="text-base font-semibold text-fg">
        Add an exam
      </h2>
      <form onSubmit={submit} className="space-y-3" aria-label="Add an exam" noValidate>
        <Field label="Exam" htmlFor={`${id}-title`}>
          <Input
            id={`${id}-title`}
            name="title"
            placeholder="e.g. Pharmacology I final"
            maxLength={200}
          />
        </Field>
        <Field label="Course" htmlFor={`${id}-course`}>
          <select
            id={`${id}-course`}
            name="course"
            defaultValue=""
            className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-sm text-fg shadow-xs"
          >
            <option value="">Other (e.g. a Semester 6 block)</option>
            {COURSES.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Date"
          htmlFor={`${id}-date`}
          hint={`${CURRENT_SEMESTER.label} finals: ${formatDateRange(CURRENT_SEMESTER.finals)}.`}
        >
          <Input id={`${id}-date`} name="date" type="date" min={today} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Topics in scope" htmlFor={`${id}-topics`}>
            <Input
              id={`${id}-topics`}
              name="topicsTotal"
              type="number"
              min={0}
              step={1}
              defaultValue="0"
            />
          </Field>
          <Field label="Already covered" htmlFor={`${id}-covered`}>
            <Input
              id={`${id}-covered`}
              name="topicsCovered"
              type="number"
              min={0}
              step={1}
              defaultValue="0"
            />
          </Field>
          <Field label="New cards left" htmlFor={`${id}-new`}>
            <Input
              id={`${id}-new`}
              name="newCards"
              type="number"
              min={0}
              step={1}
              defaultValue="0"
            />
          </Field>
          <Field label="Reviews due now" htmlFor={`${id}-due`}>
            <Input
              id={`${id}-due`}
              name="dueReviews"
              type="number"
              min={0}
              step={1}
              defaultValue="0"
            />
          </Field>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary">
          Add exam
        </Button>
      </form>
    </section>
  );
}

function SettingsForm({
  settings,
  onChange,
}: {
  settings: PlannerSettings;
  onChange: (patch: Partial<PlannerSettings>) => void;
}) {
  const id = useId();
  const number = (value: string, fallback: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  };
  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-3">
      <h2 id={`${id}-heading`} className="text-base font-semibold text-fg">
        Your pace
      </h2>
      <p className="text-xs leading-relaxed text-fg-subtle">
        These are your own estimates, not evidence-based constants. Change them to match how fast
        you work.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Review-only days" htmlFor={`${id}-buffer`}>
          <Input
            id={`${id}-buffer`}
            type="number"
            min={0}
            max={30}
            step={1}
            value={String(settings.bufferDays)}
            onChange={(event) =>
              onChange({ bufferDays: Math.min(30, Math.floor(number(event.target.value, 0))) })
            }
          />
        </Field>
        <Field label="Minutes / topic" htmlFor={`${id}-topic`}>
          <Input
            id={`${id}-topic`}
            type="number"
            min={0}
            step={5}
            value={String(settings.minutesPerTopic)}
            onChange={(event) =>
              onChange({ minutesPerTopic: number(event.target.value, settings.minutesPerTopic) })
            }
          />
        </Field>
        <Field label="Minutes / new card" htmlFor={`${id}-new`}>
          <Input
            id={`${id}-new`}
            type="number"
            min={0}
            step={0.25}
            value={String(settings.minutesPerNewCard)}
            onChange={(event) =>
              onChange({
                minutesPerNewCard: number(event.target.value, settings.minutesPerNewCard),
              })
            }
          />
        </Field>
        <Field label="Minutes / review" htmlFor={`${id}-review`}>
          <Input
            id={`${id}-review`}
            type="number"
            min={0}
            step={0.05}
            value={String(settings.minutesPerReview)}
            onChange={(event) =>
              onChange({ minutesPerReview: number(event.target.value, settings.minutesPerReview) })
            }
          />
        </Field>
        <Field label="Weekday minutes" htmlFor={`${id}-weekday`}>
          <Input
            id={`${id}-weekday`}
            type="number"
            min={0}
            step={15}
            value={String(settings.availability.weekdayMinutes)}
            onChange={(event) =>
              onChange({
                availability: {
                  ...settings.availability,
                  weekdayMinutes: number(event.target.value, settings.availability.weekdayMinutes),
                },
              })
            }
          />
        </Field>
        <Field label="Weekend minutes" htmlFor={`${id}-weekend`}>
          <Input
            id={`${id}-weekend`}
            type="number"
            min={0}
            step={15}
            value={String(settings.availability.weekendMinutes)}
            onChange={(event) =>
              onChange({
                availability: {
                  ...settings.availability,
                  weekendMinutes: number(event.target.value, settings.availability.weekendMinutes),
                },
              })
            }
          />
        </Field>
      </div>
    </section>
  );
}
