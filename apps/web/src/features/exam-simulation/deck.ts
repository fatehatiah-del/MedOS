import type { McqSetView } from "@medos/database";

import { type ClientQuestion, type Feedback, feedbackFor, toClientQuestion } from "../mcq/views";

/*
 * A course's study deck: every imported MCQ of the course in one document, so
 * a timed exam simulation can run across lectures and keep working without a
 * network connection.
 *
 * Questions are shaped exactly as the browser sees them in an exam
 * (`ClientQuestion`: no answer, no explanation). The answer key and the
 * source's explanations travel in a separate `answers` map, which the
 * simulation only reads once the exam is submitted. Marking offline needs the
 * key on the device; keeping it out of the question data keeps it out of
 * everything rendered while the exam runs.
 *
 * Nothing is generated: every question, option and explanation is the
 * imported source's, unchanged.
 */

export const DECK_VERSION = 1;

export interface DeckLecture {
  id: string;
  weekNumber: number;
  number: number;
  title: string;
  /** "Week 3 · Lecture 1 · Title", used as the lecture's domain in results. */
  label: string;
}

export interface DeckQuestion {
  /** Unique in the deck: `<resourceId>:<question key>`. */
  id: string;
  resourceId: string;
  lectureId: string;
  question: ClientQuestion;
}

/** What is revealed after submission: the feedback without the verdict. */
export type DeckReveal = Omit<Feedback, "correct">;

export interface StudyDeck {
  version: typeof DECK_VERSION;
  course: { slug: string; name: string; shortName: string };
  generatedAt: string;
  lectures: DeckLecture[];
  questions: DeckQuestion[];
  answers: Record<string, DeckReveal>;
  /** Quizzes whose file changed after their questions were read. */
  outdatedQuizzes: number;
}

export interface DeckSource {
  lecture: Omit<DeckLecture, "label">;
  quizzes: readonly McqSetView[];
}

export function deckQuestionId(resourceId: string, key: string): string {
  return `${resourceId}:${key}`;
}

export function lectureLabel(lecture: Omit<DeckLecture, "label">): string {
  return `Week ${lecture.weekNumber} · Lecture ${lecture.number} · ${lecture.title}`;
}

/** Builds a deck from the course's lectures and their quizzes, in course order. */
export function buildStudyDeck(
  course: StudyDeck["course"],
  sources: readonly DeckSource[],
  now: Date = new Date(),
): StudyDeck {
  const lectures: DeckLecture[] = [];
  const questions: DeckQuestion[] = [];
  const answers: Record<string, DeckReveal> = {};
  let outdatedQuizzes = 0;

  for (const { lecture, quizzes } of sources) {
    if (quizzes.length === 0) continue;
    lectures.push({ ...lecture, label: lectureLabel(lecture) });
    for (const quiz of quizzes) {
      if (!quiz.current) outdatedQuizzes += 1;
      for (const question of quiz.set.questions) {
        const id = deckQuestionId(quiz.resourceId, question.key);
        questions.push({
          id,
          resourceId: quiz.resourceId,
          lectureId: lecture.id,
          question: toClientQuestion(question),
        });
        const { correct: _verdict, ...reveal } = feedbackFor(question, null);
        answers[id] = reveal;
      }
    }
  }

  return {
    version: DECK_VERSION,
    course,
    generatedAt: now.toISOString(),
    lectures,
    questions,
    answers,
    outdatedQuizzes,
  };
}

/**
 * Checks that a value read back from the network or a cache is a deck of this
 * version. Structural only: a deck comes from MedOS's own server.
 */
export function isStudyDeck(value: unknown): value is StudyDeck {
  if (typeof value !== "object" || value === null) return false;
  const deck = value as Partial<StudyDeck>;
  return (
    deck.version === DECK_VERSION &&
    typeof deck.course === "object" &&
    deck.course !== null &&
    typeof deck.course.slug === "string" &&
    Array.isArray(deck.lectures) &&
    Array.isArray(deck.questions) &&
    typeof deck.answers === "object" &&
    deck.answers !== null &&
    deck.questions.every(
      (entry) =>
        typeof entry === "object" &&
        entry !== null &&
        typeof entry.id === "string" &&
        typeof entry.lectureId === "string" &&
        typeof entry.question === "object" &&
        entry.question !== null &&
        Array.isArray(entry.question.options),
    )
  );
}
