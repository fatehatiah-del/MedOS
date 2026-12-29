import { apkgResponse } from "@/features/flashcards/apkg-response";
import { getOptionalUserScope } from "@/server/session";

/** Downloads one of the signed-in user's decks as an Anki package (.apkg). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ deckId: string }> },
): Promise<Response> {
  const { deckId } = await params;
  return apkgResponse(await getOptionalUserScope(), deckId);
}
