import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { SnapshotPanel } from "@/features/deck-snapshot/snapshot-panel";
import { courseBySlug, deckHref, flashcardsHref } from "@/features/flashcards/load";
import { getWorkspace } from "@/server/workspace";

interface SnapshotsPageProps {
  params: Promise<{ courseSlug: string; deckId: string }>;
}

/** The user's deck in that course, or "not found" for anything else. */
async function loadDeck(courseSlug: string, deckId: string) {
  const { scope, semester } = await getWorkspace();
  const course = await courseBySlug(scope, semester.id, courseSlug);
  if (!course) notFound();
  const deck = await scope.flashcards.decks.get(deckId);
  if (!deck || deck.course.id !== course.id) notFound();
  return { course, deck };
}

export async function generateMetadata({ params }: SnapshotsPageProps): Promise<Metadata> {
  const { courseSlug, deckId } = await params;
  const { deck } = await loadDeck(courseSlug, deckId);
  return { title: `Snapshots · ${deck.deck.name}` };
}

export default async function DeckSnapshotsPage({ params }: SnapshotsPageProps) {
  const { courseSlug, deckId } = await params;
  const { course, deck } = await loadDeck(courseSlug, deckId);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { label: "Flashcards", href: flashcardsHref },
            { label: course.shortName },
            { label: deck.deck.name, href: deckHref(course.slug, deck.deck.id) },
            { label: "Snapshots" },
          ]}
        />
        <PageHeader
          eyebrow={course.name}
          title="Deck snapshots"
          description="Versioned copies of this deck's cards, with checksums. Compare a version with the deck and restore only what you choose; nothing is ever deleted, and review history is kept."
        />
      </div>
      <SnapshotPanel deck={{ id: deck.deck.id, name: deck.deck.name, course: course.slug }} />
    </div>
  );
}
