import { DEFAULT_RETENTION, isValidRetention, normaliseRetention } from "@medos/fsrs";
import { eq } from "drizzle-orm";

import type { Database } from "../client";
import { flashcardSettings } from "../schema";

/*
 * The user's flashcard scheduling preferences: for now, the desired
 * retention FSRS schedules for. Without a stored choice it is 90 %.
 */

export interface FlashcardPreferences {
  desiredRetention: number;
  /** Whether the user chose it (false: the default). */
  custom: boolean;
}

/** The desired retention to schedule the user's cards with. */
export async function desiredRetentionOf(db: Database, userId: string): Promise<number> {
  const [row] = await db
    .select({ desiredRetention: flashcardSettings.desiredRetention })
    .from(flashcardSettings)
    .where(eq(flashcardSettings.userId, userId));
  return row ? normaliseRetention(row.desiredRetention) : DEFAULT_RETENTION;
}

export function createFlashcardSettingsAccess(db: Database, userId: string) {
  return {
    async get(): Promise<FlashcardPreferences> {
      const [row] = await db
        .select({ desiredRetention: flashcardSettings.desiredRetention })
        .from(flashcardSettings)
        .where(eq(flashcardSettings.userId, userId));
      return row
        ? { desiredRetention: normaliseRetention(row.desiredRetention), custom: true }
        : { desiredRetention: DEFAULT_RETENTION, custom: false };
    },

    /**
     * Stores a new desired retention (0.70–0.97, kept to whole percent).
     * Cards already scheduled keep their due date; each is spaced by the new
     * target the next time it is rated. False for a value out of range.
     */
    async setDesiredRetention(value: number): Promise<boolean> {
      if (!isValidRetention(value)) return false;
      const desiredRetention = normaliseRetention(value);
      await db
        .insert(flashcardSettings)
        .values({ userId, desiredRetention })
        .onConflictDoUpdate({
          target: flashcardSettings.userId,
          set: { desiredRetention, updatedAt: new Date() },
        });
      return true;
    },
  };
}
