"use client";

import { type AnkiImport, parseAnkiText } from "@medos/export";
import { Button } from "@medos/ui";
import { useId, useState, useTransition } from "react";

import { importCardsIntoDeck } from "./actions";
import { chunked } from "./chunks";

/*
 * Import cards into this deck from an Anki "Notes in Plain Text" export or a
 * TSV/CSV file of front and back. The file is read in the browser and shown
 * before anything is saved; cards then go to the server in batches, where
 * they are checked again. Cards whose text is already in the deck are left
 * alone, so importing the same file twice adds nothing.
 */

const BATCH = 500;
const SHOWN_ISSUES = 8;

type Phase =
  | { step: "idle" }
  | { step: "read"; file: string; parsed: AnkiImport }
  | { step: "done"; created: number; updated: number; unchanged: number; skipped: number };

export function AnkiImportPanel({ deckId }: { deckId: string }) {
  const inputId = useId();
  const hintId = useId();
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const choose = async (file: File | undefined) => {
    setError(null);
    if (!file) return setPhase({ step: "idle" });
    if (file.size > 5 * 1024 * 1024) {
      setPhase({ step: "idle" });
      return setError("The file is larger than 5 MB. Split it and import each part.");
    }
    try {
      setPhase({ step: "read", file: file.name, parsed: parseAnkiText(await file.text()) });
    } catch {
      setPhase({ step: "idle" });
      setError("The file could not be read. Is it a text file?");
    }
  };

  const save = () => {
    if (phase.step !== "read" || pending) return;
    const cards = phase.parsed.cards.map(({ front, back, guid }) => ({ front, back, guid }));
    startTransition(async () => {
      const total = { created: 0, updated: 0, unchanged: 0, skipped: 0 };
      for (const batch of chunked(cards, BATCH)) {
        const result = await importCardsIntoDeck({ deckId, cards: batch });
        if (!result.ok) {
          setError(
            total.created + total.updated > 0
              ? `${result.error} ${total.created} cards were added before this stopped; importing the file again skips them.`
              : result.error,
          );
          return;
        }
        total.created += result.value.created;
        total.updated += result.value.updated;
        total.unchanged += result.value.unchanged;
        total.skipped += result.value.skipped;
      }
      setPhase({ step: "done", ...total });
    });
  };

  return (
    <div className="max-w-xl space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="text-sm font-medium text-fg">
          Anki or CSV file
        </label>
        <input
          id={inputId}
          type="file"
          accept=".txt,.tsv,.csv,text/plain,text/csv,text/tab-separated-values"
          aria-describedby={hintId}
          onChange={(event) => void choose(event.target.files?.[0])}
          className="block w-full text-sm text-fg-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-[13px] file:font-medium file:text-fg"
        />
        <p id={hintId} className="text-[12.5px] text-fg-subtle">
          In Anki: File → Export → Notes in Plain Text. Or a file with the front and back in the
          first two columns. Cards start as new; pictures and sounds are not imported.
        </p>
      </div>

      {phase.step === "read" ? (
        <div
          className="space-y-3 rounded-xl border border-border bg-surface p-4"
          aria-live="polite"
        >
          <p className="text-sm text-fg">
            {phase.parsed.cards.length === 0
              ? `No cards could be read from ${phase.file}.`
              : `${phase.parsed.cards.length} ${phase.parsed.cards.length === 1 ? "card" : "cards"} found in ${phase.file}.`}
          </p>
          {phase.parsed.cards.length > 0 ? (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
              <dt className="text-fg-subtle">First front</dt>
              <dd className="truncate text-fg">{phase.parsed.cards[0]!.front}</dd>
              <dt className="text-fg-subtle">First back</dt>
              <dd className="truncate text-fg">{phase.parsed.cards[0]!.back}</dd>
            </dl>
          ) : null}
          {phase.parsed.issues.length > 0 ? (
            <div className="space-y-1">
              <p className="text-[13px] text-fg-muted">
                {phase.parsed.issues.length}{" "}
                {phase.parsed.issues.length === 1 ? "line was" : "lines were"} not imported:
              </p>
              <ul className="list-disc space-y-0.5 pl-5 text-[12.5px] text-fg-muted">
                {phase.parsed.issues.slice(0, SHOWN_ISSUES).map((issue) => (
                  <li key={`${issue.line}-${issue.message}`}>
                    {issue.line > 0 ? `Line ${issue.line}: ` : ""}
                    {issue.message}
                  </li>
                ))}
                {phase.parsed.issues.length > SHOWN_ISSUES ? (
                  <li>…and {phase.parsed.issues.length - SHOWN_ISSUES} more.</li>
                ) : null}
              </ul>
            </div>
          ) : null}
          {phase.parsed.cards.length > 0 ? (
            <Button variant="primary" size="sm" onClick={save} aria-disabled={pending || undefined}>
              {pending ? "Importing…" : `Import ${phase.parsed.cards.length} into this deck`}
            </Button>
          ) : null}
        </div>
      ) : null}

      {phase.step === "done" ? (
        <p role="status" className="text-sm text-fg">
          Added {phase.created}
          {phase.updated > 0 ? `, updated ${phase.updated}` : ""}
          {phase.unchanged > 0 ? `, ${phase.unchanged} already in the deck` : ""}
          {phase.skipped > 0 ? `, ${phase.skipped} skipped` : ""}.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
