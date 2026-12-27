"use client";

import { Badge, Button, cn } from "@medos/ui";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import { downloadTextFile, fileSlug } from "@/lib/download-file";

import { type ClinicalCase, STAGE_LABELS } from "./case-file";
import {
  type RunMode,
  type RunSummary,
  formatDuration,
  remainingMs,
  runReducer,
  scoreRun,
  startRun,
  summarizeRun,
  summaryMarkdown,
} from "./engine";

/*
 * The case runner: one stage at a time, hints on request, model answers after
 * answering (practice) or after the station (OSCE), then rubric marking and a
 * summary that can be saved as Markdown or JSON. All content comes from the
 * imported case file; nothing is generated.
 */

interface CaseRunnerProps {
  clinicalCase: ClinicalCase;
  mode: RunMode;
  onExit: () => void;
  /** Called once when the summary is reached, to keep the attempt on this device. */
  onComplete?: (summary: RunSummary) => void;
  /** Injected in tests. */
  now?: () => number;
}

const panel = "space-y-4 rounded-xl border border-border bg-surface p-5 sm:p-6";

export function CaseRunner({
  clinicalCase,
  mode,
  onExit,
  onComplete,
  now = Date.now,
}: CaseRunnerProps) {
  const reducer = useMemo(() => runReducer(clinicalCase), [clinicalCase]);
  const [state, dispatch] = useReducer(reducer, undefined, () =>
    startRun(clinicalCase, mode, now()),
  );
  const [clock, setClock] = useState(() => now());
  const heading = useRef<HTMLHeadingElement>(null);
  const recorded = useRef(false);

  // OSCE: a one-second clock that also ends the station when time runs out.
  const timed = state.mode === "osce" && state.phase === "stages";
  useEffect(() => {
    if (!timed) return;
    const id = window.setInterval(() => {
      const at = now();
      setClock(at);
      dispatch({ type: "tick", now: at });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timed, now]);

  // Move focus to the new heading when the stage or phase changes.
  useEffect(() => {
    heading.current?.focus();
  }, [state.stage, state.phase]);

  const summary = useMemo(
    () => (state.phase === "summary" ? summarizeRun(clinicalCase, state) : null),
    [clinicalCase, state],
  );
  useEffect(() => {
    if (summary && !recorded.current) {
      recorded.current = true;
      onComplete?.(summary);
    }
  }, [summary, onComplete]);

  const left = remainingMs(clinicalCase, state, clock);
  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="text-[13px] text-fg-muted">
          {state.mode === "osce" ? "OSCE station" : "Practice case"} · {clinicalCase.source}
        </p>
        <h2 className="font-display text-[1.3rem] font-semibold text-fg">{clinicalCase.title}</h2>
      </div>
      <div className="flex items-center gap-2">
        {left !== null ? (
          <Badge tone={left < 60_000 ? "danger" : "outline"}>
            <span role="timer" aria-label="Time left" className="tabular-nums">
              {formatDuration(left / 1000)}
            </span>
          </Badge>
        ) : null}
        <Button size="sm" variant="ghost" onClick={onExit}>
          Leave case
        </Button>
      </div>
    </div>
  );

  if (summary) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        {header}
        <SummaryView summary={summary} headingRef={heading} />
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              downloadTextFile(
                `${fileSlug(clinicalCase.title)}-summary.md`,
                summaryMarkdown(summary),
                "text/markdown",
              )
            }
          >
            Save as Markdown
          </Button>
          <Button
            onClick={() =>
              downloadTextFile(
                `${fileSlug(clinicalCase.title)}-summary.json`,
                `${JSON.stringify(summary, null, 2)}\n`,
                "application/json",
              )
            }
          >
            Save as JSON
          </Button>
          <Button variant="primary" onClick={onExit}>
            Back to cases
          </Button>
        </div>
      </div>
    );
  }

  if (state.phase === "marking" && clinicalCase.osce) {
    const score = scoreRun(clinicalCase, state);
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        {header}
        <section className={panel} aria-labelledby="case-marking">
          <h3
            id="case-marking"
            ref={heading}
            tabIndex={-1}
            className="text-[15px] font-semibold text-fg focus:outline-none"
          >
            {state.endReason === "time-up" ? "Time is up. Mark the station" : "Mark the station"}
          </h3>
          <p className="text-[13px] text-fg-muted">
            Tick each criterion that was met, yourself or with a peer examiner. The model answers
            are below each stage.
          </p>
          <ul className="space-y-2">
            {clinicalCase.osce.rubric.map((item) => (
              <li key={item.id}>
                <label className="flex items-start gap-3 text-[14.5px] text-fg">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 accent-[var(--accent)]"
                    checked={state.marks[item.id] === true}
                    onChange={(event) =>
                      dispatch({ type: "mark", itemId: item.id, achieved: event.target.checked })
                    }
                  />
                  <span>
                    {item.criterion}{" "}
                    <span className="text-fg-subtle">
                      ({item.points} {item.points === 1 ? "point" : "points"}
                      {item.stage ? ` · ${STAGE_LABELS[item.stage]}` : ""})
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {score ? (
            <p className="text-sm text-fg" aria-live="polite">
              {score.achieved} of {score.total} points ({score.percent}%)
            </p>
          ) : null}
          <Button variant="primary" onClick={() => dispatch({ type: "finish", now: now() })}>
            See the summary
          </Button>
        </section>
        <ModelAnswers clinicalCase={clinicalCase} responses={state.stages.map((s) => s.response)} />
      </div>
    );
  }

  const index = state.stage;
  const stage = clinicalCase.stages[index];
  const progress = state.stages[index];
  if (!stage || !progress) return null;
  const last = index === clinicalCase.stages.length - 1;
  const responseId = `case-response-${index}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {header}
      {index === 0 ? (
        <section className={panel} aria-label="Case">
          <p className="text-[16px] leading-[1.65] whitespace-pre-wrap text-fg">
            {clinicalCase.stem}
          </p>
        </section>
      ) : null}
      <ol className="flex flex-wrap gap-1.5" aria-label="Stages">
        {clinicalCase.stages.map((entry, position) => (
          <li
            key={position}
            aria-current={position === index ? "step" : undefined}
            className={cn(
              "rounded-md border px-2 py-1 text-[12px]",
              position === index
                ? "border-accent text-fg"
                : position < index
                  ? "border-border text-fg-muted"
                  : "border-border text-fg-subtle",
            )}
          >
            {STAGE_LABELS[entry.kind]}
          </li>
        ))}
      </ol>
      <section className={panel} aria-labelledby="case-stage">
        <div className="space-y-1">
          <p className="text-[13px] font-semibold text-fg-muted">
            Stage {index + 1} of {clinicalCase.stages.length} · {STAGE_LABELS[stage.kind]}
          </p>
          <h3
            id="case-stage"
            ref={heading}
            tabIndex={-1}
            className="text-[17px] font-semibold text-fg focus:outline-none"
          >
            {stage.title}
          </h3>
        </div>
        {stage.information ? (
          <div className="rounded-lg bg-subtle px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap text-fg">
            {stage.information}
          </div>
        ) : null}
        <p className="text-[15.5px] leading-relaxed whitespace-pre-wrap text-fg">{stage.prompt}</p>

        <div className="space-y-2">
          <label htmlFor={responseId} className="block text-sm font-medium text-fg">
            Your answer
          </label>
          <textarea
            id={responseId}
            value={progress.response}
            onChange={(event) =>
              dispatch({ type: "respond", text: event.target.value, now: now() })
            }
            rows={5}
            className="block w-full resize-y rounded-lg border border-border-strong bg-surface px-3 py-2 text-[15px] leading-relaxed text-fg focus:border-accent focus:outline-none"
          />
        </div>

        {progress.hintsShown > 0 ? (
          <ol className="space-y-1.5" aria-label="Hints">
            {stage.hints.slice(0, progress.hintsShown).map((hint, position) => (
              <li key={position} className="text-[14px] text-fg-muted">
                <span className="font-medium text-fg">Hint {position + 1}:</span> {hint}
              </li>
            ))}
          </ol>
        ) : null}

        {progress.answerShown ? (
          <div className="space-y-1.5" aria-live="polite">
            <h4 className="text-sm font-semibold text-fg">Model answer</h4>
            <ul className="list-disc space-y-1 pl-5 text-[14.5px] text-fg">
              {stage.modelAnswer.map((point, position) => (
                <li key={position}>{point}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {progress.hintsShown < stage.hints.length ? (
            <Button size="sm" onClick={() => dispatch({ type: "hint", now: now() })}>
              Show a hint ({stage.hints.length - progress.hintsShown} left)
            </Button>
          ) : null}
          {state.mode === "practice" && !progress.answerShown ? (
            <Button size="sm" onClick={() => dispatch({ type: "reveal-answer", now: now() })}>
              Show model answer
            </Button>
          ) : null}
        </div>
      </section>

      <div className="flex flex-wrap justify-between gap-2">
        {state.mode === "practice" && index > 0 ? (
          <Button onClick={() => dispatch({ type: "back", now: now() })}>Previous stage</Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          {state.mode === "osce" && !last ? (
            <Button variant="ghost" onClick={() => dispatch({ type: "end-stages", now: now() })}>
              End station
            </Button>
          ) : null}
          <Button variant="primary" onClick={() => dispatch({ type: "next", now: now() })}>
            {last ? (clinicalCase.osce ? "Finish and mark" : "Finish case") : "Next stage"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ModelAnswers({
  clinicalCase,
  responses,
}: {
  clinicalCase: ClinicalCase;
  responses: readonly string[];
}) {
  return (
    <section className="space-y-3" aria-labelledby="case-model-answers">
      <h3 id="case-model-answers" className="text-[15px] font-semibold text-fg">
        Model answers
      </h3>
      {clinicalCase.stages.map((stage, index) => (
        <div key={index} className={panel}>
          <p className="text-[13px] font-semibold text-fg-muted">
            {STAGE_LABELS[stage.kind]} · {stage.title}
          </p>
          <ul className="list-disc space-y-1 pl-5 text-[14.5px] text-fg">
            {stage.modelAnswer.map((point, position) => (
              <li key={position}>{point}</li>
            ))}
          </ul>
          <p className="text-[13px] whitespace-pre-wrap text-fg-muted">
            <span className="font-medium text-fg">Your answer:</span>{" "}
            {responses[index]?.trim() || "No answer written."}
          </p>
        </div>
      ))}
    </section>
  );
}

function SummaryView({
  summary,
  headingRef,
}: {
  summary: RunSummary;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <section className={panel} aria-labelledby="case-summary">
      <h3
        id="case-summary"
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-[1.2rem] font-semibold text-fg focus:outline-none"
      >
        Summary
      </h3>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-fg-muted">Time</dt>
          <dd className="font-semibold text-fg tabular-nums">
            {formatDuration(summary.elapsedSeconds)}
            {summary.endReason === "time-up" ? " (time ran out)" : ""}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Hints used</dt>
          <dd className="font-semibold text-fg tabular-nums">{summary.hintsUsed}</dd>
        </div>
        {summary.score ? (
          <>
            <div>
              <dt className="text-fg-muted">Score</dt>
              <dd className="font-semibold text-fg tabular-nums">
                {summary.score.achieved}/{summary.score.total} ({summary.score.percent}%)
              </dd>
            </div>
            {summary.score.passed !== null ? (
              <div>
                <dt className="text-fg-muted">Pass mark</dt>
                <dd className="font-semibold text-fg">
                  {summary.score.passed ? "Met" : "Not met"}
                </dd>
              </div>
            ) : null}
          </>
        ) : null}
      </dl>
      <table className="w-full text-left text-[13.5px]">
        <thead className="text-fg-muted">
          <tr>
            <th className="py-1 font-medium">Stage</th>
            <th className="py-1 font-medium">Time</th>
            <th className="py-1 font-medium">Hints</th>
          </tr>
        </thead>
        <tbody className="text-fg">
          {summary.stages.map((stage, index) => (
            <tr key={index} className="border-t border-border">
              <td className="py-1.5">{STAGE_LABELS[stage.kind]}</td>
              <td className="py-1.5 tabular-nums">{formatDuration(stage.seconds)}</td>
              <td className="py-1.5 tabular-nums">
                {stage.hintsUsed}/{stage.hintsAvailable}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
