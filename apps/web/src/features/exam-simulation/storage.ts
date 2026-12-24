import type { SimulationState } from "./engine";

/*
 * Exam simulations live on this device: the exam in progress (so a reload,
 * a closed tab or a lost connection loses nothing) and a short history of
 * results for each course. Signing out deletes them (see `clearOfflineData`).
 *
 * Storage can be missing, full or hold anything, so every read is checked
 * and every write reports whether it worked.
 */

export const STORAGE_PREFIX = "medos.exam-simulation.v1.";
export const HISTORY_LIMIT = 10;

export interface HistoryEntry {
  id: string;
  label: string;
  submittedAt: number;
  correct: number;
  scored: number;
  total: number;
  percent: number;
}

export interface SavedSimulations {
  active: SimulationState | null;
  history: HistoryEntry[];
}

const EMPTY: SavedSimulations = { active: null, history: [] };

const keyFor = (courseSlug: string) => `${STORAGE_PREFIX}${courseSlug}`;

const isNumberRecord = (value: unknown): value is Record<string, number> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry) => typeof entry === "number" && Number.isFinite(entry));

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === "string");

export function isSimulationState(value: unknown): value is SimulationState {
  if (typeof value !== "object" || value === null) return false;
  const state = value as Record<string, unknown>;
  return (
    typeof state.id === "string" &&
    typeof state.courseSlug === "string" &&
    typeof state.deckGeneratedAt === "string" &&
    typeof state.label === "string" &&
    isStringArray(state.questionIds) &&
    state.questionIds.length > 0 &&
    isNumberRecord(state.answers) &&
    isStringArray(state.flagged) &&
    isNumberRecord(state.timeMs) &&
    typeof state.index === "number" &&
    Number.isInteger(state.index) &&
    state.index >= 0 &&
    state.index < state.questionIds.length &&
    typeof state.startedAt === "number" &&
    (state.deadline === null || typeof state.deadline === "number") &&
    (state.status === "in-progress" || state.status === "submitted") &&
    (state.submittedAt === null || typeof state.submittedAt === "number")
  );
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.label === "string" &&
    ["submittedAt", "correct", "scored", "total", "percent"].every(
      (field) => typeof entry[field] === "number",
    )
  );
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Some browsers throw when storage is disabled.
    return null;
  }
}

/** What is saved for a course; empty when nothing (or nothing valid) is. */
export function loadSaved(courseSlug: string, store: Storage | null = storage()): SavedSimulations {
  if (!store) return EMPTY;
  let parsed: unknown;
  try {
    const raw = store.getItem(keyFor(courseSlug));
    if (!raw) return EMPTY;
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (typeof parsed !== "object" || parsed === null) return EMPTY;
  const saved = parsed as Record<string, unknown>;
  const active =
    isSimulationState(saved.active) && saved.active.courseSlug === courseSlug ? saved.active : null;
  const history = Array.isArray(saved.history)
    ? saved.history.filter(isHistoryEntry).slice(0, HISTORY_LIMIT)
    : [];
  return { active, history };
}

/** Saves a course's simulations. False when the browser refused (full, disabled). */
export function saveSaved(
  courseSlug: string,
  saved: SavedSimulations,
  store: Storage | null = storage(),
): boolean {
  if (!store) return false;
  try {
    store.setItem(
      keyFor(courseSlug),
      JSON.stringify({ active: saved.active, history: saved.history.slice(0, HISTORY_LIMIT) }),
    );
    return true;
  } catch {
    return false;
  }
}

/** Adds a result to the front of the history, once. */
export function withHistory(history: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...history.filter((existing) => existing.id !== entry.id)].slice(0, HISTORY_LIMIT);
}

/** Deletes every saved simulation, for every course. */
export function clearSavedSimulations(store: Storage | null = storage()): void {
  if (!store) return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key?.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    for (const key of keys) store.removeItem(key);
  } catch {
    // Nothing more can be done; the data stays scoped to this browser profile.
  }
}

export interface SimulationSnapshot {
  saved: SavedSimulations;
  /** The last write was refused (storage full or disabled). */
  saveFailed: boolean;
}

export interface SimulationStore {
  getSnapshot: () => SimulationSnapshot;
  subscribe: (listener: () => void) => () => void;
  /** Applies a change, writes it to the device and notifies subscribers. */
  update: (change: (saved: SavedSimulations) => SavedSimulations) => void;
}

/** The server renders nothing saved: storage exists only in the browser. */
export const SERVER_SNAPSHOT: SimulationSnapshot = { saved: EMPTY, saveFailed: false };

/**
 * A course's saved simulations as an external store for `useSyncExternalStore`:
 * every change is written to the device as it is made, and the result of
 * that write is part of the snapshot.
 */
export function createSimulationStore(
  courseSlug: string,
  store: Storage | null = storage(),
): SimulationStore {
  const loaded = loadSaved(courseSlug, store);
  // Writing back what was read checks, before an exam starts, that the device keeps it.
  let snapshot: SimulationSnapshot = {
    saved: loaded,
    saveFailed: !saveSaved(courseSlug, loaded, store),
  };
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update(change) {
      const saved = change(snapshot.saved);
      if (saved === snapshot.saved) return;
      snapshot = { saved, saveFailed: !saveSaved(courseSlug, saved, store) };
      for (const listener of listeners) listener();
    },
  };
}
