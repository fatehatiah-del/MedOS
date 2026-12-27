"use server";

import { refresh } from "next/cache";

import { getWorkspace } from "@/server/workspace";

import { type ActionResult, setRetention } from "./logic";

/** Saves the desired retention for the signed-in user; the page then shows the new target. */
export async function saveDesiredRetention(input: unknown): Promise<ActionResult> {
  const { scope } = await getWorkspace();
  const result = await setRetention(scope, input);
  if (result.ok) refresh();
  return result;
}
