import { CURRENT_SEMESTER } from "@medos/shared";
import { type StudyAnalytics, studyAnalytics } from "@medos/study-engine";
import { and, eq, isNotNull, isNull, ne } from "drizzle-orm";

import type { Database } from "../client";
import {
  courses,
  flashcardDecks,
  flashcardReviews,
  flashcards,
  lectures,
  mcqAttempts,
  resources,
} from "../schema";

import { mcqQuestionStats } from "./signals";

/*
 * The clinical study analytics dashboard's data: the user's flashcard
 * reviews, scored MCQ answers with their topics, and when each introduced
 * card is next due, for the whole account or one course. The measures
 * themselves are computed in @medos/study-engine, so they can be tested
 * without a database.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type { StudyAnalytics };

export function createAnalyticsAccess(db: Database, userId: string) {
  return {
    /**
     * Analytics for one course (`courseId`), or every course with none. Null
     * when the course is not the user's.
     */
    async study(
      options: { courseId?: string; now?: Date; forecastDays?: number } = {},
    ): Promise<StudyAnalytics | null> {
      const now = options.now ?? new Date();
      const { courseId } = options;
      if (courseId !== undefined) {
        if (!UUID.test(courseId)) return null;
        const [owned] = await db
          .select({ id: courses.id })
          .from(courses)
          .where(and(eq(courses.id, courseId), eq(courses.userId, userId)));
        if (!owned) return null;
      }
      const inCourse = courseId ? eq(flashcardDecks.courseId, courseId) : undefined;

      const [reviews, answers, questions, dues] = await Promise.all([
        db
          .select({ at: flashcardReviews.reviewedAt, rating: flashcardReviews.rating })
          .from(flashcardReviews)
          .innerJoin(
            flashcards,
            and(eq(flashcards.id, flashcardReviews.cardId), eq(flashcards.userId, userId)),
          )
          .innerJoin(flashcardDecks, eq(flashcardDecks.id, flashcards.deckId))
          .where(and(eq(flashcardReviews.userId, userId), inCourse)),
        db
          .select({ at: mcqAttempts.answeredAt, correct: mcqAttempts.correct })
          .from(mcqAttempts)
          .innerJoin(resources, eq(resources.id, mcqAttempts.resourceId))
          .innerJoin(lectures, eq(lectures.id, resources.lectureId))
          .where(
            and(
              eq(mcqAttempts.userId, userId),
              isNotNull(mcqAttempts.correct),
              courseId ? eq(lectures.courseId, courseId) : undefined,
            ),
          ),
        mcqQuestionStats(db, userId, courseId ? { courseId } : {}),
        db
          .select({ due: flashcards.due })
          .from(flashcards)
          .innerJoin(flashcardDecks, eq(flashcardDecks.id, flashcards.deckId))
          .where(
            and(
              eq(flashcards.userId, userId),
              isNull(flashcards.deletedAt),
              ne(flashcards.state, "new"),
              inCourse,
            ),
          ),
      ]);

      return studyAnalytics(
        {
          cardReviews: reviews.map((row) => ({ at: row.at, success: row.rating !== "again" })),
          mcqAnswers: answers.map((row) => ({ at: row.at, success: row.correct === true })),
          topics: questions.flatMap((question) =>
            question.topic
              ? [{ topic: question.topic, answered: question.answered, correct: question.correct }]
              : [],
          ),
          cardDues: dues.map((row) => row.due),
        },
        now,
        { timeZone: CURRENT_SEMESTER.timeZone, forecastDays: options.forecastDays },
      );
    },
  };
}
