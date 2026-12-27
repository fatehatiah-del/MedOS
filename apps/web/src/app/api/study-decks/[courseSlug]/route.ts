import { deckResponse } from "@/features/exam-simulation/course-deck";
import { getCurrentUser } from "@/server/session";
import { getOptionalWorkspace } from "@/server/workspace";

/**
 * A course's study deck (its imported MCQs, for the timed exam simulation).
 * Private and never cached by HTTP caches; the service worker keeps an offline
 * copy for the signed-in device. See `deckResponse`.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ courseSlug: string }> },
): Promise<Response> {
  const [user, { courseSlug }] = await Promise.all([getCurrentUser(), params]);
  return deckResponse(user ? await getOptionalWorkspace() : null, courseSlug);
}
