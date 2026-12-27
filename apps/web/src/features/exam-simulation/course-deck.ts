import type { UserScope } from "@medos/database";

import { type DeckSource, type StudyDeck, buildStudyDeck } from "./deck";

/*
 * Loads a course's study deck through the signed-in user's scope, so it only
 * ever holds their own quizzes. A course that is not theirs behaves like one
 * that does not exist.
 */

export async function loadCourseDeck(
  scope: UserScope,
  semesterId: string,
  courseSlug: string,
  now: Date = new Date(),
): Promise<StudyDeck | null> {
  const course = await scope.courses.getBySlug(semesterId, courseSlug);
  if (!course) return null;
  const weeks = await scope.courses.outline(course.id);
  if (!weeks) return null;

  const sources: DeckSource[] = [];
  for (const week of weeks) {
    for (const lecture of week.lectures) {
      if (!lecture.resourceKinds.includes("mcq")) continue;
      const resources = await scope.resources.listForLecture(lecture.id);
      const quizzes = [];
      for (const resource of resources) {
        if (resource.kind !== "mcq" || resource.content?.format !== "mcq-set") continue;
        const quiz = await scope.mcq.get(resource.id);
        if (quiz && quiz.set.questions.length > 0) quizzes.push(quiz);
      }
      sources.push({
        lecture: {
          id: lecture.id,
          weekNumber: week.number,
          number: lecture.number,
          title: lecture.title,
        },
        quizzes,
      });
    }
  }

  return buildStudyDeck(
    { slug: course.slug, name: course.name, shortName: course.shortName },
    sources,
    now,
  );
}

// Private data must never be stored by shared caches or the browser's HTTP cache.
// The service worker keeps its own offline copy, which signing out deletes.
const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * The deck as a JSON response.
 *
 * - No session: 401.
 * - A course that is not the user's: 404.
 * - Otherwise the deck, never cached by HTTP caches.
 */
export async function deckResponse(
  workspace: { scope: UserScope; semester: { id: string } } | null,
  courseSlug: string,
  now: Date = new Date(),
): Promise<Response> {
  if (!workspace) {
    return Response.json({ error: "Authentication required." }, { status: 401, headers: PRIVATE });
  }
  const deck = await loadCourseDeck(workspace.scope, workspace.semester.id, courseSlug, now);
  if (!deck) {
    return Response.json(
      { error: "This course could not be found." },
      { status: 404, headers: PRIVATE },
    );
  }
  return Response.json(deck, { status: 200, headers: PRIVATE });
}
