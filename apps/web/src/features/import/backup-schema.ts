import {
  EXPORT_FORMAT,
  EXPORT_SCHEMA_VERSION,
  type ExportCard,
  type ExportCardReview,
  type ExportDeck,
  type ExportSnapshot,
} from "@medos/export";
import { z } from "zod";

/*
 * Strict validation of a MedOS JSON backup (the export format, version 1,
 * from @medos/export). Every section is checked field by field: a field that
 * is missing, of the wrong type or unknown to this version makes the file
 * invalid, so nothing half-understood is ever restored. Cross-references are
 * checked too (every card's deck, every review's card, every answer's
 * session). Problems come back as a short list with the path to each, never
 * as an exception.
 *
 * This module carries zod, so the browser loads it only on demand.
 */

export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;
/** Issues listed before "and N more". */
const MAX_ISSUES = 25;

const instant = z.iso.datetime({ offset: true });
const date = z.iso.date();
const id = z.uuid();
const text = z.string();
const nullableText = text.nullable();
const count = z.number().int().nonnegative();
const rating = z.enum(["again", "hard", "good", "easy"]);
const cardState = z.enum(["new", "learning", "review", "relearning"]);
const mode = z.enum(["learn", "exam", "usmle"]);

const source = z.strictObject({
  courseId: id,
  course: text,
  courseSlug: text,
  week: count.nullable(),
  lectureId: id.nullable(),
  lecture: count.nullable(),
  lectureTitle: nullableText,
  resourceId: id.nullable(),
  resourceKind: nullableText,
  file: nullableText,
  fileContentHash: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullable(),
});

export const deckSchema = z.strictObject({
  id,
  name: text.min(1).max(300),
  source,
  createdAt: instant,
});

export const cardSchema = z.strictObject({
  id,
  deckId: id,
  deck: text,
  front: text.max(6000),
  back: text.max(6000),
  origin: z.enum(["manual", "study-guide"]),
  sourceSection: nullableText,
  sourceSectionId: z.string().max(200).nullable(),
  sourceQuote: z.string().max(6000).nullable(),
  fsrs: z.strictObject({
    state: cardState,
    due: instant,
    stability: z.number().finite().nonnegative(),
    difficulty: z.number().finite().nonnegative(),
    scheduledDays: count,
    learningSteps: count,
    reps: count,
    lapses: count,
    lastReview: instant.nullable(),
  }),
  deletedAt: instant.nullable(),
  createdAt: instant,
  updatedAt: instant,
  source,
});

export const reviewSchema = z.strictObject({
  id,
  cardId: id,
  rating,
  reviewedAt: instant,
  durationMs: count,
  stateBefore: cardState,
  dueBefore: instant,
  stateAfter: cardState,
  dueAfter: instant,
  stabilityAfter: z.number().finite().nonnegative(),
  difficultyAfter: z.number().finite().nonnegative(),
  scheduledDaysAfter: count,
});

const annotation = z.strictObject({
  id,
  on: z.enum(["study-guide", "lecture-page"]),
  kind: z.enum(["highlight", "note", "bookmark", "review-later"]),
  quote: nullableText,
  prefix: nullableText,
  suffix: nullableText,
  section: nullableText,
  sectionId: nullableText,
  page: count.nullable(),
  note: nullableText,
  createdAt: instant,
  updatedAt: instant,
  source,
});

const mcqQuestion = z.strictObject({
  number: count,
  stem: text,
  options: z.array(z.strictObject({ label: text, text })),
  correctOption: nullableText,
  topic: nullableText,
  sourceRef: nullableText,
});

