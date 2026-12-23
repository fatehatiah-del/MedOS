import type { ReviewRating } from "@medos/fsrs";

import type { ReviewCard } from "@/features/flashcards/review-runner";

/*
 * The state of a keyboard-first review session, as a reducer: the queue,
 * whether the answer shows, the cards flagged this session, and the ratings
 * that can still be undone. The server records each rating; this only keeps
 * the screen in step with what the server said.
 */

/** Cards due again within this many minutes come back in the same session. */
export const REQUEUE_WITHIN_MS = 20 * 60_000;
/** Ratings kept for undo, newest last. */
export const UNDO_DEPTH = 20;

export interface RatedEntry {
  /** The card as it was shown, with its intervals before the rating. */
  card: ReviewCard;
  reviewId: string;
  rating: ReviewRating;
  /** Whether the card was put back at the end of the queue. */
  requeued: boolean;
}

export interface SessionState {
  queue: ReviewCard[];
  shown: boolean;
  reviewed: number;
  /** Card ids flagged in this session, in the order flagged. */
  flagged: string[];
  /** Fronts of flagged cards, to list at the end even once they leave the queue. */
  flaggedFronts: Record<string, string>;
  history: RatedEntry[];
  helpOpen: boolean;
}

export type SessionEvent =
  | { type: "flip" }
  | {
      type: "rated";
      rating: ReviewRating;
      reviewId: string;
      /** When the card is next due, from the server. */
      due: string;
      intervals: ReviewCard["intervals"];
      /** Now, injectable for tests. */
      now?: number;
    }
  | { type: "undone" }
  | { type: "toggle-flag" }
  | { type: "toggle-help" }
  | { type: "close-help" };

export function initialSession(cards: readonly ReviewCard[]): SessionState {
  return {
    queue: [...cards],
    shown: false,
    reviewed: 0,
    flagged: [],
    flaggedFronts: {},
    history: [],
    helpOpen: false,
  };
}

/** The index of the last card in `queue` with `id`, or -1. */
function lastIndexOf(queue: readonly ReviewCard[], id: string): number {
  for (let index = queue.length - 1; index >= 0; index -= 1) {
    if (queue[index]!.id === id) return index;
  }
  return -1;
}

export function sessionReducer(state: SessionState, event: SessionEvent): SessionState {
  const card = state.queue[0];
  switch (event.type) {
    case "flip":
      return card && !state.shown ? { ...state, shown: true } : state;

    case "rated": {
      if (!card) return state;
      const now = event.now ?? Date.now();
      const requeued = new Date(event.due).getTime() - now <= REQUEUE_WITHIN_MS;
      const rest = state.queue.slice(1);
      return {
        ...state,
        queue: requeued ? [...rest, { ...card, intervals: event.intervals }] : rest,
        shown: false,
        reviewed: state.reviewed + 1,
        history: [
          ...state.history,
          { card, reviewId: event.reviewId, rating: event.rating, requeued },
        ].slice(-UNDO_DEPTH),
      };
    }

    case "undone": {
      const entry = state.history.at(-1);
      if (!entry) return state;
      let queue = [...state.queue];
      if (entry.requeued) {
        const index = lastIndexOf(queue, entry.card.id);
        if (index >= 0) queue.splice(index, 1);
      }
      queue = [entry.card, ...queue];
      return {
        ...state,
        queue,
        // The answer shows again, ready for a new rating.
        shown: true,
        reviewed: Math.max(0, state.reviewed - 1),
        history: state.history.slice(0, -1),
      };
    }

    case "toggle-flag": {
      if (!card) return state;
      if (state.flagged.includes(card.id)) {
        const { [card.id]: _removed, ...fronts } = state.flaggedFronts;
        return {
          ...state,
          flagged: state.flagged.filter((id) => id !== card.id),
          flaggedFronts: fronts,
        };
      }
      return {
        ...state,
        flagged: [...state.flagged, card.id],
        flaggedFronts: { ...state.flaggedFronts, [card.id]: card.front },
      };
    }

    case "toggle-help":
      return { ...state, helpOpen: !state.helpOpen };

    case "close-help":
      return state.helpOpen ? { ...state, helpOpen: false } : state;
  }
}
