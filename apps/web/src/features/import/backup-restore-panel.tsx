"use client";

import type { ExportSnapshot } from "@medos/export";
import { Button } from "@medos/ui";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import {
  restoreCardsFromBackup,
  restoreDecksFromBackup,
  restoreReviewsFromBackup,
} from "./actions";
import type { BackupIssue, BackupSummary } from "./backup-schema";
import { chunked } from "./chunks";

/*
 * Restore flashcards from a MedOS JSON backup (Export → "JSON"). The whole
 * file is checked in the browser against the export format first, and the
 * check's result is shown before anything is saved. Restoring then sends the
 * decks, the cards with their FSRS state and the review history in batches,
 * each checked again on the server. It is safe to repeat: nothing is copied
 * twice, and a card reviewed since the backup keeps its newer progress.
 */

const LIMITS = { decks: 2000, cards: 500, reviews: 2000 } as const;
const MAX_BYTES = 50 * 1024 * 1024;

interface Totals {
  decksCreated: number;
  decksMatched: number;
  decksSkipped: { name: string; reason: string }[];
  cardsCreated: number;
  cardsUpdated: number;
  cardsUnchanged: number;
  cardsSkipped: number;
  unlinked: number;
  reviewsCreated: number;
}

type Phase =
  | { step: "idle" }
  | { step: "checking"; file: string }
  | { step: "invalid"; file: string; issues: BackupIssue[] }
  | { step: "valid"; file: string; snapshot: ExportSnapshot; summary: BackupSummary }
  | { step: "done"; totals: Totals };

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