const snapshotSchema = z.strictObject({
  format: z.literal(EXPORT_FORMAT),
  schemaVersion: z.literal(EXPORT_SCHEMA_VERSION),
  exportedAt: instant,
  generator: z.literal("MedOS"),
  user: z.strictObject({ email: text, displayName: text }),
  semesters: z.array(
    z.strictObject({ id, slug: text, name: text, label: text, startsOn: date, endsOn: date }),
  ),
  courses: z.array(
    z.strictObject({
      id,
      semesterId: id,
      slug: text,
      name: text,
      shortName: text,
      code: nullableText,
      weeks: z.array(
        z.strictObject({
          id,
          number: count,
          startsOn: date.nullable(),
          endsOn: date.nullable(),
          lectures: z.array(
            z.strictObject({
              id,
              number: count,
              title: text,
              heldOn: date.nullable(),
              completedAt: instant.nullable(),
            }),
          ),
        }),
      ),
    }),
  ),
  annotations: z.array(annotation),
  flashcards: z.strictObject({
    decks: z.array(deckSchema),
    cards: z.array(cardSchema),
    reviews: z.array(reviewSchema),
  }),
  mcq: z.strictObject({
    sessions: z.array(
      z.strictObject({
        id,
        mode,
        status: z.enum(["in-progress", "submitted", "discarded"]),
        questionCount: count,
        shuffled: z.boolean(),
        timeLimitSeconds: count.nullable(),
        startedAt: instant,
        submittedAt: instant.nullable(),
        elapsedSeconds: count.nullable(),
        source,
      }),
    ),
    attempts: z.array(
      z.strictObject({
        id,
        sessionId: id,
        mode,
        questionKey: text,
        questionFingerprint: text,
        question: mcqQuestion.nullable(),
        selectedOption: nullableText,
        correct: z.boolean().nullable(),
        flagged: z.boolean(),
        timeSpentMs: count,
        attemptNumber: count,
        answeredAt: instant,
        source,
      }),
    ),
  }),
  questionBank: z.strictObject({
    attempts: z.array(
      z.strictObject({
        id,
        itemKey: text,
        itemFingerprint: text,
        question: nullableText,
        modelAnswer: nullableText,
        typedAnswer: nullableText,
        rating: rating.nullable(),
        revealedAt: instant,
        ratedAt: instant.nullable(),
        timeSpentMs: count,
        attemptNumber: count,
        source,
      }),
    ),
  }),
  reviewLater: z.array(
    z.strictObject({
      id,
      questionKey: text,
      questionFingerprint: text,
      question: nullableText,
      note: nullableText,
      createdAt: instant,
      source,
    }),
  ),
  progress: z.strictObject({
    studyGuides: z.array(
      z.strictObject({
        resourceId: id,
        furthestSection: nullableText,
        furthestSectionId: text,
        furthestPosition: count,
        sectionCount: count,
        lastSectionId: text,
        updatedAt: instant,
        source,
      }),
    ),
    originalLectures: z.array(
      z.strictObject({ resourceId: id, page: count, updatedAt: instant, source }),
    ),
  }),
  studySessions: z.array(
    z.strictObject({
      id,
      activity: text,
      startedAt: instant,
      endedAt: instant.nullable(),
      activeSeconds: count,
      pausedReason: nullableText,
      source: source.nullable(),
    }),
  ),
  calendar: z.array(
    z.strictObject({
      id,
      type: text,
      origin: text,
      title: text,
      startsAt: instant,
      endsAt: instant,
      allDay: z.boolean(),
      timeZone: text,
      location: nullableText,
      studentGroup: nullableText,
      notes: nullableText,
      exam: nullableText,
      sourceKey: nullableText,
      source: source.nullable(),
    }),
  ),
  planner: z.strictObject({
    availability: z.strictObject({ weekdayMinutes: count, weekendMinutes: count }).nullable(),
    days: z.array(
      z.strictObject({
        date,
        suggestedAt: instant.nullable(),
        items: z.array(
          z.strictObject({
            id,
            position: count,
            origin: text,
            status: text,
            activity: text,
            title: text,
            minutes: count,
            edited: z.boolean(),
            reasons: z.array(text),
            postponedFrom: date.nullable(),
            source: source.nullable(),
          }),
        ),
      }),
    ),
  }),
  difficultConcepts: z.array(z.strictObject({ id, label: text, createdAt: instant, source })),
  notebooks: z.array(
    z.strictObject({
      id,
      text,
      document: z.unknown(),
      revision: count,
      createdAt: instant,
      updatedAt: instant,
      source,
    }),
  ),
});

export interface BackupIssue {
  /** Where in the file, as a dotted path ("flashcards.cards.3.fsrs.due"); "" for the file. */
  path: string;
  message: string;
}

export interface BackupSummary {
  exportedAt: string;
  courses: number;
  decks: number;
  cards: number;
  reviews: number;
  /** Sections the file holds that this version does not restore, with their item counts. */
  notRestored: { label: string; count: number }[];
}

export type BackupResult =
  | { ok: true; snapshot: ExportSnapshot; summary: BackupSummary }
  | { ok: false; issues: BackupIssue[] };

const pathOf = (path: readonly PropertyKey[]) => path.map(String).join(".");

function capped(issues: BackupIssue[]): BackupIssue[] {
  if (issues.length <= MAX_ISSUES) return issues;
  return [
    ...issues.slice(0, MAX_ISSUES),
    { path: "", message: `…and ${issues.length - MAX_ISSUES} more problems.` },
  ];
}

