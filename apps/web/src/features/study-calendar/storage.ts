import { type IsoDate, isIsoDate } from "@medos/shared";
import { MAX_DAY_MINUTES, minutesPerDay } from "@medos/study-engine";
import { z } from "zod";

/*
 * The study streak calendar's data, kept in this browser's local storage so
 * the calendar still shows the last known weeks offline.
 *
 * Two kinds of entry:
 * - "timer": the minutes of finished timed study per day, as the server
 *   recorded them. Each visit to Statistics replaces all of them with the
 *   server's current totals, so a session deleted on the server disappears
 *   here too and nothing is counted twice.
 * - "manual": minutes logged by hand on this device (study without the
 *   timer). They stay on this device only and are never sent anywhere.
 *
 * The stored value is versioned and validated on read: damaged or foreign
 * data falls back to an empty calendar instead of breaking the page.
 */

export const STORAGE_KEY = "medos.study-calendar.v1";

/** The most hand-logged entries kept; the oldest go first. */
export const MAX_MANUAL_ENTRIES = 500;

export type EntrySource = "timer" | "manual";

export interface CalendarEntry {
  /** "timer:<date>" for a timer day, any unique id for a hand-logged entry. */
  id: string;
  date: IsoDate;
  minutes: number;
  source: EntrySource;
}

export interface CalendarState {
  entries: CalendarEntry[];
}

export const EMPTY_STATE: CalendarState = { entries: [] };

const entrySchema = z.object({
  id: z.string().min(1).max(100),
  date: z
    .string()
    .refine(isIsoDate, "Invalid date")
    .transform((value) => value as IsoDate),
  minutes: z.number().int().min(1).max(MAX_DAY_MINUTES),
  source: z.enum(["timer", "manual"]),
});

const stateSchema = z.object({
  version: z.literal(1),
  entries: z.array(entrySchema).max(MAX_MANUAL_ENTRIES + 4000),
});

/** Parses a stored value; anything invalid gives the empty state. */
export function parseState(raw: string | null): CalendarState {
  if (!raw) return EMPTY_STATE;
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? { entries: parsed.data.entries } : EMPTY_STATE;
  } catch {
    return EMPTY_STATE;
  }
}

export function serializeState(state: CalendarState): string {
  return JSON.stringify({ version: 1, entries: state.entries });
}

/** Minutes per day from every entry, timer and hand-logged added together. */
export function minutesByDay(state: CalendarState): Map<IsoDate, number> {
  return minutesPerDay(state.entries.map((entry) => [entry.date, entry.minutes] as const));
}

export interface ServerDay {
  date: IsoDate;
  minutes: number;
}

const timerId = (date: IsoDate) => `timer:${date}`;

/**
 * The state with its timer days replaced by the server's. Returns the same
 * object when nothing changed, so a re-render does not write storage again.
 */
export function withTimerDays(state: CalendarState, days: readonly ServerDay[]): CalendarState {
  const timer: CalendarEntry[] = [];
  const seen = new Set<string>();
  for (const day of days) {
    if (!isIsoDate(day.date) || !Number.isFinite(day.minutes)) continue;
    const minutes = Math.min(MAX_DAY_MINUTES, Math.floor(day.minutes));
    if (minutes < 1 || seen.has(day.date)) continue;
    seen.add(day.date);
    timer.push({ id: timerId(day.date), date: day.date, minutes, source: "timer" });
  }
  const current = state.entries.filter((entry) => entry.source === "timer");
  const same =
    current.length === timer.length &&
    current.every(
      (entry, index) => entry.id === timer[index]!.id && entry.minutes === timer[index]!.minutes,
    );
  if (same) return state;
  return {
    entries: [...state.entries.filter((entry) => entry.source === "manual"), ...timer],
  };
}

export type LogError = "date" | "future" | "minutes";

/** Checks a hand-logged entry: a real date, not after today, 1 minute to 24 hours. */
export function validateLog(date: string, minutes: number, today: IsoDate): LogError | null {
  if (!isIsoDate(date)) return "date";
  if (date > today) return "future";
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_DAY_MINUTES) return "minutes";
  return null;
}

/** The state with one hand-logged entry added; the oldest go past MAX_MANUAL_ENTRIES. */
export function withManualEntry(
  state: CalendarState,
  entry: { id: string; date: IsoDate; minutes: number },
): CalendarState {
  const manual = [
    ...state.entries.filter((item) => item.source === "manual"),
    { ...entry, source: "manual" as const },
  ].slice(-MAX_MANUAL_ENTRIES);
  return {
    entries: [...manual, ...state.entries.filter((item) => item.source === "timer")],
  };
}

export function withoutEntry(state: CalendarState, id: string): CalendarState {
  return {
    entries: state.entries.filter((entry) => !(entry.source === "manual" && entry.id === id)),
  };
}

/* ------------------------------------------------------------------- store */

export function loadState(storage: Pick<Storage, "getItem"> | undefined): CalendarState {
  try {
    return parseState(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    // Storage throws when it is disabled (private browsing, blocked cookies).
    return EMPTY_STATE;
  }
}

/** Saves the state; false when the browser refuses to store it. */
export function saveState(
  storage: Pick<Storage, "setItem"> | undefined,
  state: CalendarState,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, serializeState(state));
    return true;
  } catch {
    return false;
  }
}

export interface CalendarSnapshot {
  state: CalendarState;
  /** The last change could not be written to storage. */
  saveFailed: boolean;
}

const SERVER_SNAPSHOT: CalendarSnapshot = { state: EMPTY_STATE, saveFailed: false };

export interface CalendarStore {
  get: () => CalendarSnapshot;
  getServerSnapshot: () => CalendarSnapshot;
  subscribe: (listener: () => void) => () => void;
  update: (change: (state: CalendarState) => CalendarState) => void;
}

/**
 * An external store for `useSyncExternalStore`: the server renders an empty
 * calendar, the browser reads local storage once, and changes from another
 * tab arrive through the `storage` event.
 */
export function createCalendarStore(getStorage: () => Storage | undefined): CalendarStore {
  let snapshot: CalendarSnapshot | null = null;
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
      const current = read().state;
      const state = change(current);
      if (state === current) return;
      snapshot = { state, saveFailed: !saveState(getStorage(), state) };
      notify();
    },
  };
}

export const calendarStore = createCalendarStore(() =>
  typeof window === "undefined" ? undefined : window.localStorage,
);
