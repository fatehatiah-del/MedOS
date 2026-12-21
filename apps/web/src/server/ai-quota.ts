import "server-only";

import { authRateLimits } from "@medos/database";
import { CURRENT_SEMESTER, zonedDate } from "@medos/shared";
import { sql } from "drizzle-orm";

import { env } from "@/env";

import { getDatabase } from "./database";

/*
 * A daily allowance of Ask AI questions per account.
 *
 * Counters share the rate-limit table the sign-in service already keeps in the
 * database (one row per key, so limits hold across server instances). Keys
 * start with "ai-chat:" and never collide with the sign-in service's own.
 * One row per account per day it uses Ask AI.
 */

/** The counter for one account on one day, the day taken in the semester's time zone. */
export function aiQuotaKey(userId: string, now: Date): string {
  return `ai-chat:${userId}:${zonedDate(now, CURRENT_SEMESTER.timeZone)}`;
}

/** Whether a count is still within a limit (0 means Ask AI is off). */
export function withinLimit(count: number, limit: number): boolean {
  return limit > 0 && count <= limit;
}

/**
 * Counts one question against the account's allowance for today. Returns false
 * once the allowance is used up; the count is taken in one statement, so
 * questions sent at the same moment cannot both take the last one.
 */
export async function takeAIQuota(userId: string, now = new Date()): Promise<boolean> {
  const limit = env.AI_DAILY_LIMIT;
  if (limit === 0) return false;
  const db = await getDatabase();
  const [row] = await db
    .insert(authRateLimits)
    .values({ key: aiQuotaKey(userId, now), count: 1, lastRequest: now.getTime() })
    .onConflictDoUpdate({
      target: authRateLimits.key,
      set: { count: sql`${authRateLimits.count} + 1`, lastRequest: now.getTime() },
    })
    .returning({ count: authRateLimits.count });
  return withinLimit(row?.count ?? Number.POSITIVE_INFINITY, limit);
}
