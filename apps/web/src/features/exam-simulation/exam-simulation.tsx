"use client";

import { EmptyState, Notice, Skeleton, Surface } from "@medos/ui";
import { CloudOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { type StudyDeck, isStudyDeck } from "./deck";
import {
  type SimulationAction,
  type SimulationConfig,
  createSimulation,
  isExpired,
  scoreSimulation,
  simulationReducer,
} from "./engine";
import { SimulationResults } from "./results";
import { SimulationRunner } from "./runner";
import { SetupForm } from "./setup-form";
import { SERVER_SNAPSHOT, createSimulationStore, withHistory } from "./storage";

/*
 * The timed exam simulation for one course. The course's questions come from
 * its study deck, which the service worker keeps for offline use; the exam in
 * progress and the results are kept on this device. Nothing here needs the
 * network once the deck has been loaded once.
 */

export function deckUrl(courseSlug: string): string {
  return `/api/study-decks/${encodeURIComponent(courseSlug)}`;
}

type DeckState =
  | { status: "loading" }
  | { status: "ready"; deck: StudyDeck }
  | { status: "error"; reason: "offline" | "signed-out" | "not-found" | "failed" };

const ERRORS = {
  offline:
    "You are offline and this course's questions are not saved on this device yet. Open this page once while online and it will work offline from then on.",
  "signed-out": "Your session has ended. Sign in again to load this course's questions.",
  "not-found": "This course could not be found.",
  failed: "The questions could not be loaded. Reload the page to try again.",
} as const;

export const NO_MATCH = "No questions match this choice. Choose other lectures.";

const noSubscription = () => () => undefined;
const serverSnapshot = () => SERVER_SNAPSHOT;
const ignoreUpdate = () => undefined;

export function ExamSimulation({
  courseSlug,
  now = Date.now,
  random = Math.random,
}: {
  courseSlug: string;
  /** Injectable clock and randomness, for tests. */
  now?: () => number;
  random?: () => number;
}) {
  const [deckState, setDeckState] = useState<DeckState>({ status: "loading" });
  // One store per course; the page renders this component once per course.
  const [store] = useState(() =>
    typeof window === "undefined" ? null : createSimulationStore(courseSlug),
  );
  const { saved, saveFailed } = useSyncExternalStore(
    store?.subscribe ?? noSubscription,
    store?.getSnapshot ?? serverSnapshot,
    serverSnapshot,
  );
  const update = store?.update ?? ignoreUpdate;
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(deckUrl(courseSlug), {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (response.status === 401) return setDeckState({ status: "error", reason: "signed-out" });
        if (response.status === 404) return setDeckState({ status: "error", reason: "not-found" });
        if (response.status === 503) return setDeckState({ status: "error", reason: "offline" });
        const body: unknown = response.ok ? await response.json() : null;
        setDeckState(
          isStudyDeck(body)
            ? { status: "ready", deck: body }
            : { status: "error", reason: "failed" },
        );
      } catch {
        if (controller.signal.aborted) return;
        setDeckState({
          status: "error",
          reason: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "failed",
        });
      }
    })();
    return () => controller.abort();
  }, [courseSlug]);

  const deck = deckState.status === "ready" ? deckState.deck : null;
  const active = saved.active;

  const finish = useCallback(
    (spentMs: number) => {
      update((current) => {
        if (!current.active || current.active.status === "submitted" || !deck) return current;
        const submitted = simulationReducer(current.active, {
          type: "submit",
          now: now(),
          spentMs,
        });
        const result = scoreSimulation(submitted, deck);
        return {
          active: submitted,
          history: withHistory(current.history, {
            id: submitted.id,
            label: submitted.label,
            submittedAt: submitted.submittedAt ?? now(),
            correct: result.correct,
            scored: result.scored,
            total: result.total,
            percent: result.percent,
          }),
        };
      });
    },
    [deck, now, update],
  );

  // An exam whose time ran out while the page was closed is submitted on return.
  useEffect(() => {
    if (deck && active?.status === "in-progress" && isExpired(active, now())) finish(0);
  }, [active, deck, finish, now]);

  const dispatch = useCallback(
    (action: SimulationAction) =>
      update((current) =>
        current.active
          ? { ...current, active: simulationReducer(current.active, action) }
          : current,
      ),
    [update],
  );

  const start = (config: SimulationConfig) => {
    if (!deck) return;
    const state = createSimulation(deck, config, now(), random);
    if (!state) {
      setSetupError(NO_MATCH);
      return;
    }
    setSetupError(null);
    // The runner moves focus (and so the view) to the first question.
    update((current) => ({ active: state, history: current.history }));
  };

  const result = useMemo(
    () => (deck && active?.status === "submitted" ? scoreSimulation(active, deck) : null),
    [active, deck],
  );

  if (deckState.status === "error") {
    return (
      <Surface>
        <EmptyState
          icon={deckState.reason === "offline" ? <CloudOff /> : undefined}
          title={
            deckState.reason === "offline" ? "Not available offline yet" : "Questions not loaded"
          }
          description={ERRORS[deckState.reason]}
        />
      </Surface>
    );
  }

  if (!deck || !store) {
    return (
      <div aria-busy="true" aria-label="Loading questions" className="space-y-3">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (deck.questions.length === 0) {
    return (
      <Surface>
        <EmptyState
          title="No questions in this course yet"
          description="Imported MCQ quizzes of this course's lectures appear here. Sync a lecture folder with a quiz to start."
        />
      </Surface>
    );
  }

  if (active && result) {
    return (
      <SimulationResults
        deck={deck}
        label={active.label}
        result={result}
        history={saved.history}
        onDrill={start}
        onNew={() => update((current) => ({ active: null, history: current.history }))}
      />
    );
  }

  if (active) {
    return (
      <SimulationRunner
        deck={deck}
        state={active}
        dispatch={dispatch}
        onSubmit={finish}
        saveFailed={saveFailed}
        now={now}
      />
    );
  }

  return (
    <div className="space-y-6">
      {deck.outdatedQuizzes > 0 ? (
        <Notice tone="warning">
          {deck.outdatedQuizzes === 1
            ? "One quiz file has"
            : `${deck.outdatedQuizzes} quiz files have`}{" "}
          changed since their questions were read. Sync again to use the latest version.
        </Notice>
      ) : null}
      <Surface className="p-5 sm:p-6">
        <SetupForm deck={deck} onStart={start} error={setupError} />
      </Surface>
      {saved.history.length > 0 ? (
        <section aria-labelledby="recent-heading" className="space-y-2">
          <h2 id="recent-heading" className="text-sm font-semibold text-fg">
            Recent simulations on this device
          </h2>
          <ul className="space-y-1 text-[13.5px] text-fg-muted">
            {saved.history.map((entry) => (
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
      <p className="text-[12.5px] text-fg-subtle">
        Questions as of{" "}
        {new Date(deck.generatedAt).toLocaleString(undefined, {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })}
        . After this page has loaded once, exams work without a connection.
      </p>
      {saveFailed ? (
        <Notice tone="warning">
          This browser is not letting MedOS save on this device, so an exam would be lost on reload.
          Check that site data is allowed for MedOS.
        </Notice>
      ) : null}
    </div>
  );
}
