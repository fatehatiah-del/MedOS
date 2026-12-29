"use client";

import { Download } from "lucide-react";
import { useId } from "react";

import { useT } from "@/i18n/locale";

/** The download address of a deck's Anki package. */
export const apkgHref = (deckId: string) => `/api/flashcards/decks/${deckId}/apkg`;

/**
 * Downloads the deck as an Anki package (.apkg) with English and German
 * fields. A plain link: it works without JavaScript and from the keyboard.
 */
export function AnkiExportLink({ deckId, deckName }: { deckId: string; deckName: string }) {
  const t = useT();
  const hintId = useId();
  return (
    <>
      <a
        href={apkgHref(deckId)}
        download
        aria-label={`${t("anki.export")}: ${t("anki.exportLabel", { deck: deckName })}`}
        aria-describedby={hintId}
        title={t("anki.hint")}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-4 text-sm font-medium text-fg hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&_svg]:size-4"
      >
        <Download aria-hidden="true" />
        {t("anki.export")}
      </a>
      <span id={hintId} className="sr-only">
        {t("anki.hint")}
      </span>
    </>
  );
}
