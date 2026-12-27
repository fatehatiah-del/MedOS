"use client";

import type { ReviewRating } from "@medos/fsrs";
import { Button, Progress, cn } from "@medos/ui";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";

import { pluralKey } from "@/i18n/catalog";
import { useT } from "@/i18n/locale";

import { rateFlashcard } from "./actions";

/*
 * A review session for one course (or one deck): the front of a card, then
 * the answer, then Again / Hard / Good / Easy. Each button shows when the
 * card would come back. A card due again within the session (Again on a
 * learning card, say) returns before the session ends.
 */

export interface ReviewCard {
  id: string;
  front: string;
  back: string;
  intervals: Record<ReviewRating, string>;
  source: { href: string } | null;
}

/** Cards due again within this many minutes come back in the same session. */
const REQUEUE_WITHIN_MS = 20 * 60_000;

const RATINGS: { rating: ReviewRating; tone: string }[] = [
  { rating: "again", tone: "border-danger/40" },
  { rating: "hard", tone: "border-warning/40" },
  { rating: "good", tone: "border-accent/40" },
  { rating: "easy", tone: "border-success/40" },
];

const elapsedSince = (start: number) => performance.now() - start;

export function ReviewRunner({
  cards: initial,
  doneHref,
}: {
  cards: readonly ReviewCard[];
  doneHref: string;
}) {
  const t = useT();
  const [queue, setQueue] = useState<ReviewCard[]>([...initial]);
  const [shown, setShown] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const shownAt = useRef(0);
  // Focus follows the session: to the answer when it is shown, to the next card
  // after a rating, so keyboard and screen reader users never land on the page body.
  const front = useRef<HTMLParagraphElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const doneHeading = useRef<HTMLHeadingElement>(null);
  const card = queue[0];

  useEffect(() => {
    shownAt.current = performance.now();
  }, [card?.id, queue.length]);

  const show = () => {
    setShown(true);
    window.requestAnimationFrame(() => answer.current?.focus());
  };

  const rate = (rating: ReviewRating) => {
    if (!card || !shown || pending) return;
    const durationMs = elapsedSince(shownAt.current);
    startTransition(async () => {
      const result = await rateFlashcard({ cardId: card.id, rating, durationMs });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      setReviewed((value) => value + 1);
      setShown(false);
      setQueue((previous) => {
        const rest = previous.slice(1);
        const comesBack = new Date(result.value.due).getTime() - Date.now() <= REQUEUE_WITHIN_MS;
        return comesBack ? [...rest, { ...card, intervals: result.value.intervals }] : rest;
      });
      window.requestAnimationFrame(() => (front.current ?? doneHeading.current)?.focus());
    });
  };

  const onKey = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.target as HTMLElement | null)?.closest?.("textarea, input, select, [role=dialog]"))
      return;
    if (!shown && (event.key === " " || event.key === "Enter")) {
      event.preventDefault();
      show();
      return;
    }
    const choice = RATINGS[Number(event.key) - 1];
    if (shown && choice) {
      event.preventDefault();
      rate(choice.rating);
    }
  });
  useEffect(() => {
    const listener = (event: globalThis.KeyboardEvent) => onKey(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  if (!card) {
    return (
      <section
        aria-labelledby="review-done"
        className="space-y-3 rounded-xl border border-border bg-surface p-6"
      >
        <h2
          id="review-done"
          ref={doneHeading}
          tabIndex={-1}
          className="font-display text-[1.3rem] font-semibold text-fg focus:outline-none"
        >
          {reviewed > 0 ? t("review.doneTitle") : t("review.emptyTitle")}
        </h2>
        <p className="text-sm text-fg-muted">
          {reviewed > 0
            ? t(pluralKey("review.doneBody", reviewed), { count: reviewed })
            : t("review.emptyBody")}
        </p>
        <Link href={doneHref} className="text-sm font-medium text-accent hover:underline">
          {t("review.back")}
        </Link>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="space-y-2">
        <Progress
          value={reviewed}
          max={reviewed + queue.length}
          label={t("review.progressLabel")}
          valueText={t("review.progressValue", { reviewed, remaining: queue.length })}
        />
        <p className="text-[13px] text-fg-muted">
          {t("review.progress", { reviewed, remaining: queue.length })}
        </p>
      </div>

      <section
        aria-labelledby="card-front"
        className="space-y-5 rounded-xl border border-border bg-surface p-6"
      >
        <h2 id="card-front" className="sr-only">
          {t("review.cardPosition", {
            position: reviewed + 1,
            total: reviewed + queue.length,
          })}
        </h2>
        <p
          ref={front}
          tabIndex={-1}
          className="text-[18px] leading-relaxed whitespace-pre-wrap text-fg focus:outline-none"
        >
          {card.front}
        </p>
        {shown ? (
          <div className="space-y-4 border-t border-border pt-4">
            <p
              ref={answer}
              tabIndex={-1}
              className="text-[16px] leading-relaxed whitespace-pre-wrap text-fg focus:outline-none"
            >
              <span className="sr-only">{t("review.answerPrefix")} </span>
              {card.back}
            </p>
            {card.source ? (
              <Link href={card.source.href} className="text-[12.5px] text-accent hover:underline">
                {t("review.openSource")}
              </Link>
            ) : null}
            <div
              role="group"
              aria-label={t("rating.group")}
              className="grid grid-cols-2 gap-2 @xl:grid-cols-4"
            >
              {RATINGS.map(({ rating, tone }, position) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => rate(rating)}
                  aria-disabled={pending || undefined}
                  aria-keyshortcuts={String(position + 1)}
                  className={cn(
                    "flex flex-col items-center rounded-lg border px-3 py-2 transition-colors duration-150 hover:bg-subtle",
                    tone,
                  )}
                >
                  <span className="text-[14.5px] font-semibold text-fg">
                    {t(`rating.${rating}`)}{" "}
                    <span className="font-normal text-fg-subtle">· {position + 1}</span>
                  </span>
                  <span className="text-[12px] text-fg-muted">{card.intervals[rating]}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <Button variant="primary" onClick={show}>
            {t("review.showAnswer")}
          </Button>
        )}
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </section>
      <p className="text-[12.5px] text-fg-subtle pointer-coarse:hidden">{t("review.keys")}</p>
    </div>
  );
}
