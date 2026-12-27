import {
  type CardSchedule,
  type ReviewRating,
  intervalLabel,
  isDue,
  newSchedule,
  previewDue,
  review,
} from "@medos/fsrs";

/*
 * Image occlusion: masks drawn over an image, one flashcard per mask. Each
 * card is scheduled with the same FSRS scheduler as every other MedOS
 * flashcard (@medos/fsrs); this module only keeps the per-mask schedules.
 *
 * Mask coordinates are fractions (0–1) of the image's width and height, so a
 * set looks the same at any size.
 */

export const OCCLUSION_MODES = ["hide-one", "hide-all"] as const;
export type OcclusionMode = (typeof OCCLUSION_MODES)[number];

/** The smallest mask side, as a fraction of the image. */
export const MIN_MASK_SIZE = 0.01;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Mask extends Rect {
  id: string;
  /** The answer typed by the user. For bundled diagrams it is the English label. */
  label: string;
  /** For bundled diagrams: the label this mask covers, so the answer follows the language. */
  labelId?: string;
}

export type OcclusionImage =
  | { kind: "bundled"; diagramId: string }
  | { kind: "upload"; dataUrl: string; name: string; width: number; height: number };

/** A CardSchedule with dates as ISO strings, as kept in storage. */
export interface StoredSchedule {
  due: string;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: CardSchedule["state"];
  lastReview: string | null;
}

export interface OcclusionSet {
  id: string;
  title: string;
  image: OcclusionImage;
  mode: OcclusionMode;
  masks: Mask[];
  /** One schedule per mask id. */
  schedules: Record<string, StoredSchedule>;
  createdAt: string;
  updatedAt: string;
}

export function toStored(schedule: CardSchedule): StoredSchedule {
  return {
    ...schedule,
    due: schedule.due.toISOString(),
    lastReview: schedule.lastReview ? schedule.lastReview.toISOString() : null,
  };
}

