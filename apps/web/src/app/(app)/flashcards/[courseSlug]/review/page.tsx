import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { startOfDay } from "@/features/flashcards/logic";
import {
  courseBySlug,
  flashcardsHref,
  sourceHrefs,
  toReviewCard,
} from "@/features/flashcards/load";
import { ReviewRunner } from "@/features/flashcards/review-runner";
import { KeyboardReviewRunner } from "@/features/study-session/keyboard-review-runner";
import { getWorkspace } from "@/server/workspace";
import { StartTimerButton } from "@/features/timer/start-timer-button";

interface ReviewPageProps {
  params: Promise<{ courseSlug: string }>;
  searchParams: Promise<{ deck?: string | string[]; mode?: string | string[] }>;
}

export const metadata: Metadata = { title: "Review flashcards" };

/**
 * A review session for one course, or one deck of it (`?deck=`). Never more
 * than one course: a deck of another course is "not found". `?mode=keyboard`
 * runs the same session in keyboard-first mode (flag, undo, shortcut help).
 */
export default async function ReviewPage({ params, searchParams }: ReviewPageProps) {
  const [{ courseSlug }, query] = await Promise.all([params, searchParams]);
  const { scope, semester } = await getWorkspace();
  const course = await courseBySlug(scope, semester.id, courseSlug);
  if (!course) notFound();
  const deckId = Array.isArray(query.deck) ? query.deck[0] : query.deck;
  const keyboard = (Array.isArray(query.mode) ? query.mode[0] : query.mode) === "keyboard";

  let deckName: string | null = null;
  if (deckId) {
    const deck = await scope.flashcards.decks.get(deckId);
    if (!deck || deck.course.id !== course.id) notFound();
    deckName = deck.deck.name;
  }

  const now = new Date();
  const queue = await scope.flashcards.review.queue(deckId ? { deckId } : { courseId: course.id }, {
    now,
    dayStart: startOfDay(now),
  });
  if (!queue) notFound();
  const [hrefs, { desiredRetention }] = await Promise.all([
    sourceHrefs(scope, course.slug, queue.cards),
    scope.flashcardSettings.get(),
  ]);
  const cards = queue.cards.map((card) =>
    toReviewCard(card, now, hrefs.get(card.id), desiredRetention),
  );
  const reviewHref = (mode: "keyboard" | null) => {
    const params = new URLSearchParams();
    if (deckId) params.set("deck", deckId);
    if (mode) params.set("mode", mode);
    const search = params.toString();
    return `${flashcardsHref}/${course.slug}/review${search ? `?${search}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { label: "Flashcards", href: flashcardsHref },
            { label: course.shortName },
            { label: "Review" },
          ]}
        />
        <PageHeader
          eyebrow={course.name}
          title={deckName ? `Review: ${deckName}` : `Review ${course.shortName}`}
          actions={<StartTimerButton activities={["flashcards"]} courseId={course.id} />}
          description={`${queue.due} due · ${Math.min(queue.newAvailable, queue.cards.length - queue.due)} new today (${queue.newIntroducedToday} already introduced)`}
        />
      </div>
      {keyboard ? (
        <KeyboardReviewRunner
          cards={cards}
          doneHref={flashcardsHref}
          standardHref={reviewHref(null)}
        />
      ) : (
        <>
          <ReviewRunner cards={cards} doneHref={flashcardsHref} />
          <p className="mx-auto max-w-2xl text-[13px]">
            <Link href={reviewHref("keyboard")} className="text-accent hover:underline">
              Keyboard mode
            </Link>
            <span className="text-fg-subtle"> · flag cards, undo a rating, see every shortcut</span>
          </p>
        </>
      )}
    </div>
  );
}
