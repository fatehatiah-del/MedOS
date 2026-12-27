"use client";

import { Button, Progress, cn } from "@medos/ui";
import Link from "next/link";
import { useEffect, useEffectEvent, useReducer, useRef, useState, useTransition } from "react";

import { rateFlashcard, undoFlashcardRating } from "@/features/flashcards/actions";
import type { ReviewCard } from "@/features/flashcards/review-runner";

import { RATING_KEYS, type SessionCommand, commandFor, typingIn } from "./keymap";
import { initialSession, sessionReducer } from "./session";
import { ShortcutHelp } from "./shortcut-help";

/*
 * Keyboard-first flashcard review: the same course review as the standard
 * session (same queue, same FSRS ratings, recorded by the server), driven
 * from the keyboard. Space shows the answer, 1–4 rate it, F flags the card,
 * U or Ctrl+Z undoes the last rating, ? lists the shortcuts. Every key has an
 * on-screen button too, so the mode also works by pointer and touch.
 *
 * Focus follows the session (to the answer when it shows, to the next card
 * after a rating) and short announcements go to a live region, so screen
 * reader users hear what each key did. Flags last for this session and are
 * listed at the end, to edit those cards afterwards.
 */

const TONES = ["border-danger/40", "border-warning/40", "border-accent/40", "border-success/40"];

const elapsedSince = (start: number) => performance.now() - start;
const nextFrame = (run: () => void) => window.requestAnimationFrame(run);

