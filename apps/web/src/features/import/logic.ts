import type { UserScope } from "@medos/database";
import { z } from "zod";

import { cardsChunk, decksChunk, reviewsChunk } from "./backup-schema";

/*
 * Bringing flashcards in: cards from an Anki or CSV file into one deck, and
 * the flashcards of a MedOS JSON backup. The browser reads and checks the
 * file and sends it in batches; each batch is checked again here, because
 * input from the browser is untrusted. Whose data it is comes only from the
 * scope.
 */

export type ActionResult<T> = { ok: true; value: T } | { ok: false; error: string };

export const MESSAGES = {
  deck: "This deck could not be found.",
  cards: "The cards could not be read. Choose the file again.",
  backup: "Part of the backup did not pass its check. Choose the file again.",
} as const;

/** Cards per request from the browser. */
export const MAX_IMPORT_BATCH = 500;

const importInput = z.strictObject({
  deckId: z.uuid(),
  cards: z
    .array(
      z.strictObject({
        front: z.string().max(6000),
        back: z.string().max(6000),
        guid: z.string().max(200).nullable().optional(),
      }),
    )
    .max(MAX_IMPORT_BATCH),
});

export async function importDeckCards(scope: UserScope, input: unknown) {
  const parsed = importInput.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: MESSAGES.cards };
  const result = await scope.flashcardTransfer.importCards(parsed.data.deckId, parsed.data.cards);
  return result
    ? { ok: true as const, value: result }
    : { ok: false as const, error: MESSAGES.deck };
}

export async function restoreBackupDecks(scope: UserScope, input: unknown) {
  const parsed = decksChunk.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: MESSAGES.backup };
  return { ok: true as const, value: await scope.flashcardTransfer.restoreDecks(parsed.data) };
}

export async function restoreBackupCards(scope: UserScope, input: unknown) {
  const parsed = cardsChunk.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: MESSAGES.backup };
  return {
    ok: true as const,
    value: await scope.flashcardTransfer.restoreCards(parsed.data.cards, parsed.data.mapping),
  };
}

export async function restoreBackupReviews(scope: UserScope, input: unknown) {
  const parsed = reviewsChunk.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: MESSAGES.backup };
  return { ok: true as const, value: await scope.flashcardTransfer.restoreReviews(parsed.data) };
}
