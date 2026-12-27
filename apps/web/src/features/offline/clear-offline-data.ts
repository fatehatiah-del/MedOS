import { clearSavedSimulations } from "@/features/exam-simulation/storage";

/*
 * Private study data kept on this device for offline use: the service
 * worker's copies of pages, study decks and images, and the exam simulations.
 * Signing out deletes all of it, so nothing private stays readable offline.
 * Build assets and icons hold no study content and are kept.
 */

/** Caches with private content, by name prefix (any version). */
export const PRIVATE_CACHE_PREFIXES = ["medos-pages-", "medos-decks-", "medos-media-"] as const;

export const isPrivateCache = (name: string) =>
  PRIVATE_CACHE_PREFIXES.some((prefix) => name.startsWith(prefix));

/** Deletes the private offline data. Never throws: signing out must go on regardless. */
export async function clearOfflineData(
  cacheStorage: CacheStorage | undefined = typeof caches === "undefined" ? undefined : caches,
): Promise<void> {
  clearSavedSimulations();
  if (!cacheStorage) return;
  try {
    const names = await cacheStorage.keys();
    await Promise.all(names.filter(isPrivateCache).map((name) => cacheStorage.delete(name)));
  } catch {
    // Storage may be unavailable (private browsing); there is nothing more to do.
  }
}