export function KeyboardReviewRunner({
  cards,
  doneHref,
  standardHref,
}: {
  cards: readonly ReviewCard[];
  doneHref: string;
  /** The same review without keyboard mode. */
  standardHref: string;
}) {
  const [state, dispatch] = useReducer(sessionReducer, cards, initialSession);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const shownAt = useRef(0);
  const front = useRef<HTMLParagraphElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const doneHeading = useRef<HTMLHeadingElement>(null);
  const card = state.queue[0];
  const flagged = card ? state.flagged.includes(card.id) : false;
  const lastRating = state.history.at(-1);

  useEffect(() => {
    shownAt.current = performance.now();
  }, [card?.id, state.queue.length]);

  const flip = () => {
    if (!card || state.shown) return;
    dispatch({ type: "flip" });
    nextFrame(() => answer.current?.focus());
  };

  const rate = (rating: (typeof RATING_KEYS)[number]["rating"]) => {
    if (!card || !state.shown || pending) return;
    const durationMs = elapsedSince(shownAt.current);
    const label = RATING_KEYS.find((choice) => choice.rating === rating)?.label ?? rating;
    startTransition(async () => {
      const result = await rateFlashcard({ cardId: card.id, rating, durationMs });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      dispatch({
        type: "rated",
        rating,
        reviewId: result.value.reviewId,
        due: result.value.due,
        intervals: result.value.intervals,
      });
      setNotice(`Rated ${label}.`);
      nextFrame(() => (front.current ?? doneHeading.current)?.focus());
    });
  };

  const undo = () => {
    if (pending) return;
    if (!lastRating) {
      setNotice("There is no rating to undo.");
      return;
    }
    startTransition(async () => {
      const result = await undoFlashcardRating({ reviewId: lastRating.reviewId });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      dispatch({ type: "undone" });
      setNotice("Rating undone. Rate the card again.");
      nextFrame(() => answer.current?.focus());
    });
  };

  const flag = () => {
    if (!card) return;
    dispatch({ type: "toggle-flag" });
    setNotice(flagged ? "Flag removed." : "Card flagged for this session.");
  };

  const run = (command: SessionCommand) => {
    switch (command.type) {
      case "flip":
        return flip();
      case "rate":
        return rate(command.rating);
      case "flag":
        return flag();
      case "undo":
        return undo();
      case "help":
      case "close-help":
        return dispatch({ type: command.type === "help" ? "toggle-help" : "close-help" });
    }
  };

  const onKey = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.repeat) return;
    const command = commandFor(
      {
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        inField: typingIn(event.target),
      },
      { shown: state.shown, helpOpen: state.helpOpen },
    );
    if (!command) return;
    event.preventDefault();
    run(command);
  });
  useEffect(() => {
    const listener = (event: globalThis.KeyboardEvent) => onKey(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={undo}
        aria-keyshortcuts="U Control+Z"
        aria-disabled={!lastRating || pending || undefined}
      >
        Undo
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => dispatch({ type: "toggle-help" })}
        aria-keyshortcuts="?"
        aria-haspopup="dialog"
      >
        Shortcuts
      </Button>
      <Link href={standardHref} className="ml-auto text-[13px] text-fg-muted hover:underline">
        Standard mode
      </Link>
    </div>
  );

  const status = (
    <p role="status" aria-live="polite" className="sr-only">
      {notice}
    </p>
  );

  const help = (
    <ShortcutHelp open={state.helpOpen} onClose={() => dispatch({ type: "close-help" })} />
  );

  const errorLine = error ? (
    <p role="alert" className="text-sm text-danger">
      {error}
    </p>
  ) : null;

  if (!card) {
    const flaggedCards = state.flagged.map((id) => ({ id, front: state.flaggedFronts[id] ?? "" }));
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        {toolbar}
        <section
          aria-labelledby="keyboard-review-done"
          className="space-y-3 rounded-xl border border-border bg-surface p-6"
        >
          <h2
            id="keyboard-review-done"
            ref={doneHeading}
            tabIndex={-1}
            className="font-display text-[1.3rem] font-semibold text-fg focus:outline-none"
          >
            {state.reviewed > 0 ? "Done for now" : "Nothing to review"}
          </h2>
          <p className="text-sm text-fg-muted">
            {state.reviewed > 0
              ? `You reviewed ${state.reviewed} ${state.reviewed === 1 ? "card" : "cards"}. The rest come back when they are due.`
              : "No cards are due and no new cards remain for today."}
          </p>
          {flaggedCards.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-3">
              <h3 className="text-sm font-semibold text-fg">Flagged this session</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
                {flaggedCards.map((flaggedCard) => (
                  <li key={flaggedCard.id} className="line-clamp-2">
                    {flaggedCard.front}
                  </li>
                ))}
              </ul>
              <p className="text-[12.5px] text-fg-subtle">
                Open the deck to edit these cards. Flags are not kept after you leave this page.
              </p>
            </div>
          ) : null}
          {lastRating ? (
            <p className="text-[12.5px] text-fg-subtle pointer-coarse:hidden">
              Press U to bring back the last card.
            </p>
          ) : null}
          <Link href={doneHref} className="text-sm font-medium text-accent hover:underline">
            Back to decks
          </Link>
        </section>
        {errorLine}
        {status}
        {help}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {toolbar}
      <div className="space-y-2">
        <Progress
          value={state.reviewed}
          max={state.reviewed + state.queue.length}
          label="Cards reviewed this session"
          valueText={`${state.reviewed} reviewed, ${state.queue.length} to go`}
        />
        <p className="text-[13px] text-fg-muted">
          {state.reviewed} reviewed · {state.queue.length} to go
          {state.flagged.length > 0 ? ` · ${state.flagged.length} flagged` : ""}
        </p>
      </div>

      <section
        aria-labelledby="keyboard-card-front"
        className={cn(
          "space-y-5 rounded-xl border bg-surface p-6",
          flagged ? "border-warning" : "border-border",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="keyboard-card-front" className="sr-only">
            Card {state.reviewed + 1} of {state.reviewed + state.queue.length}
            {flagged ? ", flagged" : ""}
          </h2>
          <p
            ref={front}
            tabIndex={-1}
            className="text-[18px] leading-relaxed whitespace-pre-wrap text-fg focus:outline-none"
          >
            {card.front}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={flag}
            aria-pressed={flagged}
            aria-keyshortcuts="F"
            className="shrink-0"
          >
            {flagged ? "Flagged" : "Flag"}
          </Button>
        </div>
        {state.shown ? (
          <div className="space-y-4 border-t border-border pt-4">
            <p
              ref={answer}
              tabIndex={-1}
              className="text-[16px] leading-relaxed whitespace-pre-wrap text-fg focus:outline-none"
            >
              <span className="sr-only">Answer: </span>
              {card.back}
            </p>
            {card.source ? (
              <Link href={card.source.href} className="text-[12.5px] text-accent hover:underline">
                Open the Study Guide passage
              </Link>
            ) : null}
            <div
              role="group"
              aria-label="Rate your recall"
              className="grid grid-cols-2 gap-2 @xl:grid-cols-4"
            >
              {RATING_KEYS.map(({ key, rating, label }, position) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => rate(rating)}
                  aria-disabled={pending || undefined}
                  aria-keyshortcuts={key}
                  className={cn(
                    "flex flex-col items-center rounded-lg border px-3 py-2 transition-colors duration-150 hover:bg-subtle",
                    TONES[position],
                  )}
                >
                  <span className="text-[14.5px] font-semibold text-fg">
                    {label}{" "}
                    <span className="font-normal text-fg-subtle pointer-coarse:hidden">
                      · {key}
                    </span>
                  </span>
                  <span className="text-[12px] text-fg-muted">{card.intervals[rating]}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <Button variant="primary" onClick={flip} aria-keyshortcuts="Space Enter">
            Show answer
          </Button>
        )}
        {errorLine}
      </section>
      <p className="text-[12.5px] text-fg-subtle pointer-coarse:hidden">
        Space shows the answer · 1–4 rate · F flags · U undoes · ? lists every shortcut
      </p>
      {status}
      {help}
    </div>
  );
}
