"use client";

import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, cn } from "@medos/ui";
import { Flag, ListChecks } from "lucide-react";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";

import { OptionLabel, QuestionStem, optionMark } from "../mcq/question";

import { Countdown } from "./countdown";
import type { DeckQuestion, StudyDeck } from "./deck";
import type { SimulationAction, SimulationState } from "./engine";
import { plainStem } from "./plain-stem";

/*
 * The exam itself: one question at a time, a navigator, flags, a drawer to
 * review flagged (and unanswered) questions before submitting, and the
 * countdown. Nothing about the answers is shown until the exam is submitted;
 * the answer key is never read here.
 */

export function SimulationRunner({
  deck,
  state,
  dispatch,
  onSubmit,
  saveFailed,
  now = Date.now,
}: {
  deck: StudyDeck;
  state: SimulationState;
  dispatch: (action: SimulationAction) => void;
  /** Called with the time spent on the current question. */
  onSubmit: (spentMs: number) => void;
  /** The device refused to save progress (storage full or disabled). */
  saveFailed: boolean;
  /** The clock (injectable for tests). */
  now?: () => number;
}) {
  const byId = useMemo(() => new Map(deck.questions.map((entry) => [entry.id, entry])), [deck]);
  const questions = useMemo(
    () =>
      state.questionIds.flatMap((id) => {
        const entry = byId.get(id);
        return entry ? [entry] : [];
      }),
    [byId, state.questionIds],
  );
  const [confirming, setConfirming] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [drawerFilter, setDrawerFilter] = useState<"flagged" | "unanswered">("flagged");
  const shownAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);

  const index = Math.min(state.index, questions.length - 1);
  const entry: DeckQuestion | undefined = questions[index];
  const flagged = useMemo(() => new Set(state.flagged), [state.flagged]);

  useEffect(() => {
    shownAt.current = performance.now();
  }, [index]);

  // The exam starts with focus on the question, so the keyboard keys work at once.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  /** Time on the current question since it was shown, counted only while visible. */
  const spent = () => {
    const now = performance.now();
    const ms =
      shownAt.current > 0 && document.visibilityState === "visible" ? now - shownAt.current : 0;
    shownAt.current = now;
    return ms;
  };

  if (!entry) return null;

  const go = (next: number) => {
    if (next < 0 || next >= questions.length || next === index) return;
    dispatch({ type: "go", index: next, now: now(), spentMs: spent() });
    window.requestAnimationFrame(() => heading.current?.focus());
  };

  const submit = () => onSubmit(spent());

  const choose = (optionIndex: number) => dispatch({ type: "answer", id: entry.id, optionIndex });
  const toggleFlag = () => dispatch({ type: "toggle-flag", id: entry.id });

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || confirming || drawer) return;
    if ((event.target as HTMLElement).closest("input[type=number], textarea")) return;
    const key = event.key.toUpperCase();
    const letter = entry.question.options.findIndex((option) => option.label === key);
    const digit = /^[1-9]$/.test(key) ? Number(key) - 1 : -1;
    const pick = letter >= 0 ? letter : digit < entry.question.options.length ? digit : -1;
    if (pick >= 0) {
      event.preventDefault();
      choose(pick);
    } else if (key === "F") {
      event.preventDefault();
      toggleFlag();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      go(index + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(index - 1);
    }
  };

  const answeredCount = questions.filter((item) => state.answers[item.id] !== undefined).length;
  const unanswered = questions.length - answeredCount;
  const lecture = deck.lectures.find((item) => item.id === entry.lectureId);
  const listed = questions
    .map((item, position) => ({ item, position }))
    .filter(({ item }) =>
      drawerFilter === "flagged" ? flagged.has(item.id) : state.answers[item.id] === undefined,
    );

  return (
    <div onKeyDown={onKeyDown} className="grid gap-6 @min-[56rem]:grid-cols-[minmax(0,1fr)_15rem]">
      <section
        aria-labelledby="simulation-question-heading"
        className="min-w-0 space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="simulation-question-heading"
            ref={heading}
            tabIndex={-1}
            className="text-[13px] font-semibold text-fg-muted focus:outline-none"
          >
            {state.label} · Question {index + 1} of {questions.length}
          </h2>
          <div className="flex items-center gap-3 text-[13px]">
            {saveFailed ? (
              <span className="text-danger">Not saved on this device</span>
            ) : (
              <span className="text-fg-subtle">Saved on this device</span>
            )}
            {state.deadline !== null ? (
              <Countdown deadline={state.deadline} onExpire={submit} now={now} />
            ) : (
              <span className="text-fg-subtle">Untimed</span>
            )}
          </div>
        </div>

        {lecture ? <p className="text-[12.5px] text-fg-subtle">{lecture.label}</p> : null}

        <QuestionStem
          question={entry.question}
          resourceId={entry.resourceId}
          position={`Question ${index + 1} of ${questions.length}`}
        />

        <fieldset className="space-y-2">
          <legend className="sr-only">Options</legend>
          {entry.question.options.map((option, optionIndex) => (
            <label
              key={option.label}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors duration-150 hover:bg-subtle/70 has-[:checked]:border-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
            >
              <input
                type="radio"
                name={`simulation-${entry.id}`}
                value={optionIndex}
                checked={state.answers[entry.id] === optionIndex}
                onChange={() => choose(optionIndex)}
                className="sr-only"
              />
              <OptionLabel
                label={option.label}
                text={option.text}
                mark={optionMark(optionIndex, state.answers[entry.id] ?? null, null)}
              />
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => go(index - 1)} disabled={index === 0}>
              Previous
            </Button>
            <Button
              variant="secondary"
              onClick={toggleFlag}
              aria-pressed={flagged.has(entry.id)}
              className="aria-pressed:border-warning aria-pressed:text-warning"
            >
              <Flag aria-hidden="true" />
              {flagged.has(entry.id) ? "Flagged" : "Flag"}
            </Button>
          </div>
          <div className="flex gap-2">
            {index < questions.length - 1 ? (
              <Button variant="secondary" onClick={() => go(index + 1)}>
                Next
              </Button>
            ) : null}
            <Button variant="primary" onClick={() => setConfirming(true)}>
              Submit exam
            </Button>
          </div>
        </div>
        <p className="text-[12.5px] text-fg-subtle">
          Keys: A–D or 1–4 to choose, F to flag, ← → to move between questions.
        </p>
      </section>

      <nav
        aria-label="Question navigator"
        className="space-y-3 @min-[56rem]:sticky @min-[56rem]:top-20 @min-[56rem]:self-start"
      >
        <p className="text-[13px] text-fg-muted">
          {answeredCount} of {questions.length} answered · {flagged.size} flagged
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="w-full"
          onClick={() => {
            setDrawerFilter(flagged.size > 0 ? "flagged" : "unanswered");
            setDrawer(true);
          }}
        >
          <ListChecks aria-hidden="true" />
          Review flagged
        </Button>
        <ol className="grid grid-cols-6 gap-1.5 @min-[56rem]:grid-cols-5">
          {questions.map((item, position) => {
            const isAnswered = state.answers[item.id] !== undefined;
            const isFlagged = flagged.has(item.id);
            const label = [isAnswered ? "answered" : "unanswered", isFlagged ? "flagged" : null]
              .filter(Boolean)
              .join(", ");
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => go(position)}
                  aria-current={position === index ? "step" : undefined}
                  aria-label={`Question ${position + 1}, ${label}`}
                  className={cn(
                    "relative flex h-9 w-full items-center justify-center rounded-md border text-[13px] font-medium tabular-nums transition-colors duration-150",
                    isAnswered
                      ? "border-accent/40 bg-accent-soft text-accent"
                      : "border-border bg-surface text-fg-muted hover:bg-subtle",
                    position === index && "ring-2 ring-accent",
                  )}
                >
                  {position + 1}
                  {isFlagged ? (
                    <Flag
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 size-3.5 fill-warning text-warning"
                    />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="text-[12px] leading-relaxed text-fg-subtle">
          Progress is kept on this device, so the exam works offline and survives a reload. No
          answers are shown until you submit.
        </p>
      </nav>

      <Dialog open={drawer} onOpenChange={setDrawer}>
        <DialogContent placement="right" closeLabel="Close review" className="p-5">
          <DialogTitle>Review before submitting</DialogTitle>
          <DialogDescription>
            {flagged.size} flagged · {unanswered} unanswered
          </DialogDescription>
          <div className="mt-4 flex gap-1.5" role="group" aria-label="Show">
            {(["flagged", "unanswered"] as const).map((filter) => (
              <Button
                key={filter}
                size="sm"
                variant={drawerFilter === filter ? "primary" : "ghost"}
                aria-pressed={drawerFilter === filter}
                onClick={() => setDrawerFilter(filter)}
              >
                {filter === "flagged" ? "Flagged" : "Unanswered"}
              </Button>
            ))}
          </div>
          {listed.length === 0 ? (
            <p className="mt-4 text-[13.5px] text-fg-muted">
              {drawerFilter === "flagged"
                ? "No flagged questions. Press F on a question to flag it."
                : "Every question is answered."}
            </p>
          ) : (
            <ul className="mt-4 space-y-2" aria-label={`${drawerFilter} questions`}>
              {listed.map(({ item, position }) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawer(false);
                      go(position);
                    }}
                    className="w-full rounded-lg border border-border px-3 py-2 text-left hover:bg-subtle"
                  >
                    <span className="flex items-center gap-2 text-[12.5px] font-semibold text-fg-muted">
                      Question {position + 1}
                      {flagged.has(item.id) ? (
                        <Flag aria-label="flagged" className="size-3.5 fill-warning text-warning" />
                      ) : null}
                      <span className="font-normal">
                        {state.answers[item.id] === undefined ? "Unanswered" : "Answered"}
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[13.5px] text-fg">
                      {plainStem(item.question.stem)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 border-t border-border pt-4">
            <Button
              variant="primary"
              className="w-full"
              onClick={() => {
                setDrawer(false);
                setConfirming(true);
              }}
            >
              Submit exam
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogTitle>Submit the exam?</DialogTitle>
          <DialogDescription>
            {unanswered > 0
              ? `${unanswered} ${unanswered === 1 ? "question is" : "questions are"} unanswered and will count as not correct.`
              : "All questions are answered."}{" "}
            {flagged.size > 0 ? `${flagged.size} flagged.` : null} You cannot change answers
            afterwards.
          </DialogDescription>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {flagged.size > 0 || unanswered > 0 ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setConfirming(false);
                  setDrawerFilter(flagged.size > 0 ? "flagged" : "unanswered");
                  setDrawer(true);
                }}
              >
                Review first
              </Button>
            ) : null}
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep working
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirming(false);
                submit();
              }}
            >
              Submit
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
