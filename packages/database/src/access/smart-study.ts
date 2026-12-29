import { type ReviewForecast, forgettingCurve, reviewForecast } from "@medos/fsrs";
import {
  CURRENT_SEMESTER,
  type IsoDate,
  addDays,
  daysBetween,
  zonedDate,
  zonedInstant,
} from "@medos/shared";
import {
  type QueueEntry,
  type QueueItemInput,
  WEAKNESS_RULES,
  smartQueue,
} from "@medos/study-engine";
import { asc, eq } from "drizzle-orm";

import type { Database } from "../client";
import { courses, flashcardDecks, flashcards, lectures, resources, weeks } from "../schema";
import { createCalendarAccess } from "./calendar";
import { desiredRetentionOf } from "./flashcard-settings";
import { cardLecture, flashcardScope, mcqQuestionStats } from "./signals";

/*
 * Smart study: the review forecast and the weak-topic queue, read from the
 * user's own cards, answers and exams. Everything is computed by the pure
 * engines in @medos/fsrs and @medos/study-engine; this layer only gathers
 * the facts for one user. Days follow the semester's time zone.
 */

const ZONE = CURRENT_SEMESTER.timeZone;
const DAY_MS = 86_400_000;
export const FORECAST_DAYS = 14;

const normal = (label: string) => label.trim().toLowerCase().replace(/\s+/g, " ");

export interface SmartStudyCourse {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  colorToken: string | null;
}

export interface SmartQueueEntry extends QueueEntry {
  course: SmartStudyCourse;
  lecture: { id: string; number: number; title: string; weekNumber: number } | null;
}

export interface SmartStudyOverview {
  desiredRetention: number;
  /** All courses together, then one per course that has cards. */
  forecast: ReviewForecast;
  courseForecasts: { course: SmartStudyCourse; forecast: ReviewForecast }[];
  queue: SmartQueueEntry[];
  /** The evidence behind the queue: every lecture and MCQ topic item, admitted or not. */
  items: QueueItemInput[];
}

/** The start instants of `count` days from the day of `now`, plus the end of the last. */
export function forecastDayStarts(now: Date, count = FORECAST_DAYS): Date[] {
  const today: IsoDate = zonedDate(now, ZONE);
  return Array.from({ length: count + 1 }, (_, i) =>
    zonedInstant(addDays(today, i), "00:00", ZONE),
  );
}

