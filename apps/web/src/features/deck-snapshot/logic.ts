import { MAX_CARD_TEXT, type UserScope } from "@medos/database";
import { z } from "zod";

import { type ActionResult } from "@/features/flashcards/logic";

import { MAX_SIDE, cleanSide, deckFingerprint } from "./snapshot";

/*
 * Restoring a deck snapshot on the server. The browser has already checked
 * the file's checksum and shown the difference; here nothing it sends is
 * trusted except as card text the user could have typed anyway. The restore
 * is conflict-safe: it names the fingerprint of the deck it was previewed
 * against and is refused if the deck has changed since. It only rewrites the
 * text of cards still in this deck and adds missing cards as new ones; it
 * never deletes a card and never touches scheduling or review history.
 * Large restores come in batches; each returns the deck's new fingerprint
 * for the next.
 */

export const RESTORE_MESSAGES = {
  notFound: "This deck could not be found.",
  invalid: "The restore request is not valid. Preview the snapshot again.",
  stale:
    "The deck changed after you previewed this snapshot (on this or another device). Nothing was restored. Preview it again.",
  partial: "Some cards could not be restored. Preview the snapshot again to see what is left.",
} as const;

export const MAX_BATCH_CARDS = 200;

// The client limit is kept in step with the database's.
if (MAX_SIDE !== MAX_CARD_TEXT) throw new Error("Snapshot and card text limits differ");

const side = z.string().max(MAX_SIDE + 100);
const restoreInput = z.object({
  deckId: z.uuid(),
  expectedFingerprint: z.string().regex(/^sha256-[0-9a-f]{64}$/),
  restore: z.array(z.object({ id: z.uuid(), front: side, back: side })).max(MAX_BATCH_CARDS),
  recreate: z.array(z.object({ front: side, back: side })).max(MAX_BATCH_CARDS),
});

const valid = (text: string) => {
  const clean = cleanSide(text);
  return clean.length >= 1 && clean.length <= MAX_SIDE;
};

export interface DeckState {
  fingerprint: string;
  cards: { id: string; front: string; back: string }[];
}

/** The deck's cards and fingerprint now, or null if it is not the user's deck. */
export async function deckState(scope: UserScope, deckId: string): Promise<DeckState | null> {
  const deck = await scope.flashcards.decks.get(deckId);
  if (!deck) return null;
  const cards = (await scope.flashcards.cards.list(deckId)).map(({ id, front, back }) => ({
    id,
    front,
    back,
  }));
  return { fingerprint: await deckFingerprint(cards), cards };
}

export async function restoreSnapshotBatch(
  scope: UserScope,
  input: unknown,
  now = new Date(),
): Promise<ActionResult<{ updated: number; created: number; fingerprint: string }>> {
  const parsed = restoreInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: RESTORE_MESSAGES.invalid };
  const { deckId, expectedFingerprint, restore, recreate } = parsed.data;
  if (restore.length + recreate.length > MAX_BATCH_CARDS) {
    return { ok: false, error: RESTORE_MESSAGES.invalid };
  }
  const texts = [...restore, ...recreate];
  if (!texts.every((card) => valid(card.front) && valid(card.back))) {
    return { ok: false, error: RESTORE_MESSAGES.invalid };
  }
  const ids = new Set(restore.map((card) => card.id));
  if (ids.size !== restore.length) return { ok: false, error: RESTORE_MESSAGES.invalid };

  const before = await deckState(scope, deckId);
  if (!before) return { ok: false, error: RESTORE_MESSAGES.notFound };
  if (before.fingerprint !== expectedFingerprint) {
    return { ok: false, error: RESTORE_MESSAGES.stale };
  }
  const live = new Set(before.cards.map((card) => card.id));
  // Only cards of this deck can be rewritten; anything else is refused whole.
  if (restore.some((card) => !live.has(card.id))) {
    return { ok: false, error: RESTORE_MESSAGES.invalid };
  }

  let updated = 0;
  let created = 0;
  for (const card of restore) {
    if (await scope.flashcards.cards.update(card.id, card)) updated += 1;
  }
  for (const card of recreate) {
    const made = await scope.flashcards.cards.create(deckId, card, now);
    if (made.ok) created += 1;
  }
  const after = await deckState(scope, deckId);
  if (!after) return { ok: false, error: RESTORE_MESSAGES.notFound };
  if (updated !== restore.length || created !== recreate.length) {
    return { ok: false, error: RESTORE_MESSAGES.partial };
  }
  return { ok: true, value: { updated, created, fingerprint: after.fingerprint } };
}
