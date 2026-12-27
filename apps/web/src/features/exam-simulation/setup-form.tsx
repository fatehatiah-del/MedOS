"use client";

import { Button, Field, Input } from "@medos/ui";
import { type FormEvent, useId, useMemo, useState } from "react";

import type { StudyDeck } from "./deck";
import {
  MAX_MINUTES,
  SECONDS_PER_QUESTION,
  type SimulationConfig,
  matchingQuestions,
} from "./engine";

/*
 * Setting up an exam simulation: which lectures, how many questions, the time
 * limit (90 seconds a question by default, a total of the user's choosing, or
 * none) and whether to shuffle.
 */

const PRESETS = [20, 40, 60, 100];

export function SetupForm({
  deck,
  onStart,
  error,
}: {
  deck: StudyDeck;
  onStart: (config: SimulationConfig) => void;
  error: string | null;
}) {
  const ids = { count: useId(), minutes: useId(), shuffle: useId() };
  const [lectureIds, setLectureIds] = useState<string[]>([]);
  const [countText, setCountText] = useState(() => String(Math.min(40, deck.questions.length)));
  const [timing, setTiming] = useState<"default" | "custom" | "untimed">("default");
  const [minutesText, setMinutesText] = useState("60");
  const [shuffle, setShuffle] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);

  const available = useMemo(
    () =>
      matchingQuestions(deck, {
        count: null,
        timeLimitSeconds: null,
        lectureIds,
        shuffle: false,
        label: "",
      }).length,
    [deck, lectureIds],
  );
  const perLecture = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of deck.questions) {
      counts.set(entry.lectureId, (counts.get(entry.lectureId) ?? 0) + 1);
    }
    return counts;
  }, [deck]);

  const count = Math.min(Number.parseInt(countText, 10) || 0, available);
  const defaultMinutes = Math.ceil((count * SECONDS_PER_QUESTION) / 60);

  const toggleLecture = (id: string) =>
    setLectureIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const requested = Number.parseInt(countText, 10);
    if (!Number.isInteger(requested) || requested < 1) {
      setProblem("Choose at least one question.");
      return;
    }
    const minutes = Number.parseInt(minutesText, 10);
    if (
      timing === "custom" &&
      (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES)
    ) {
      setProblem(`Choose a time limit between 1 and ${MAX_MINUTES} minutes.`);
      return;
    }
    setProblem(null);
    const questions = Math.min(requested, available);
    onStart({
      count: questions,
      timeLimitSeconds:
        timing === "untimed"
          ? null
          : timing === "custom"
            ? minutes * 60
            : Math.min(questions * SECONDS_PER_QUESTION, MAX_MINUTES * 60),
      lectureIds,
      shuffle,
      label: "Exam simulation",
    });
  };

  const message = problem ?? error;

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <fieldset className="space-y-2">
        <legend className="text-[13px] font-medium text-fg">Lectures</legend>
        <p className="text-xs text-fg-subtle">
          {lectureIds.length === 0
            ? "All lectures with questions. Tick lectures to narrow the exam."
            : `${lectureIds.length} of ${deck.lectures.length} lectures.`}
        </p>
        <ul className="grid gap-1.5 @2xl:grid-cols-2">
          {deck.lectures.map((lecture) => (
            <li key={lecture.id}>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border px-3 py-2 text-[13.5px] hover:bg-subtle/70 has-[:checked]:border-accent">
                <input
                  type="checkbox"
                  checked={lectureIds.includes(lecture.id)}
                  onChange={() => toggleLecture(lecture.id)}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-fg">{lecture.title}</span>
                  <span className="block text-xs text-fg-subtle">
                    Week {lecture.weekNumber} · Lecture {lecture.number} ·{" "}
                    {perLecture.get(lecture.id) ?? 0} questions
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="grid gap-5 @2xl:grid-cols-2">
        <Field label="Number of questions" htmlFor={ids.count} hint={`${available} available.`}>
          <Input
            id={ids.count}
            type="number"
            inputMode="numeric"
            min={1}
            max={available}
            value={countText}
            onChange={(event) => setCountText(event.target.value)}
            aria-describedby={`${ids.count}-hint`}
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            {PRESETS.filter((preset) => preset < available).map((preset) => (
              <Button
                key={preset}
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setCountText(String(preset))}
              >
                {preset}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setCountText(String(available))}
            >
              All {available}
            </Button>
          </div>
        </Field>

        <fieldset className="space-y-2">
          <legend className="text-[13px] font-medium text-fg">Time limit</legend>
          {(
            [
              ["default", `${defaultMinutes} min (90 s a question)`],
              ["custom", "Choose a total"],
              ["untimed", "Untimed"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-[13.5px] text-fg">
              <input
                type="radio"
                name="simulation-timing"
                value={value}
                checked={timing === value}
                onChange={() => setTiming(value)}
                className="accent-[var(--accent)]"
              />
              {label}
            </label>
          ))}
          {timing === "custom" ? (
            <Field label="Minutes" htmlFor={ids.minutes} className="max-w-40 pt-1">
              <Input
                id={ids.minutes}
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_MINUTES}
                value={minutesText}
                onChange={(event) => setMinutesText(event.target.value)}
              />
            </Field>
          ) : null}
        </fieldset>
      </div>

      <label htmlFor={ids.shuffle} className="flex items-center gap-2 text-[13.5px] text-fg">
        <input
          id={ids.shuffle}
          type="checkbox"
          checked={shuffle}
          onChange={(event) => setShuffle(event.target.checked)}
          className="accent-[var(--accent)]"
        />
        Shuffle questions across lectures
      </label>

      {message ? (
        <p role="alert" className="text-[13.5px] font-medium text-danger">
          {message}
        </p>
      ) : null}

      <Button type="submit" variant="primary" disabled={available === 0}>
        Start exam · {count} {count === 1 ? "question" : "questions"}
      </Button>
    </form>
  );
}