export function fromStored(stored: StoredSchedule): CardSchedule {
  return {
    ...stored,
    due: new Date(stored.due),
    lastReview: stored.lastReview ? new Date(stored.lastReview) : null,
  };
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Keeps a rectangle inside the image and at least MIN_MASK_SIZE on each side. */
export function clampRect(rect: Rect): Rect {
  const w = Math.min(1, Math.max(MIN_MASK_SIZE, rect.w));
  const h = Math.min(1, Math.max(MIN_MASK_SIZE, rect.h));
  return {
    x: Math.min(1 - w, clamp01(rect.x)),
    y: Math.min(1 - h, clamp01(rect.y)),
    w,
    h,
  };
}

/** The rectangle spanned by a drag from `a` to `b`, whatever its direction. */
export function rectFromDrag(a: { x: number; y: number }, b: { x: number; y: number }): Rect {
  const x1 = clamp01(a.x);
  const y1 = clamp01(a.y);
  const x2 = clamp01(b.x);
  const y2 = clamp01(b.y);
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

/** Whether a drag is big enough to count as a mask rather than a click. */
export const isUsableDrag = (rect: Rect): boolean =>
  rect.w >= MIN_MASK_SIZE && rect.h >= MIN_MASK_SIZE;

/** Moves (or, with `resize`, grows) a mask by one keyboard step. */
export function nudge(
  rect: Rect,
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight",
  { resize = false, step = 0.01 }: { resize?: boolean; step?: number } = {},
): Rect {
  const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
  const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  if (resize) return clampRect({ ...rect, w: rect.w + dx, h: rect.h + dy });
  return clampRect({ ...rect, x: rect.x + dx, y: rect.y + dy });
}

/** Schedules for exactly the set's masks: new masks start new, removed masks lose theirs. */
export function syncSchedules(
  masks: readonly Mask[],
  schedules: Record<string, StoredSchedule>,
  now: Date,
): Record<string, StoredSchedule> {
  const next: Record<string, StoredSchedule> = {};
  for (const mask of masks) next[mask.id] = schedules[mask.id] ?? toStored(newSchedule(now));
  return next;
}

export interface NewSetInput {
  title: string;
  image: OcclusionImage;
  mode: OcclusionMode;
  masks: Mask[];
}

export function createSet(input: NewSetInput, now: Date, id: string): OcclusionSet {
  const stamp = now.toISOString();
  return {
    id,
    title: input.title.trim(),
    image: input.image,
    mode: input.mode,
    masks: input.masks.map((mask) => ({ ...mask, ...clampRect(mask) })),
    schedules: syncSchedules(input.masks, {}, now),
    createdAt: stamp,
    updatedAt: stamp,
  };
}

/** Applies edits (title, mode, masks) while keeping the history of masks that remain. */
export function updateSet(
  set: OcclusionSet,
  changes: Pick<NewSetInput, "title" | "mode" | "masks">,
  now: Date,
): OcclusionSet {
  const masks = changes.masks.map((mask) => ({ ...mask, ...clampRect(mask) }));
  return {
    ...set,
    title: changes.title.trim(),
    mode: changes.mode,
    masks,
    schedules: syncSchedules(masks, set.schedules, now),
    updatedAt: now.toISOString(),
  };
}

export type SetProblem = "title" | "mask" | "answer";

/** Why a set cannot be saved yet, or null when it can. */
export function validateSet(input: Pick<NewSetInput, "title" | "masks">): SetProblem | null {
  if (!input.title.trim()) return "title";
  if (input.masks.length === 0) return "mask";
  if (input.masks.some((mask) => !mask.label.trim() && !mask.labelId)) return "answer";
  return null;
}

/** Mask ids due at `now`, the most overdue first (new cards are due when created). */
export function dueMaskIds(set: OcclusionSet, now: Date): string[] {
  return set.masks
    .map((mask) => ({ id: mask.id, schedule: set.schedules[mask.id] }))
    .filter(
      (entry): entry is { id: string; schedule: StoredSchedule } =>
        entry.schedule !== undefined && isDue({ due: new Date(entry.schedule.due) }, now),
    )
    .sort((a, b) => Date.parse(a.schedule.due) - Date.parse(b.schedule.due))
    .map((entry) => entry.id);
}

export function setCounts(
  set: OcclusionSet,
  now: Date,
): { total: number; due: number; fresh: number } {
  const schedules = set.masks.map((mask) => set.schedules[mask.id]).filter(Boolean);
  return {
    total: set.masks.length,
    due: dueMaskIds(set, now).length,
    fresh: schedules.filter((schedule) => schedule?.state === "new").length,
  };
}

/** Rates the card for one mask with FSRS. Unknown masks leave the set unchanged. */
export function rateMask(
  set: OcclusionSet,
  maskId: string,
  rating: ReviewRating,
  now: Date,
): OcclusionSet {
  const stored = set.schedules[maskId];
  if (!stored || !set.masks.some((mask) => mask.id === maskId)) return set;
  const next = review(fromStored(stored), rating, now);
  return {
    ...set,
    schedules: { ...set.schedules, [maskId]: toStored(next) },
    updatedAt: now.toISOString(),
  };
}

/** "10 min", "3 d" for each rating: when the card would come back. */
export function intervalsFor(stored: StoredSchedule, now: Date): Record<ReviewRating, string> {
  const due = previewDue(fromStored(stored), now);
  return {
    again: intervalLabel(now, due.again),
    hard: intervalLabel(now, due.hard),
    good: intervalLabel(now, due.good),
    easy: intervalLabel(now, due.easy),
  };
}

export type MaskState = "covered" | "target" | "revealed" | "visible";

/**
 * How each mask is drawn while studying the card for `targetId`.
 *
 * - hide-one: only the target is covered; the other labels stay readable.
 * - hide-all: every mask is covered and the target is highlighted.
 * After reveal the target is outlined and its label shows.
 */
export function maskStates(
  mode: OcclusionMode,
  masks: readonly Mask[],
  targetId: string,
  revealed: boolean,
): { mask: Mask; state: MaskState }[] {
  return masks.map((mask) => {
    if (mask.id === targetId) return { mask, state: revealed ? "revealed" : "target" };
    return { mask, state: mode === "hide-all" ? "covered" : "visible" };
  });
}
