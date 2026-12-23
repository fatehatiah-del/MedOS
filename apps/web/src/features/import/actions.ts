"use server";

import { refresh } from "next/cache";

import { getWorkspace } from "@/server/workspace";

import {
  importDeckCards,
  restoreBackupCards,
  restoreBackupDecks,
  restoreBackupReviews,
} from "./logic";

/*
 * Server Functions behind flashcard import and backup restore. Each verifies
 * the session itself and acts only through the signed-in user's scope.
 */

export async function importCardsIntoDeck(input: unknown) {
  const { scope } = await getWorkspace();
  const result = await importDeckCards(scope, input);
  if (result.ok) refresh();
  return result;
}

export async function restoreDecksFromBackup(input: unknown) {
  const { scope } = await getWorkspace();
  return restoreBackupDecks(scope, input);
}

export async function restoreCardsFromBackup(input: unknown) {
  const { scope } = await getWorkspace();
  return restoreBackupCards(scope, input);
}

export async function restoreReviewsFromBackup(input: unknown) {
  const { scope } = await getWorkspace();
  const result = await restoreBackupReviews(scope, input);
  if (result.ok) refresh();
  return result;
}
