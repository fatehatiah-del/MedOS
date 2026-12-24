import { beforeEach, describe, expect, it, vi } from "vitest";

import { STORAGE_PREFIX } from "@/features/exam-simulation/storage";

import { clearOfflineData, isPrivateCache } from "./clear-offline-data";

/* Signing out deletes the private offline copies and keeps the rest. */

function cacheStorage(names: string[]) {
  const live = new Set(names);
  return {
    live,
    storage: {
      keys: vi.fn(async () => [...live]),
      delete: vi.fn(async (name: string) => live.delete(name)),
    } as unknown as CacheStorage,
  };
}

beforeEach(() => localStorage.clear());

describe("clearing offline data", () => {
  it("knows which caches hold private study data", () => {
    expect(isPrivateCache("medos-pages-v1")).toBe(true);
    expect(isPrivateCache("medos-decks-v7")).toBe(true);
    expect(isPrivateCache("medos-media-v1")).toBe(true);
    expect(isPrivateCache("medos-static-v1")).toBe(false);
    expect(isPrivateCache("other")).toBe(false);
  });

  it("deletes private caches and saved exams, and keeps build assets and settings", async () => {
    const { live, storage } = cacheStorage([
      "medos-pages-v1",
      "medos-decks-v1",
      "medos-media-v1",
      "medos-static-v1",
    ]);
    localStorage.setItem(`${STORAGE_PREFIX}pharmacology`, "{}");
    localStorage.setItem("medos-theme", "dark");
    await clearOfflineData(storage);
    expect([...live]).toEqual(["medos-static-v1"]);
    expect(localStorage.getItem(`${STORAGE_PREFIX}pharmacology`)).toBeNull();
    expect(localStorage.getItem("medos-theme")).toBe("dark");
  });

  it("never throws, so signing out always completes", async () => {
    const broken = {
      keys: vi.fn(async () => {
        throw new Error("unavailable");
      }),
    } as unknown as CacheStorage;
    await expect(clearOfflineData(broken)).resolves.toBeUndefined();
    await expect(clearOfflineData(undefined)).resolves.toBeUndefined();
  });
});
