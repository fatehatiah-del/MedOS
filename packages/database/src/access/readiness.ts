import { CURRENT_SEMESTER } from "@medos/shared";
import type { ActivityKind, AnsweredQuestion } from "@medos/study-engine";
import { and, asc, eq, gte, isNotNull, lt, sql } from "drizzle-orm";

import type { Database } from "../client";
import {
  courses,
  flashcardDecks,
  flashcardReviews,
  flashcards,
  lectureProgress,
  lectures,
  mcqAttempts,
  questionBankAttempts,
  resources,
  semesters,
} from "../schema";

import { flashcardScope, latestRecall, mcqQuestionStats } from "./signals";

/*
 * What the readiness dashboard reads: per course of the current semester the
 * counts behind each readiness component, every graded study event in the
 * heatmap window, and the answered MCQ questions with their topics. Only the
 * user's own rows are read, and nothing is written. The measures themselves
 * are computed by the readiness rules in @medos/study-engine.
 */

const DAY_MS = 86_400_000;

export interface ReadinessCourse {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  colorToken: string | null;
  lectures: number;
  completedLectures: number;
  mcqAnswered: number;
  mcqCorrect: number;
  reviews30: number;
  remembered30: number;
  recallRated: number;
  recallGoodOrEasy: number;
  reviewedCards: number;
  overdueCards: number;
}

export interface ReadinessEvent {
  at: Date;
  kind: ActivityKind;
  courseId: string;
}

export interface ReadinessData {
  courses: ReadinessCourse[];
  /** Graded events since `since`, oldest first. */
  events: ReadinessEvent[];
  since: Date;
  /** Answered MCQ questions of the semester's courses, with their topics. */
  questions: (AnsweredQuestion & { resourceId: string })[];
}

