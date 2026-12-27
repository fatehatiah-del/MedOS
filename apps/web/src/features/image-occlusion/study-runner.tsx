"use client";

import type { ReviewRating } from "@medos/fsrs";
import { Button, Progress, cn } from "@medos/ui";
import { useEffect, useEffectEvent, useState } from "react";

import { pluralKey } from "@/i18n/catalog";
import { useLocale, useT } from "@/i18n/locale";

import { findDiagram, maskAnswer } from "./diagrams";
import { type OcclusionSet, dueMaskIds, intervalsFor, maskStates } from "./model";
import { OcclusionCanvas } from "./occlusion-canvas";
import { OcclusionImage, imageAspectRatio } from "./occlusion-image";

/*
 * Studies one set: each due mask is one card. Show the image with the target
 * covered, reveal it, then rate Again / Hard / Good / Easy. A card due again
 * within the session (Again on a new card, say) comes back before the end,
 * as in flashcard review.
 */

const REQUEUE_WITHIN_MS = 20 * 60_000;

const RATINGS: { rating: ReviewRating; tone: string }[] = [
  { rating: "again", tone: "border-danger/40" },
  { rating: "hard", tone: "border-warning/40" },
  { rating: "good", tone: "border-accent/40" },
  { rating: "easy", tone: "border-success/40" },
];

export function OcclusionStudy({
  set,
  onRate,
  onDone,
  now = () => new Date(),
}: {
  set: OcclusionSet;
  /** Saves the rating and returns the updated set, or null if it could not be saved. */
  onRate: (maskId: string, rating: ReviewRating) => OcclusionSet | null;
  onDone: () => void;
  now?: () => Date;
}) {
  const t = useT();
  const locale = useLocale();
  const [queue, setQueue] = useState<string[]>(() => dueMaskIds(set, now()));
  const [current, setCurrent] = useState(set);
  const [shown, setShown] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [error, setError] = useState(false);
  const targetId = queue[0];
  const target = current.masks.find((mask) => mask.id === targetId);
  const diagram =
    current.image.kind === "bundled" ? findDiagram(current.image.diagramId) : undefined;

  const rate = (rating: ReviewRating) => {
    if (!target || !shown) return;
    const updated = onRate(target.id, rating);
    if (!updated) {
      setError(true);
      return;
    }
    setError(false);
    setCurrent(updated);
    setReviewed((value) => value + 1);
    setShown(false);
    const due = updated.schedules[target.id]?.due;
    const comesBack = due !== undefined && Date.parse(due) - now().getTime() <= REQUEUE_WITHIN_MS;
    setQueue((previous) => (comesBack ? [...previous.slice(1), target.id] : previous.slice(1)));
  };

  const onKey = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.target as HTMLElement | null)?.closest?.("textarea, input, select, [role=dialog]"))
      return;
    if (!shown && (event.key === " " || event.key === "Enter")) {
      if ((event.target as HTMLElement | null)?.closest?.("button, a")) return;
      event.preventDefault();
      setShown(true);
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

  if (!target) {
    return (
      <section
        aria-labelledby="io-done"
        className="space-y-3 rounded-xl border border-border bg-surface p-6"
      >
        <h2 id="io-done" className="font-display text-[1.3rem] font-semibold text-fg">
          {reviewed > 0 ? t("review.doneTitle") : t("review.emptyTitle")}
        </h2>
        <p className="text-sm text-fg-muted">
          {reviewed > 0
            ? t(pluralKey("io.doneReviewed", reviewed), { count: reviewed })
            : t("io.done")}
        </p>
        <Button variant="secondary" onClick={onDone}>
          {t("io.backToSets")}
        </Button>
      </section>
    );
  }

  const answer = maskAnswer(diagram, target, locale);
  const schedule = current.schedules[target.id];
  const intervals = schedule ? intervalsFor(schedule, now()) : null;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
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
        aria-labelledby="io-question"
        className="space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-6"
      >
        <h2 id="io-question" className="text-[15px] font-semibold text-fg">
          {t("io.studyHeading")}
        </h2>
        <OcclusionCanvas
          image={
            <OcclusionImage
              image={current.image}
              locale={locale}
              alt={t("io.imageAlt", { title: current.title })}
            />
          }
          aspectRatio={imageAspectRatio(current.image)}
          studyMasks={maskStates(current.mode, current.masks, target.id, shown)}
          label={t("io.imageAlt", { title: current.title })}
        />
        {shown ? (
          <div className="space-y-4 border-t border-border pt-4" aria-live="polite">
            <p className="text-[17px] text-fg">
              <span className="text-[12.5px] font-semibold text-fg-subtle">{t("io.answer")}: </span>
              <span lang={locale} data-testid="io-answer">
                {answer.text}
              </span>
              {answer.verify ? (
                <span className="ml-2 text-[12px] font-semibold text-warning">
                  {t("io.verify")}
                </span>
              ) : null}
            </p>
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
                  {intervals ? (
                    <span className="text-[12px] text-fg-muted">{intervals[rating]}</span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <Button variant="primary" onClick={() => setShown(true)}>
            {t("review.showAnswer")}
          </Button>
        )}
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {t("io.saveFailed")}
          </p>
        ) : null}
      </section>
      <p className="text-[12.5px] text-fg-subtle">{t("review.keys")}</p>
    </div>
  );
}
