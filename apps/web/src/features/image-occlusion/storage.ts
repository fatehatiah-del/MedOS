import { CARD_STATES } from "@medos/fsrs";
import { z } from "zod";

import { OCCLUSION_MODES, type OcclusionSet } from "./model";

/*
 * Image occlusion sets live in this browser's localStorage. Everything read
 * back is validated: a set that fails validation is skipped rather than
 * breaking the page, and the rest still load.
 */

export const OCCLUSION_STORAGE_KEY = "medos-image-occlusion-v1";

/** Uploaded images are stored inline, so they are kept small. */
export const MAX_UPLOAD_BYTES = 1_500_000;
export const UPLOAD_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
] as const;

const fraction = z.number().min(0).max(1);
const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)));

const maskSchema = z.object({
  id: z.string().min(1).max(100),
  x: fraction,
  y: fraction,
  w: fraction,
  h: fraction,
  label: z.string().max(500),
  labelId: z.string().max(100).optional(),
});

const scheduleSchema = z.object({
  due: isoDate,
  stability: z.number().nonnegative(),
  difficulty: z.number().nonnegative(),
  scheduledDays: z.number().nonnegative(),
  learningSteps: z.number().int().nonnegative(),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  state: z.enum(CARD_STATES),
  lastReview: isoDate.nullable(),
});

const imageSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("bundled"), diagramId: z.string().min(1).max(100) }),
  z.object({
    kind: z.literal("upload"),
    // Only image data URLs of the accepted types; nothing that could be a link.
    dataUrl: z
      .string()
      .max(MAX_UPLOAD_BYTES * 2)
      .refine((value) => UPLOAD_TYPES.some((type) => value.startsWith(`data:${type};base64,`))),
    name: z.string().max(300),
    width: z.number().positive(),
    height: z.number().positive(),
  }),
]);

export const setSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(300),
  image: imageSchema,
  mode: z.enum(OCCLUSION_MODES),
  masks: z.array(maskSchema).max(200),
  schedules: z.record(z.string(), scheduleSchema),
  createdAt: isoDate,
  updatedAt: isoDate,
});

/** Parses stored JSON into sets, skipping anything malformed. */
export function parseSets(raw: string | null): OcclusionSet[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const sets = (data as { sets?: unknown } | null)?.sets;
  if (!Array.isArray(sets)) return [];
  return sets.flatMap((entry) => {
    const parsed = setSchema.safeParse(entry);
    return parsed.success ? [parsed.data as OcclusionSet] : [];
  });
}

export const serializeSets = (sets: readonly OcclusionSet[]): string =>
  JSON.stringify({ version: 1, sets });

type Backend = Pick<Storage, "getItem" | "setItem">;

const EMPTY: readonly OcclusionSet[] = [];

/**
 * The saved sets as an external store for `useSyncExternalStore`. Snapshots
 * are cached by the stored text, so React sees a stable value until it changes
 * (here or in another tab).
 */
export interface OcclusionStore {
  getSnapshot: () => readonly OcclusionSet[];
  getServerSnapshot: () => readonly OcclusionSet[];
  subscribe: (listener: () => void) => () => void;
  /** False when the browser refused to store them (quota, private mode). */
  save: (sets: readonly OcclusionSet[]) => boolean;
}

export function createOcclusionStore(
  backend: Backend | null = typeof window === "undefined" ? null : window.localStorage,
): OcclusionStore {
  const listeners = new Set<() => void>();
  let raw: string | null | undefined;
  let cache: readonly OcclusionSet[] = EMPTY;

  const getSnapshot = () => {
    let current: string | null = null;
    try {
      current = backend?.getItem(OCCLUSION_STORAGE_KEY) ?? null;
    } catch {
      // Storage blocked: keep what we have.
      return cache;
    }
    if (current !== raw) {
      raw = current;
      cache = parseSets(current);
    }
    return cache;
  };
  const notify = () => {
    for (const listener of listeners) listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === OCCLUSION_STORAGE_KEY) notify();
  };

  return {
    getSnapshot,
    getServerSnapshot: () => EMPTY,
    subscribe(listener) {
      if (listeners.size === 0 && typeof window !== "undefined") {
        window.addEventListener("storage", onStorage);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== "undefined") {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
    save(sets) {
      if (!backend) return false;
      const text = serializeSets(sets);
      try {
        backend.setItem(OCCLUSION_STORAGE_KEY, text);
      } catch {
        return false;
      }
      raw = text;
      cache = [...sets];
      notify();
      return true;
    },
  };
}

export type UploadProblem = "type" | "size";

/** Why an uploaded file cannot be used, or null. */
export function checkUpload(file: { type: string; size: number }): UploadProblem | null {
  if (!(UPLOAD_TYPES as readonly string[]).includes(file.type)) return "type";
  if (file.size > MAX_UPLOAD_BYTES) return "size";
  return null;
}

/** "1.5 MB": a byte count for messages. */
export const formatBytes = (bytes: number): string =>
  `${Math.round((bytes / 1_000_000) * 10) / 10} MB`;