export function createReadinessAccess(db: Database, userId: string) {
  return {
    /**
     * Everything the dashboard shows, for the current semester's courses.
     * Events reach back `days` days (at most 400) from `now`.
     */
    async overview(now = new Date(), days = 190): Promise<ReadinessData> {
      const since = new Date(now.getTime() - Math.max(1, Math.min(days, 400)) * DAY_MS);
      const since30 = new Date(now.getTime() - 30 * DAY_MS);
      const cardWhere = flashcardScope(userId);

      const [
        courseList,
        completion,
        questions,
        recall,
        reviews,
        cards,
        reviewEvents,
        mcqEvents,
        recallEvents,
      ] = await Promise.all([
        db
          .select({
            id: courses.id,
            slug: courses.slug,
            name: courses.name,
            shortName: courses.shortName,
            colorToken: courses.colorToken,
          })
          .from(courses)
          .innerJoin(semesters, eq(semesters.id, courses.semesterId))
          .where(and(eq(courses.userId, userId), eq(semesters.slug, CURRENT_SEMESTER.id)))
          .orderBy(asc(courses.position)),
        db
          .select({
            courseId: lectures.courseId,
            lectures: sql<number>`count(*)::int`,
            completed: sql<number>`count(${lectureProgress.completedAt})::int`,
          })
          .from(lectures)
          .leftJoin(lectureProgress, eq(lectureProgress.lectureId, lectures.id))
          .where(eq(lectures.userId, userId))
          .groupBy(lectures.courseId),
        mcqQuestionStats(db, userId),
        latestRecall(db, userId),
        db
          .select({
            courseId: flashcardDecks.courseId,
            total: sql<number>`count(*)::int`,
            remembered: sql<number>`(count(*) filter (where ${flashcardReviews.rating} <> 'again'))::int`,
          })
          .from(flashcardReviews)
          .innerJoin(flashcards, eq(flashcards.id, flashcardReviews.cardId))
          .innerJoin(flashcardDecks, eq(flashcardDecks.id, flashcards.deckId))
          .leftJoin(resources, eq(resources.id, flashcards.sourceResourceId))
          .where(
            and(
              cardWhere,
              gte(flashcardReviews.reviewedAt, since30),
              lt(flashcardReviews.reviewedAt, now),
            ),
          )
          .groupBy(flashcardDecks.courseId),
        db
          .select({
            courseId: flashcardDecks.courseId,
            reviewed: sql<number>`(count(*) filter (where ${flashcards.reps} > 0))::int`,
            overdue: sql<number>`(count(*) filter (where ${flashcards.reps} > 0 and ${flashcards.due} <= ${now}))::int`,
          })
          .from(flashcards)
          .innerJoin(flashcardDecks, eq(flashcardDecks.id, flashcards.deckId))
          .leftJoin(resources, eq(resources.id, flashcards.sourceResourceId))
          .where(cardWhere)
          .groupBy(flashcardDecks.courseId),
        db
          .select({ at: flashcardReviews.reviewedAt, courseId: flashcardDecks.courseId })
          .from(flashcardReviews)
          .innerJoin(flashcards, eq(flashcards.id, flashcardReviews.cardId))
          .innerJoin(flashcardDecks, eq(flashcardDecks.id, flashcards.deckId))
          .leftJoin(resources, eq(resources.id, flashcards.sourceResourceId))
          .where(and(cardWhere, gte(flashcardReviews.reviewedAt, since))),
        db
          .select({ at: mcqAttempts.answeredAt, courseId: lectures.courseId })
          .from(mcqAttempts)
          .innerJoin(resources, eq(resources.id, mcqAttempts.resourceId))
          .innerJoin(lectures, eq(lectures.id, resources.lectureId))
          .where(
            and(
              eq(mcqAttempts.userId, userId),
              isNotNull(mcqAttempts.selectedOption),
              gte(mcqAttempts.answeredAt, since),
            ),
          ),
        db
          .select({ at: questionBankAttempts.ratedAt, courseId: lectures.courseId })
          .from(questionBankAttempts)
          .innerJoin(resources, eq(resources.id, questionBankAttempts.resourceId))
          .innerJoin(lectures, eq(lectures.id, resources.lectureId))
          .where(
            and(
              eq(questionBankAttempts.userId, userId),
              isNotNull(questionBankAttempts.ratedAt),
              gte(questionBankAttempts.ratedAt, since),
            ),
          ),
      ]);

      const ids = new Set(courseList.map((course) => course.id));
      const inSemester = <T extends { courseId: string }>(rows: readonly T[]) =>
        rows.filter((row) => ids.has(row.courseId));
      const sumBy = <T extends { courseId: string }>(
        rows: readonly T[],
        courseId: string,
        value: (row: T) => number,
      ) => rows.reduce((sum, row) => (row.courseId === courseId ? sum + value(row) : sum), 0);

      const semesterQuestions = inSemester(questions);
      const events: ReadinessEvent[] = [
        ...reviewEvents.map((row) => ({ ...row, kind: "flashcard" as const })),
        ...mcqEvents.map((row) => ({ ...row, kind: "mcq" as const })),
        ...recallEvents.flatMap((row) =>
          row.at ? [{ at: row.at, courseId: row.courseId, kind: "recall" as const }] : [],
        ),
      ]
        .filter((event) => ids.has(event.courseId))
        .sort((a, b) => a.at.getTime() - b.at.getTime());

      return {
        since,
        events,
        questions: semesterQuestions.map((question) => ({
          courseId: question.courseId,
          lectureId: question.lectureId,
          resourceId: question.resourceId,
          topic: question.topic,
          answered: question.answered,
          correct: question.correct,
        })),
        courses: courseList.map((course) => {
          const done = completion.find((row) => row.courseId === course.id);
          const review = reviews.find((row) => row.courseId === course.id);
          const card = cards.find((row) => row.courseId === course.id);
          return {
            ...course,
            lectures: done?.lectures ?? 0,
            completedLectures: done?.completed ?? 0,
            mcqAnswered: sumBy(semesterQuestions, course.id, (row) => row.answered),
            mcqCorrect: sumBy(semesterQuestions, course.id, (row) => row.correct),
            reviews30: review?.total ?? 0,
            remembered30: review?.remembered ?? 0,
            recallRated: sumBy(
              recall,
              course.id,
              (row) => row.again + row.hard + row.good + row.easy,
            ),
            recallGoodOrEasy: sumBy(recall, course.id, (row) => row.good + row.easy),
            reviewedCards: card?.reviewed ?? 0,
            overdueCards: card?.overdue ?? 0,
          };
        }),
      };
    },
  };
}
