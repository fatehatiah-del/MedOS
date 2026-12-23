import type { StudyAnalytics } from "@medos/database";
import { formatDate } from "@medos/shared";
import {
  type AccuracyWindow,
  MASTERY_LABELS,
  MASTERY_RULES,
  type MasteryBand,
} from "@medos/study-engine";
import { Badge, type BadgeTone, Section } from "@medos/ui";

import { TileGrid } from "@/features/statistics/metric-tiles";

/*
 * The clinical study analytics dashboard: review accuracy, a practice streak,
 * the review forecast for the next two weeks and mastery by organ system and
 * topic. Server-rendered from the user's own records; no chart library, so it
 * adds nothing to what the browser downloads.
 */

const BAND_TONES: Record<MasteryBand, BadgeTone> = {
  weak: "danger",
  developing: "warning",
  secure: "success",
  "too-few": "neutral",
};

const shareOf = (window: AccuracyWindow) => (window.share === null ? null : `${window.share}%`);
const ofTotal = (window: AccuracyWindow, noun: string) =>
  window.total === 0 ? `No ${noun} yet` : `${window.success} of ${window.total} ${noun}`;

const weekday = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export function ClinicalAnalytics({
  analytics,
  scopeLabel,
}: {
  analytics: StudyAnalytics;
  /** "all courses" or the course's name, for headings read on their own. */
  scopeLabel: string;
}) {
  const { flashcardAccuracy, mcqAccuracy, streak, forecast, mastery } = analytics;
  return (
    <div className="space-y-12">
      <Section title="Review accuracy">
        <TileGrid
          tiles={[
            {
              label: "Flashcard recall, 7 days",
              value: shareOf(flashcardAccuracy.last7),
              detail: `${ofTotal(flashcardAccuracy.last7, "reviews")} not rated Again`,
            },
            {
              label: "Flashcard recall, 30 days",
              value: shareOf(flashcardAccuracy.last30),
              detail: `${ofTotal(flashcardAccuracy.last30, "reviews")} not rated Again`,
            },
            {
              label: "MCQ accuracy, 7 days",
              value: shareOf(mcqAccuracy.last7),
              detail: `${ofTotal(mcqAccuracy.last7, "answers")} correct`,
            },
            {
              label: "MCQ accuracy, 30 days",
              value: shareOf(mcqAccuracy.last30),
              detail: `${ofTotal(mcqAccuracy.last30, "answers")} correct`,
            },
            {
              label: "Practice streak",
              value:
                streak.current === 0
                  ? null
                  : `${streak.current} ${streak.current === 1 ? "day" : "days"}`,
              detail: `Days in a row with flashcard reviews or MCQ answers · best ${streak.best}`,
            },
          ]}
        />
      </Section>

      <Section title="Review forecast">
        {forecast.total === 0 ? (
          <p className="text-sm text-fg-muted">
            No reviewed cards fall due in the next {forecast.days.length} days. New cards are not
            counted here.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-[13px] text-fg-muted">
              {forecast.total} {forecast.total === 1 ? "card" : "cards"} due over the next{" "}
              {forecast.days.length} days
              {forecast.dueNow > 0 ? `, ${forecast.dueNow} of them already due` : ""}. New cards
              come on top, up to your daily limit.
            </p>
            <ol
              aria-label={`Cards due each day, ${scopeLabel}`}
              className="grid grid-cols-7 items-end gap-1.5 @2xl:grid-cols-14"
            >
              {forecast.days.map((day, index) => {
                const height =
                  forecast.peak === 0 ? 0 : Math.round((day.due / forecast.peak) * 100);
                return (
                  <li key={day.date} className="flex flex-col items-center gap-1">
                    <span className="text-[11px] text-fg-muted tabular-nums" aria-hidden="true">
                      {day.due}
                    </span>
                    <span
                      aria-hidden="true"
                      className="flex h-20 w-full items-end overflow-hidden rounded-md bg-subtle"
                    >
                      <span
                        className={index === 0 ? "w-full bg-accent" : "w-full bg-accent/60"}
                        style={{ height: `${height}%` }}
                      />
                    </span>
                    <span className="text-[11px] text-fg-subtle" aria-hidden="true">
                      {index === 0 ? "Today" : weekday(day.date)}
                    </span>
                    <span className="sr-only">
                      {index === 0 ? "Today" : formatDate(day.date, { weekday: true })}: {day.due}{" "}
                      {day.due === 1 ? "card" : "cards"}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </Section>

      <Section title="Mastery by organ system">
        {mastery.length === 0 ? (
          <p className="text-sm text-fg-muted">
            No MCQ answers with a topic yet. Mastery comes from quiz topics, so it appears once you
            answer questions.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[32rem] text-sm">
              <caption className="sr-only">
                MCQ results by organ system and topic, {scopeLabel}
              </caption>
              <thead className="border-b border-border text-left text-[12px] text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    System and topic
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Answers
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Correct
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Band
                  </th>
                </tr>
              </thead>
              {mastery.map((system) => (
                <tbody key={system.system} className="border-b border-border last:border-b-0">
                  <tr className="bg-subtle/50">
                    <th scope="row" className="px-4 py-2.5 text-left font-semibold text-fg">
                      {system.system}
                    </th>
                    <td className="px-4 py-2.5 text-right text-fg-muted tabular-nums">
                      {system.answered}
                    </td>
                    <td className="px-4 py-2.5 text-right text-fg tabular-nums">
                      {system.accuracy}%
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={BAND_TONES[system.band]}>{MASTERY_LABELS[system.band]}</Badge>
                    </td>
                  </tr>
                  {system.topics.map((topic) => (
                    <tr key={topic.topic}>
                      <th scope="row" className="py-2 pr-4 pl-8 text-left font-normal text-fg">
                        {topic.topic}
                      </th>
                      <td className="px-4 py-2 text-right text-fg-muted tabular-nums">
                        {topic.answered}
                      </td>
                      <td className="px-4 py-2 text-right text-fg-muted tabular-nums">
                        {topic.accuracy}%
                      </td>
                      <td className="px-4 py-2">
                        <Badge tone={BAND_TONES[topic.band]}>{MASTERY_LABELS[topic.band]}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        )}
        <details className="text-[12.5px] text-fg-subtle">
          <summary className="cursor-pointer font-medium text-fg-muted">How bands are set</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>From MCQ answers only, since quiz questions are what carry a topic.</li>
            <li>Too few answers: fewer than {MASTERY_RULES.minAnswers}.</li>
            <li>Weak: under {MASTERY_RULES.weakBelow}% correct.</li>
            <li>
              Secure: {MASTERY_RULES.secureFrom}% or more correct over at least{" "}
              {MASTERY_RULES.secureAnswers} answers.
            </li>
            <li>Developing: everything in between.</li>
            <li>
              Organ systems are matched from keywords in the quiz&rsquo;s own topic names; a topic
              that matches none is listed under General and unclassified.
            </li>
          </ul>
          <p className="mt-2">Each band shows the answers behind it. There is no mastery score.</p>
        </details>
      </Section>
    </div>
  );
}
