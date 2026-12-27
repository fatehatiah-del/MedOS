/*
 * The smart study queue: what to revise next for an exam, ranked from the
 * user's own activity. Like the weakness engine (§28) it is evidence first:
 * an item enters the queue only when a stated rule is met, and it carries the
 * exact facts that put it there. The order comes from a fixed, published
 * weighting of those facts (QUEUE_WEIGHTS), never from a hidden model, and
 * the number itself is used for ordering only.
 *
 * Items are lectures (flashcards are scheduled per lecture) and MCQ topics
 * (questions carry a topic). Every item belongs to one course, so acting on
 * it never mixes courses.
 */

export type QueueSignal =
  | "overdue-cards"
  | "fading-memory"
  | "flashcard-lapses"
  | "mcq-accuracy"
  | "repeated-errors"
  | "exam-soon";

export interface QueueCardStats {
  /** Learnt cards due at or before now. */
  overdue: number;
  /** Learnt cards whose chance of recall now is below the desired retention. */
  belowTarget: number;
  /** Learnt cards (reviewed at least once). */
  learnt: number;
  lapses: number;
  /** Days the longest-overdue card is past its due time (0 when none is overdue). */
  maxOverdueDays: number;
}

export interface QueueMcqStats {
  answered: number;
  correct: number;
  /** Questions answered wrong at least twice. */
  repeatedErrors: number;
}

export interface QueueItemInput {
  /** Stable: "lecture:<id>" or "topic:<course id>|<topic>". */
  key: string;
  kind: "lecture" | "topic";
  label: string;
  courseId: string;
  /** The lecture of a lecture item, or the single lecture of a topic that has one. */
  lectureId: string | null;
  cards: QueueCardStats | null;
  mcq: QueueMcqStats | null;
}

export interface QueueReason {
  signal: QueueSignal;
  text: string;
}

export interface QueueEntry {
  key: string;
  kind: "lecture" | "topic";
  label: string;
  courseId: string;
  lectureId: string | null;
  /** For ordering only (0–100, up to 150 with an exam today). Not shown as a score. */
  priority: number;
  /** The facts that put the item in the queue, strongest first. Never empty. */
  reasons: QueueReason[];
  /** What to do: review the course's due cards, practise MCQs, or both. */
  action: "review-cards" | "practise-mcq" | "both";
}

/** The rules that admit an item. */
export const QUEUE_RULES = {
  /** Topic or lecture accuracy below this, over at least `minimumAnswers`, is low. */
  accuracyBelow: 0.75,
  minimumAnswers: 3,
  /** Any overdue learnt card admits a lecture. */
  overdueCards: 1,
  /** A lecture where at least this share of learnt cards is below target is fading. */
  fadingShare: 0.25,
  /** ... with at least this many learnt cards. */
  fadingMinimum: 3,
  lapses: 3,
  repeatedErrors: 1,
  /** An exam this many days away or closer makes its course's items more urgent. */
  examWithinDays: 21,
} as const;

/** How much each signal adds to the order, out of 100 before the exam factor. */
export const QUEUE_WEIGHTS = {
  overdue: 30, // full weight at 20 overdue cards or 14 days overdue
  fading: 20, // share of learnt cards below target
  accuracy: 30, // distance below 100 %, full at 0 %
  repeated: 10, // full at 5 repeated errors
  lapses: 10, // full at 10 lapses
  /** An exam today multiplies by 1 + exam; at `examWithinDays` by 1. */
  exam: 0.5,
} as const;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const share = (part: number, whole: number) => (whole > 0 ? part / whole : 0);
const capped = (value: number, full: number) => Math.min(1, Math.max(0, value / full));
const round1 = (value: number) => Math.round(value * 10) / 10;

export interface QueueOptions {
  /** Days until the next exam of each course (0 = today). Courses without one are absent. */
  examDays?: ReadonlyMap<string, number>;
  /** Only this course's items. */
  courseId?: string;
  /** At most this many entries (default: all). */
  limit?: number;
}

