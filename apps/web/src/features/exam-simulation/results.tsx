"use client";

import { Button, Surface, cn } from "@medos/ui";
import { Flag, Target } from "lucide-react";
import { useId, useMemo, useState } from "react";

import { FeedbackPanel, MarkWord, OptionLabel, QuestionStem, optionMark } from "../mcq/question";

import type { StudyDeck } from "./deck";
import {
  type DomainScore,
  type SimulationConfig,
  type SimulationResult,
  accuracy,
  clock,
  drillConfig,
  weakDomains,
} from "./engine";
import type { HistoryEntry } from "./storage";

/*
 * After submission: the score, the breakdown by lecture and by topic, the
 * weak domains with a drill to practise them, and a review of every question
 * with the source's answer and explanations.
 */

function percentOf(domain: DomainScore): number | null {
  const share = accuracy(domain);
  return share === null ? null : Math.round(share * 100);
}

function DomainTable({ caption, rows }: { caption: string; rows: DomainScore[] }) {
  if (rows.length === 0) return null;
  return (
    <div
      className="overflow-x-auto rounded-lg border border-border"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="w-full border-collapse text-left text-[14px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-subtle text-[12.5px] text-fg-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              {caption.replace("Score by ", "").replace(/^./, (c) => c.toUpperCase())}
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              Correct
            </th>
            <th scope="col" className="w-32 px-3 py-2 text-right font-semibold">
              Score
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const percent = percentOf(row);
            return (
              <tr key={row.key} className="border-t border-border">
                <th scope="row" className="px-3 py-2 font-medium text-fg">
                  {row.label}
                </th>
                <td className="px-3 py-2 text-right text-fg-muted tabular-nums">
                  {row.scored > 0 ? `${row.correct} / ${row.scored}` : "Not scored"}
                </td>
                <td className="px-3 py-2">
                  {percent === null ? (
                    <span className="block text-right text-fg-subtle">—</span>
                  ) : (
                    <span className="flex items-center justify-end gap-2">
                      <span
                        aria-hidden="true"
                        className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-subtle sm:block"
                      >
                        <span
                          className={cn(
                            "block h-full rounded-full",
                            percent >= 70
                              ? "bg-success"
                              : percent >= 50
                                ? "bg-warning"
                                : "bg-danger",
                          )}
                          style={{ width: `${percent}%` }}
                        />
                      </span>
                      <span
                        className={cn(
                          "font-semibold tabular-nums",
                          percent >= 70
                            ? "text-success"
                            : percent >= 50
                              ? "text-warning"
                              : "text-danger",
                        )}
                      >
                        {percent}%
                      </span>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function DrillLauncher({
  result,
  onDrill,
}: {
  result: SimulationResult;
  onDrill: (config: SimulationConfig) => void;
}) {
  const countId = useId();
  const [count, setCount] = useState("20");
  const [timed, setTimed] = useState(false);
  const weakTopics = weakDomains(result.byTopic);
  const weakLectures = weakDomains(result.byLecture);
  const weak = weakTopics.length > 0 ? weakTopics : weakLectures;
  const config = drillConfig(result, { count: Number(count), timed });

  return (
    <section aria-labelledby="weak-heading" className="space-y-3">
      <h3 id="weak-heading" className="flex items-center gap-2 text-sm font-semibold text-fg">
        <Target aria-hidden="true" className="size-4 text-fg-subtle" />
        Weak {weakTopics.length > 0 ? "topics" : "lectures"}
      </h3>
      {config === null ? (
        <p className="text-[13.5px] text-fg-muted">
          No weak areas in this exam: every topic with at least two scored questions is at 70% or
          above.
        </p>
      ) : (
        <>
          <ul className="flex flex-wrap gap-1.5">
            {weak.map((domain) => (
              <li
                key={domain.key}
                className="rounded-md bg-danger-soft px-2 py-1 text-[12.5px] font-medium text-danger"
              >
                {domain.label} · {percentOf(domain)}%
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-3">
            <label htmlFor={countId} className="space-y-1 text-[13px] font-medium text-fg">
              <span className="block">Drill questions</span>
              <select
                id={countId}
                value={count}
                onChange={(event) => setCount(event.target.value)}
                className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
              >
                {[10, 20, 40].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex h-9 items-center gap-2 text-[13.5px] text-fg">
              <input
                type="checkbox"
                checked={timed}
                onChange={(event) => setTimed(event.target.checked)}
                className="accent-[var(--accent)]"
              />
              Timed (90 s a question)
            </label>
            <Button variant="primary" onClick={() => onDrill(config)}>
              Drill weak topics
            </Button>
          </div>
          <p className="text-[12.5px] text-fg-subtle">
            Questions you missed come first, then the rest of those{" "}
            {weakTopics.length > 0 ? "topics" : "lectures"}, shuffled.
          </p>
        </>
      )}
    </section>
  );
}

type ReviewFilter = "missed" | "flagged" | "all";

export function SimulationResults({
  deck,
  label,
  result,
  history,
  onDrill,
  onNew,
}: {
  deck: StudyDeck;
  label: string;
  result: SimulationResult;
  history: HistoryEntry[];
  onDrill: (config: SimulationConfig) => void;
  onNew: () => void;
}) {
  const [filter, setFilter] = useState<ReviewFilter>(result.missed.length > 0 ? "missed" : "all");
  const byId = useMemo(() => new Map(deck.questions.map((entry) => [entry.id, entry])), [deck]);
  const missed = useMemo(() => new Set(result.missed), [result.missed]);
  const shown = result.items
    .map((item, position) => ({ item, position }))
    .filter(({ item }) =>
      filter === "missed" ? missed.has(item.id) : filter === "flagged" ? item.flagged : true,
    );

  return (
    <div className="space-y-8">
      <Surface className="space-y-4 p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-fg-muted">{label} · Results</h2>
        <p className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <span className="text-[34px] font-semibold tracking-tight text-fg tabular-nums">
            {result.percent}%
          </span>
          <span className="text-sm text-fg-muted">
            {result.correct} of {result.scored} correct
            {result.total > result.scored
              ? ` · ${result.total - result.scored} without a stated answer, not scored`
              : ""}
          </span>
          <span className="text-sm text-fg-muted">
            {result.answered} of {result.total} answered · {result.flagged.length} flagged · time{" "}
            {clock(result.elapsedSeconds)}
          </span>
        </p>
        <p className="text-[12.5px] text-fg-subtle">
          Marked on this device against the imported answer key. Simulation results are kept on this
          device and do not change lecture completion or MCQ statistics.
        </p>
      </Surface>

      <section aria-labelledby="breakdown-heading" className="space-y-4">
        <h3 id="breakdown-heading" className="text-sm font-semibold text-fg">
          Domain breakdown
        </h3>
        <DomainTable caption="Score by lecture" rows={result.byLecture} />
        <DomainTable caption="Score by topic" rows={result.byTopic} />
      </section>

      <DrillLauncher result={result} onDrill={onDrill} />

      <section aria-labelledby="review-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="review-heading" className="text-sm font-semibold text-fg">
            Question review
          </h3>
          <div className="flex gap-1.5" role="group" aria-label="Show questions">
            {(
              [
                ["missed", `Missed (${result.missed.length})`],
                ["flagged", `Flagged (${result.flagged.length})`],
                ["all", `All (${result.total})`],
              ] as const
            ).map(([value, text]) => (
              <Button
                key={value}
                size="sm"
                variant={filter === value ? "primary" : "ghost"}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {text}
              </Button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="text-[13.5px] text-fg-muted">No questions here.</p>
        ) : (
          <ol className="space-y-4">
            {shown.map(({ item, position }) => {
              const entry = byId.get(item.id);
              const reveal = deck.answers[item.id];
              if (!entry || !reveal) return null;
              const feedback = { ...reveal, correct: item.correct };
              return (
                <li
                  key={item.id}
                  className="space-y-4 rounded-xl border border-border bg-surface p-5"
                >
                  {item.flagged ? (
                    <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-warning">
                      <Flag aria-hidden="true" className="size-3.5 fill-warning" /> Flagged
                    </p>
                  ) : null}
                  <QuestionStem
                    question={entry.question}
                    resourceId={entry.resourceId}
                    position={`Question ${position + 1} of ${result.total}`}
                  />
                  <ul className="space-y-2">
                    {entry.question.options.map((option, optionIndex) => {
                      const mark = optionMark(optionIndex, item.selected, feedback);
                      return (
                        <li
                          key={option.label}
                          className="flex items-start rounded-lg border border-border px-3 py-2.5"
                        >
                          <OptionLabel
                            label={option.label}
                            text={option.text}
                            mark={mark}
                            suffix={
                              <MarkWord mark={mark} selected={item.selected === optionIndex} />
                            }
                          />
                        </li>
                      );
                    })}
                  </ul>
                  <FeedbackPanel
                    question={entry.question}
                    feedback={feedback}
                    selected={item.selected}
                    resourceId={entry.resourceId}
                  />
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {history.length > 1 ? (
        <section aria-labelledby="history-heading" className="space-y-2">
          <h3 id="history-heading" className="text-sm font-semibold text-fg">
            Earlier simulations on this device
          </h3>
          <ul className="space-y-1 text-[13.5px] text-fg-muted">
            {history.slice(1).map((entry) => (
              <li key={entry.id}>
                {new Date(entry.submittedAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}{" "}
                · {entry.label} · {entry.percent}% ({entry.correct}/{entry.scored})
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Button variant="secondary" onClick={onNew}>
        Set up a new exam
      </Button>
    </div>
  );
}
