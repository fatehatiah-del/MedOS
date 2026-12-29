/*
 * The latest and best result for each simulator case, kept on this device
 * (localStorage) like the rest of the per-device study state. Damaged or
 * hand-edited entries are dropped on read rather than crashing the page.
 * Shaped for useSyncExternalStore: the snapshot is cached by its raw text so
 * React sees a stable value, and the server snapshot is always empty.
 */

export const SIM_RESULTS_KEY = "medos-case-simulator-results";

export interface SimResultRecord {
  lastPercent: number;
  bestPercent: number;
  lastHarmful: number;
  attempts: number;
  /** ISO time of the latest completed run. */
  completedAt: string;
}

export type SimResults = Record<string, SimResultRecord>;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const isPercent = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;

function isRecord(value: unknown): value is SimResultRecord {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    isPercent(entry.lastPercent) &&
    isPercent(entry.bestPercent) &&
    typeof entry.lastHarmful === "number" &&
    entry.lastHarmful >= 0 &&
    typeof entry.attempts === "number" &&
    entry.attempts >= 1 &&
    typeof entry.completedAt === "string"
  );
}

const EMPTY: SimResults = {};
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: SimResults = EMPTY;

function parseResults(raw: string | null): SimResults {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return EMPTY;
    return Object.fromEntries(Object.entries(value).filter(([, entry]) => isRecord(entry)));
  } catch {
    return EMPTY;
  }
}

export function readSimResults(): SimResults {
  let raw: string | null = null;
  try {
    raw = storage()?.getItem(SIM_RESULTS_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseResults(raw);
  }
  return cached;
}

export function serverSimResults(): SimResults {
  return EMPTY;
}

/** Notifies on results saved in this tab and in other tabs. */
export function subscribeSimResults(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === SIM_RESULTS_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Records a finished run and returns the updated results. */
export function recordSimResult(
  caseId: string,
  percent: number,
  harmful: number,
  now: Date = new Date(),
): SimResults {
  const results = readSimResults();
  const previous = results[caseId];
  const next: SimResults = {
    ...results,
    [caseId]: {
      lastPercent: percent,
      bestPercent: Math.max(percent, previous?.bestPercent ?? 0),
      lastHarmful: harmful,
      attempts: (previous?.attempts ?? 0) + 1,
      completedAt: now.toISOString(),
    },
  };
  try {
    storage()?.setItem(SIM_RESULTS_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: nothing is kept, and the page carries on.
  }
  for (const listener of listeners) listener();
  return next;
}