/** The queue: admitted items, most urgent first. Ties keep a stable, readable order. */
export function smartQueue(
  items: readonly QueueItemInput[],
  options: QueueOptions = {},
): QueueEntry[] {
  const rules = QUEUE_RULES;
  const w = QUEUE_WEIGHTS;
  const out: QueueEntry[] = [];

  for (const item of items) {
    if (options.courseId && item.courseId !== options.courseId) continue;
    const reasons: (QueueReason & { weight: number })[] = [];
    let cardWork = false;
    let mcqWork = false;

    const cards = item.cards;
    if (cards) {
      if (cards.overdue >= rules.overdueCards) {
        const weight =
          w.overdue * Math.max(capped(cards.overdue, 20), capped(cards.maxOverdueDays, 14));
        const late =
          cards.maxOverdueDays >= 1
            ? `, up to ${plural(Math.floor(cards.maxOverdueDays), "day")} late`
            : "";
        reasons.push({
          signal: "overdue-cards",
          text: `${plural(cards.overdue, "flashcard")} overdue${late}`,
          weight,
        });
        cardWork = true;
      }
      const fading = share(cards.belowTarget, cards.learnt);
      if (cards.learnt >= rules.fadingMinimum && fading >= rules.fadingShare) {
        reasons.push({
          signal: "fading-memory",
          text: `${cards.belowTarget} of ${plural(cards.learnt, "learnt card")} below your target recall`,
          weight: w.fading * fading,
        });
        cardWork = true;
      }
      if (cards.lapses >= rules.lapses) {
        reasons.push({
          signal: "flashcard-lapses",
          text: `Flashcard lapses: ${cards.lapses}`,
          weight: w.lapses * capped(cards.lapses, 10),
        });
        cardWork = true;
      }
    }

    const mcq = item.mcq;
    if (mcq) {
      const accuracy = share(mcq.correct, mcq.answered);
      if (mcq.answered >= rules.minimumAnswers && accuracy < rules.accuracyBelow) {
        reasons.push({
          signal: "mcq-accuracy",
          text: `MCQ accuracy: ${Math.round(accuracy * 100)}% (${plural(mcq.answered, "answer")})`,
          weight: w.accuracy * (1 - accuracy),
        });
        mcqWork = true;
      }
      if (mcq.repeatedErrors >= rules.repeatedErrors) {
        reasons.push({
          signal: "repeated-errors",
          text: `${plural(mcq.repeatedErrors, "question")} answered wrong more than once`,
          weight: w.repeated * capped(mcq.repeatedErrors, 5),
        });
        mcqWork = true;
      }
    }

    if (reasons.length === 0) continue;

    let priority = reasons.reduce((sum, reason) => sum + reason.weight, 0);
    const examIn = options.examDays?.get(item.courseId);
    if (examIn !== undefined && examIn >= 0 && examIn <= rules.examWithinDays) {
      priority *= 1 + w.exam * (1 - examIn / rules.examWithinDays);
      reasons.push({
        signal: "exam-soon",
        text: examIn === 0 ? "Exam today" : `Exam in ${plural(examIn, "day")}`,
        weight: -1, // context: listed last
      });
    }

    out.push({
      key: item.key,
      kind: item.kind,
      label: item.label,
      courseId: item.courseId,
      lectureId: item.lectureId,
      priority: round1(priority),
      reasons: reasons
        .sort((a, b) => b.weight - a.weight)
        .map(({ signal, text }) => ({ signal, text })),
      action: cardWork && mcqWork ? "both" : cardWork ? "review-cards" : "practise-mcq",
    });
  }

  out.sort(
    (a, b) =>
      b.priority - a.priority ||
      b.reasons.length - a.reasons.length ||
      a.label.localeCompare(b.label) ||
      a.key.localeCompare(b.key),
  );
  return options.limit === undefined ? out : out.slice(0, Math.max(0, options.limit));
}