export function BackupRestorePanel() {
  const router = useRouter();
  const inputId = useId();
  const hintId = useId();
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const [pending, startTransition] = useTransition();

  const choose = async (file: File | undefined) => {
    setError(null);
    if (!file) return setPhase({ step: "idle" });
    if (file.size > MAX_BYTES) {
      return setPhase({
        step: "invalid",
        file: file.name,
        issues: [{ path: "", message: "The file is larger than 50 MB." }],
      });
    }
    setPhase({ step: "checking", file: file.name });
    try {
      // The checker carries zod; load it only when a file is chosen.
      const [{ validateBackup }, text] = await Promise.all([
        import("./backup-schema"),
        file.text(),
      ]);
      const result = validateBackup(text);
      setPhase(
        result.ok
          ? { step: "valid", file: file.name, snapshot: result.snapshot, summary: result.summary }
          : { step: "invalid", file: file.name, issues: result.issues },
      );
    } catch {
      setPhase({ step: "idle" });
      setError("The file could not be read.");
    }
  };

  const restore = () => {
    if (phase.step !== "valid" || pending) return;
    const { decks, cards, reviews } = phase.snapshot.flashcards;
    startTransition(async () => {
      const totals: Totals = {
        decksCreated: 0,
        decksMatched: 0,
        decksSkipped: [],
        cardsCreated: 0,
        cardsUpdated: 0,
        cardsUnchanged: 0,
        cardsSkipped: 0,
        unlinked: 0,
        reviewsCreated: 0,
      };
      const stop = (message: string) => {
        setProgress("");
        setError(
          `${message} Restoring again is safe: what was already restored is not copied twice.`,
        );
      };

      const mapping: Record<string, string> = {};
      for (const batch of chunked(decks, LIMITS.decks)) {
        setProgress("Restoring decks…");
        const result = await restoreDecksFromBackup(batch);
        if (!result.ok) return stop(result.error);
        Object.assign(mapping, result.value.mapping);
        totals.decksCreated += result.value.created;
        totals.decksMatched += result.value.matched;
        totals.decksSkipped.push(...result.value.skipped);
      }
      const cardBatches = chunked(cards, LIMITS.cards);
      for (const [index, batch] of cardBatches.entries()) {
        setProgress(`Restoring cards (${index + 1} of ${cardBatches.length})…`);
        const relevant = Object.fromEntries(
          [...new Set(batch.map((card) => card.deckId))]
            .filter((id) => mapping[id])
            .map((id) => [id, mapping[id]!]),
        );
        const result = await restoreCardsFromBackup({ cards: batch, mapping: relevant });
        if (!result.ok) return stop(result.error);
        totals.cardsCreated += result.value.created;
        totals.cardsUpdated += result.value.updated;
        totals.cardsUnchanged += result.value.unchanged;
        totals.cardsSkipped += result.value.skipped;
        totals.unlinked += result.value.unlinked;
      }
      const reviewBatches = chunked(reviews, LIMITS.reviews);
      for (const [index, batch] of reviewBatches.entries()) {
        setProgress(`Restoring review history (${index + 1} of ${reviewBatches.length})…`);
        const result = await restoreReviewsFromBackup(batch);
        if (!result.ok) return stop(result.error);
        totals.reviewsCreated += result.value.created;
      }
      setProgress("");
      setPhase({ step: "done", totals });
      router.refresh();
    });
  };

  return (
    <div className="max-w-xl space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="text-sm font-medium text-fg">
          Restore flashcards from a JSON backup
        </label>
        <input
          id={inputId}
          type="file"
          accept=".json,application/json"
          aria-describedby={hintId}
          onChange={(event) => void choose(event.target.files?.[0])}
          className="block w-full text-sm text-fg-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-[13px] file:font-medium file:text-fg"
        />
        <p id={hintId} className="text-[12.5px] text-fg-subtle">
          The file is checked in full before anything changes. Decks go back to your courses by
          course and lecture; a card you reviewed since the backup keeps its newer progress.
        </p>
      </div>

      <div aria-live="polite" className="space-y-3">
        {phase.step === "checking" ? (
          <p className="text-sm text-fg-muted">Checking {phase.file}…</p>
        ) : null}

        {phase.step === "invalid" ? (
          <div className="space-y-1.5 rounded-xl border border-danger/40 bg-surface p-4">
            <p className="text-sm text-fg">{phase.file} cannot be restored. Nothing was changed.</p>
            <ul className="list-disc space-y-0.5 pl-5 text-[12.5px] text-fg-muted">
              {phase.issues.map((issue, index) => (
                <li key={`${issue.path}-${index}`}>
                  {issue.path ? <code className="text-fg">{issue.path}</code> : null}
                  {issue.path ? ": " : ""}
                  {issue.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {phase.step === "valid" ? (
          <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
            <p className="text-sm text-fg">
              {phase.file} passed the check. Exported{" "}
              {new Date(phase.summary.exportedAt).toLocaleString("en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
              .
            </p>
            <p className="text-[13px] text-fg-muted">
              Will restore {plural(phase.summary.decks, "deck")},{" "}
              {plural(phase.summary.cards, "card")} and {plural(phase.summary.reviews, "review")}.
            </p>
            {phase.summary.notRestored.length > 0 ? (
              <p className="text-[12.5px] text-fg-subtle">
                Also in the file, not restored by this version:{" "}
                {phase.summary.notRestored
                  .map((section) => `${section.label.toLowerCase()} (${section.count})`)
                  .join(", ")}
                . Keep the file: it holds them all.
              </p>
            ) : null}
            <Button
              variant="primary"
              size="sm"
              onClick={restore}
              aria-disabled={pending || phase.summary.decks === 0 || undefined}
            >
              {pending ? "Restoring…" : "Restore flashcards"}
            </Button>
            {progress ? <p className="text-[13px] text-fg-muted">{progress}</p> : null}
          </div>
        ) : null}

        {phase.step === "done" ? (
          <div role="status" className="space-y-1 text-sm text-fg">
            <p>
              Restored {plural(phase.totals.cardsCreated, "card")}
              {phase.totals.cardsUpdated > 0 ? `, updated ${phase.totals.cardsUpdated}` : ""}
              {phase.totals.cardsUnchanged > 0
                ? `, ${phase.totals.cardsUnchanged} already up to date`
                : ""}
              , and {plural(phase.totals.reviewsCreated, "review")} of history.
            </p>
            {phase.totals.unlinked > 0 ? (
              <p className="text-[13px] text-fg-muted">
                {plural(phase.totals.unlinked, "card")} from a Study Guide that is not in MedOS yet
                came back as manual cards.
              </p>
            ) : null}
            {phase.totals.cardsSkipped > 0 ? (
              <p className="text-[13px] text-fg-muted">
                {plural(phase.totals.cardsSkipped, "card")} could not be restored: their deck was
                skipped, or the same card belongs to another account on this server.
              </p>
            ) : null}
            {phase.totals.decksSkipped.length > 0 ? (
              <ul className="list-disc space-y-0.5 pl-5 text-[13px] text-fg-muted">
                {phase.totals.decksSkipped.map((deck) => (
                  <li key={`${deck.name}-${deck.reason}`}>
                    {deck.name}: {deck.reason}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
