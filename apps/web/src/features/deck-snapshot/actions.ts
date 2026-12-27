"use server";

import { refresh } from "next/cache";

import { getWorkspace } from "@/server/workspace";

import { deckState, restoreSnapshotBatch } from "./logic";

/*
 * Server Functions behind deck snapshots. Each verifies the session itself
 * and acts only through the signed-in user's scope.
 */

/** The deck as it is now, for a fresh preview. */
export async function currentDeckState(deckId: unknown) {
  if (typeof deckId !== "string") return null;
  const { scope } = await getWorkspace();
  return deckState(scope, deckId);
}

export async function restoreDeckSnapshotBatch(input: unknown) {
  const { scope } = await getWorkspace();
  const result = await restoreSnapshotBatch(scope, input);
  if (result.ok) refresh();
  return result;
}