/** Ids that appear more than once, and references to ids that are not there. */
function crossReferences(snapshot: ExportSnapshot): BackupIssue[] {
  const issues: BackupIssue[] = [];
  const unique = (label: string, items: readonly { id: string }[]) => {
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.id)) {
        issues.push({ path: `${label}.${index}.id`, message: `The id ${item.id} appears twice.` });
      }
      seen.add(item.id);
    });
    return seen;
  };
  const decks = unique("flashcards.decks", snapshot.flashcards.decks);
  const cards = unique("flashcards.cards", snapshot.flashcards.cards);
  unique("flashcards.reviews", snapshot.flashcards.reviews);
  const sessions = unique("mcq.sessions", snapshot.mcq.sessions);
  unique("mcq.attempts", snapshot.mcq.attempts);
  snapshot.flashcards.cards.forEach((card, index) => {
    if (!decks.has(card.deckId)) {
      issues.push({
        path: `flashcards.cards.${index}.deckId`,
        message: "This card's deck is not in the file.",
      });
    }
  });
  snapshot.flashcards.reviews.forEach((review, index) => {
    if (!cards.has(review.cardId)) {
      issues.push({
        path: `flashcards.reviews.${index}.cardId`,
        message: "This review's card is not in the file.",
      });
    }
  });
  snapshot.mcq.attempts.forEach((attempt, index) => {
    if (!sessions.has(attempt.sessionId)) {
      issues.push({
        path: `mcq.attempts.${index}.sessionId`,
        message: "This answer's quiz session is not in the file.",
      });
    }
  });
  return issues;
}

/**
 * Checks the text of a backup file. Valid only if it is a complete MedOS
 * export of this schema version with consistent references.
 */
export function validateBackup(input: string): BackupResult {
  if (new TextEncoder().encode(input).length > MAX_BACKUP_BYTES) {
    return { ok: false, issues: [{ path: "", message: "The file is larger than 50 MB." }] };
  }
  let json: unknown;
  try {
    json = JSON.parse(input.replace(/^\uFEFF/, ""));
  } catch {
    return {
      ok: false,
      issues: [
        { path: "", message: "This is not a JSON file. Choose the medos-export….json file." },
      ],
    };
  }
  if (typeof json === "object" && json !== null && !Array.isArray(json)) {
    const header = json as Record<string, unknown>;
    if (header.format !== EXPORT_FORMAT) {
      return {
        ok: false,
        issues: [{ path: "format", message: "This JSON file is not a MedOS export." }],
      };
    }
    if (header.schemaVersion !== EXPORT_SCHEMA_VERSION) {
      return {
        ok: false,
        issues: [
          {
            path: "schemaVersion",
            message: `This export is version ${String(header.schemaVersion)}; this MedOS reads version ${EXPORT_SCHEMA_VERSION}.`,
          },
        ],
      };
    }
  }
  const parsed = snapshotSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      issues: capped(
        parsed.error.issues.map((issue) => ({ path: pathOf(issue.path), message: issue.message })),
      ),
    };
  }
  const snapshot = parsed.data as ExportSnapshot;
  const problems = crossReferences(snapshot);
  if (problems.length > 0) return { ok: false, issues: capped(problems) };

  const notRestored = [
    { label: "Highlights, notes and bookmarks", count: snapshot.annotations.length },
    { label: "Lecture notebooks", count: snapshot.notebooks.length },
    { label: "MCQ answers", count: snapshot.mcq.attempts.length },
    { label: "Question Bank attempts", count: snapshot.questionBank.attempts.length },
    { label: "Review Later questions", count: snapshot.reviewLater.length },
    { label: "Study sessions", count: snapshot.studySessions.length },
    { label: "Calendar events", count: snapshot.calendar.length },
    { label: "Plan days", count: snapshot.planner.days.length },
    { label: "Difficult concepts", count: snapshot.difficultConcepts.length },
  ].filter((section) => section.count > 0);
  return {
    ok: true,
    snapshot,
    summary: {
      exportedAt: snapshot.exportedAt,
      courses: snapshot.courses.length,
      decks: snapshot.flashcards.decks.length,
      cards: snapshot.flashcards.cards.length,
      reviews: snapshot.flashcards.reviews.length,
      notRestored,
    },
  };
}

/* Chunks sent to the server one at a time, each re-checked there. */

export const MAX_CHUNK_ITEMS = { decks: 2000, cards: 500, reviews: 2000 } as const;

export const decksChunk = z.array(deckSchema).max(MAX_CHUNK_ITEMS.decks);
export const cardsChunk = z.strictObject({
  cards: z.array(cardSchema).max(MAX_CHUNK_ITEMS.cards),
  mapping: z.record(id, id).refine((value) => Object.keys(value).length <= MAX_CHUNK_ITEMS.decks, {
    message: "Too many decks.",
  }),
});
export const reviewsChunk = z.array(reviewSchema).max(MAX_CHUNK_ITEMS.reviews);

export type { ExportCard, ExportCardReview, ExportDeck };
