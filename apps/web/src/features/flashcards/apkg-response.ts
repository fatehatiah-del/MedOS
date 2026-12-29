import type { DeckSummary, Flashcard } from "@medos/database";
import { type ApkgCard, buildApkg } from "@medos/export";

import { fileSlug } from "@/lib/download-file";
import { contentDisposition } from "@/features/resources/file-response";

/*
 * One deck as an Anki package (.apkg) download, with the EN/DE note type
 * described in packages/export/src/apkg.ts. Only for a signed-in user and
 * only their own deck: the deck is read through their scope, so another
 * user's deck id is simply not found. Private and never cached.
 */

export interface DeckReader {
  flashcards: {
    decks: { get: (deckId: string) => Promise<DeckSummary | null> };
    cards: { list: (deckId: string) => Promise<Flashcard[]> };
  };
}

const PRIVATE = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: PRIVATE });

/** A deck path level: "::" separates Anki deck levels, so it cannot appear inside one. */
const deckPart = (name: string) => name.replace(/:{2,}/g, ":").replace(/\s+/g, " ").trim();

/** The Anki cards for a deck's live cards, oldest first, with their source and tags. */
export function apkgCards(summary: DeckSummary, cards: readonly Flashcard[]): ApkgCard[] {
  const { course, lecture } = summary;
  const path = ["MedOS", course.slug.replace(/\s+/g, "-")];
  if (lecture) path.push(`week-${lecture.weekNumber}`, `lecture-${lecture.number}`);
  const source = lecture
    ? `${course.name} · Week ${lecture.weekNumber} · Lecture ${lecture.number}: ${lecture.title}`
    : course.name;
  return cards
    .filter((card) => card.deletedAt === null)
    .map((card) => ({
      id: card.id,
      front: card.front,
      back: card.back,
      tags: [
        path.join("::"),
        ...(card.origin === "study-guide" ? ["MedOS::from-study-guide"] : []),
      ],
      source,
    }));
}

export function apkgDeckName(summary: DeckSummary): string {
  return ["MedOS", deckPart(summary.course.name), deckPart(summary.deck.name)].join("::");
}

export function apkgFilename(summary: DeckSummary, now: Date): string {
  const day = now.toISOString().slice(0, 10);
  return `medos-${fileSlug(summary.course.shortName)}-${fileSlug(summary.deck.name)}-${day}.apkg`;
}

export async function apkgResponse(
  scope: DeckReader | null,
  deckId: string,
  now: Date = new Date(),
): Promise<Response> {
  if (!scope) return json({ error: "Authentication required." }, 401);
  const summary = await scope.flashcards.decks.get(deckId);
  if (!summary) return json({ error: "Deck not found." }, 404);
  const cards = await scope.flashcards.cards.list(deckId);
  const body = buildApkg({ name: apkgDeckName(summary), cards: apkgCards(summary, cards) }, now);
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: {
      ...PRIVATE,
      "Content-Type": "application/octet-stream",
      "Content-Length": String(body.byteLength),
      "Content-Disposition": contentDisposition("attachment", apkgFilename(summary, now)),
      "X-Content-Type-Options": "nosniff",
    },
  });
}
