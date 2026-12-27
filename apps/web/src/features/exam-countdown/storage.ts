import { type IsoDate, isIsoDate } from "@medos/shared";
import { z } from "zod";

import {
  DEFAULT_PLANNER_SETTINGS,
  type ExamEntry,
  type PlannerSettings,
  normalizeExam,
} from "./logic";

/*
 * The exam countdown lives in this browser's local storage: exam dates are
 * entered by hand (specification §23) and nothing here needs the server. The
 * stored value is versioned and validated on read, so a damaged or older entry
 * falls back to an empty plan instead of breaking the page.
 */

export const STORAGE_KEY = "medos.exam-countdown.v1";

const isoDate = z
  .string()
  .refine(isIsoDate, "Invalid date")
  .transform((value) => value as IsoDate);
const count = z.number().finite().min(0).max(100_000);

const examSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().max(200),
  courseId: z.string().max(100).nullable(),
  date: isoDate,
  topicsTotal: count,
  topicsCovered: count,
  newCards: count,
  dueReviews: count,
});

const settingsSchema = z.object({
  bufferDays: z.number().int().min(0).max(30),
  minutesPerTopic: z.number().finite().min(0).max(600),
  minutesPerNewCard: z.number().finite().min(0).max(60),
  minutesPerReview: z.number().finite().min(0).max(60),
  availability: z.object({
    weekdayMinutes: z
      .number()
      .finite()
      .min(0)
      .max(24 * 60),
    weekendMinutes: z
      .number()
      .finite()
      .min(0)
      .max(24 * 60),
  }),
});

const stateSchema = z.object({
  version: z.literal(1),
  exams: z.array(examSchema).max(100),
  settings: settingsSchema,
});

export interface CountdownState {
  exams: ExamEntry[];
  settings: PlannerSettings;
}

export const EMPTY_STATE: CountdownState = { exams: [], settings: DEFAULT_PLANNER_SETTINGS };

/** Parses a stored value; anything invalid gives the empty state. */
export function parseState(raw: string | null): CountdownState {
  if (!raw) return EMPTY_STATE;
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return EMPTY_STATE;
    return { exams: parsed.data.exams.map(normalizeExam), settings: parsed.data.settings };
  } catch {
    return EMPTY_STATE;
  }
}

export function serializeState(state: CountdownState): string {
  return JSON.stringify({ version: 1, exams: state.exams, settings: state.settings });
}

export function loadState(storage: Pick<Storage, "getItem"> | undefined): CountdownState {
  try {
    return parseState(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    // Storage can throw when it is disabled (private browsing, blocked cookies).
    return EMPTY_STATE;
  }
}

/** Saves the state; returns false when the browser refuses to store it. */
export function saveState(
  storage: Pick<Storage, "setItem"> | undefined,
  state: CountdownState,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, serializeState(state));
    return true;
  } catch {
    return false;
  }
}

export interface CountdownSnapshot {
  state: CountdownState;
  /** True when the last change could not be written to storage. */
  saveFailed: boolean;
}

const SERVER_SNAPSHOT: CountdownSnapshot = { state: EMPTY_STATE, saveFailed: false };

export interface CountdownStore {
  get: () => CountdownSnapshot;
  getServerSnapshot: () => CountdownSnapshot;
  subscribe: (listener: () => void) => () => void;
  update: (change: (state: CountdownState) => CountdownState) => void;
}

/**
 * An external store for `useSyncExternalStore`: the server renders the empty
 * plan, the browser reads local storage once, and changes made in another tab
 * arrive through the `storage` event.
 */
export function createCountdownStore(getStorage: () => Storage | undefined): CountdownStore {
  let snapshot: CountdownSnapshot | null = null;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  const read = () => {
    snapshot ??= { state: loadState(getStorage()), saveFailed: false };
    return snapshot;
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    snapshot = { state: loadState(getStorage()), saveFailed: false };
    notify();
  };
  return {
    get: read,
    getServerSnapshot: () => SERVER_SNAPSHOT,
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
    update(change) {
      const state = change(read().state);
      snapshot = { state, saveFailed: !saveState(getStorage(), state) };
      notify();
    },
  };
}

export const countdownStore = createCountdownStore(() =>
  typeof window === "undefined" ? undefined : window.localStorage,
);