export function createSmartStudyAccess(db: Database, userId: string) {
  const calendar = createCalendarAccess(db, userId);

  /** Days until the next exam of each course (a course exam, else the final period). */
  async function examDays(now: Date, courseIds: readonly string[]): Promise<Map<string, number>> {
    const today = zonedDate(now, ZONE);
    const days = new Map<string, number>();
    const finals = CURRENT_SEMESTER.finals.start;
    if (daysBetween(today, finals) >= 0) {
      for (const id of courseIds) days.set(id, daysBetween(today, finals));
    }
    for (const exam of await calendar.exams.upcoming(zonedInstant(today, "00:00", ZONE))) {
      if (!exam.course) continue;
      const inDays = Math.max(0, daysBetween(today, zonedDate(exam.startsAt, ZONE)));
      const known = days.get(exam.course.id);
      if (known === undefined || inDays < known) days.set(exam.course.id, inDays);
    }
    return days;
  }

  return {
    async overview(options: { now?: Date; limit?: number } = {}): Promise<SmartStudyOverview> {
      const now = options.now ?? new Date();
      const desiredRetention = await desiredRetentionOf(db, userId);
      const dayStarts = forecastDayStarts(now);

      const [courseRows, lectureRows, cardRows, questionStats] = await Promise.all([
        db
          .select({
            id: courses.id,
            slug: courses.slug,
            name: courses.name,
            shortName: courses.shortName,
            colorToken: courses.colorToken,
          })
          .from(courses)
          .where(eq(courses.userId, userId))
          .orderBy(asc(courses.position)),
        db
          .select({
            id: lectures.id,
            courseId: lectures.courseId,
            number: lectures.number,
            title: lectures.title,
            weekNumber: weeks.number,
          })
          .from(lectures)
          .innerJoin(weeks, eq(weeks.id, lectures.weekId))
          .where(eq(lectures.userId, userId)),
        db
          .select({
            courseId: flashcardDecks.courseId,
            lectureId: cardLecture,
            due: flashcards.due,
            state: flashcards.state,
            stability: flashcards.stability,
            lastReview: flashcards.lastReview,
            lapses: flashcards.lapses,
          })
          .from(flashcards)
          .innerJoin(flashcardDecks, eq(flashcardDecks.id, flashcards.deckId))
          .leftJoin(resources, eq(resources.id, flashcards.sourceResourceId))
          .where(flashcardScope(userId)),
        mcqQuestionStats(db, userId),
      ]);

      const courseById = new Map(courseRows.map((row) => [row.id, row]));
      const lectureById = new Map(lectureRows.map((row) => [row.id, row]));

      // Forecasts: all courses, then each course with cards.
      const forecast = reviewForecast(cardRows, { now, dayStarts, desiredRetention });
      const byCourse = new Map<string, typeof cardRows>();
      for (const card of cardRows) {
        const list = byCourse.get(card.courseId) ?? [];
        list.push(card);
        byCourse.set(card.courseId, list);
      }
      const courseForecasts = courseRows.flatMap((course) => {
        const cards = byCourse.get(course.id);
        return cards
          ? [{ course, forecast: reviewForecast(cards, { now, dayStarts, desiredRetention }) }]
          : [];
      });

      // Queue items: one per lecture with cards or answers, one per MCQ topic.
      const items = new Map<string, QueueItemInput>();
      const lectureItem = (lectureId: string, courseId: string): QueueItemInput => {
        const key = `lecture:${lectureId}`;
        let item = items.get(key);
        if (!item) {
          const lecture = lectureById.get(lectureId);
          item = {
            key,
            kind: "lecture",
            label: lecture ? `Lecture ${lecture.number}: ${lecture.title}` : "Lecture",
            courseId,
            lectureId,
            cards: null,
            mcq: null,
          };
          items.set(key, item);
        }
        return item;
      };

      for (const card of cardRows) {
        if (!card.lectureId) continue; // a hand-made card of a course deck has no lecture
        const item = lectureItem(card.lectureId, card.courseId);
        const stats = (item.cards ??= {
          overdue: 0,
          belowTarget: 0,
          learnt: 0,
          lapses: 0,
          maxOverdueDays: 0,
        });
        stats.lapses += card.lapses;
        if (card.state === "new" || !card.lastReview) continue;
        stats.learnt++;
        const recall = forgettingCurve(
          (now.getTime() - card.lastReview.getTime()) / DAY_MS,
          card.stability,
        );
        if (recall < desiredRetention) stats.belowTarget++;
        if (card.due.getTime() <= now.getTime()) {
          stats.overdue++;
          stats.maxOverdueDays = Math.max(
            stats.maxOverdueDays,
            (now.getTime() - card.due.getTime()) / DAY_MS,
          );
        }
      }

      const topicLectures = new Map<string, Set<string>>();
      for (const question of questionStats) {
        const repeated =
          question.answered - question.correct >= WEAKNESS_RULES.repeatedWrong ? 1 : 0;
        const add = (item: QueueItemInput) => {
          const mcq = (item.mcq ??= { answered: 0, correct: 0, repeatedErrors: 0 });
          mcq.answered += question.answered;
          mcq.correct += question.correct;
          mcq.repeatedErrors += repeated;
        };
        add(lectureItem(question.lectureId, question.courseId));
        if (!question.topic) continue;
        const key = `topic:${question.courseId}|${normal(question.topic)}`;
        let topic = items.get(key);
        if (!topic) {
          topic = {
            key,
            kind: "topic",
            label: question.topic.trim(),
            courseId: question.courseId,
            lectureId: null,
            cards: null,
            mcq: null,
          };
          items.set(key, topic);
        }
        add(topic);
        const seen = topicLectures.get(key) ?? new Set<string>();
        seen.add(question.lectureId);
        topicLectures.set(key, seen);
      }
      for (const [key, seen] of topicLectures) {
        if (seen.size === 1) items.get(key)!.lectureId = [...seen][0]!;
      }

      const queue = smartQueue([...items.values()], {
        examDays: await examDays(
          now,
          courseRows.map((row) => row.id),
        ),
        limit: options.limit,
      }).flatMap((entry): SmartQueueEntry[] => {
        const course = courseById.get(entry.courseId);
        if (!course) return [];
        const lecture = entry.lectureId ? lectureById.get(entry.lectureId) : undefined;
        return [
          {
            ...entry,
            course,
            lecture: lecture
              ? {
                  id: lecture.id,
                  number: lecture.number,
                  title: lecture.title,
                  weekNumber: lecture.weekNumber,
                }
              : null,
          },
        ];
      });

      return { desiredRetention, forecast, courseForecasts, queue, items: [...items.values()] };
    },
  };
}
