import type { QuizResult } from "./quiz";

/*
 * Quiz score history, kept in this browser's localStorage only. Shaped for
 * useSyncExternalStore; stays in sync across tabs. Whatever is stored is
 * checked on read, so a damaged or hand-edited entry is skipped, not trusted.
 */

export const HISTORY_KEY = "medos.pattern-practice.history.v1";
/** Older results are dropped beyond this many. */
export const HISTORY_LIMIT = 50;

const EMPTY: readonly QuizResult[] = Object.freeze([]);

function isResult(value: unknown): value is QuizResult {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.set === "string" &&
    typeof r.finishedAt === "string" &&
    !Number.isNaN(Date.parse(r.finishedAt)) &&
    Number.isInteger(r.total) &&
    Number.isInteger(r.correct) &&
    (r.correct as number) >= 0 &&
    (r.correct as number) <= (r.total as number) &&
    Array.isArray(r.answers) &&
    r.answers.length === r.total &&
    r.answers.every(
      (a: unknown) =>
        typeof a === "object" &&
        a !== null &&
        typeof (a as Record<string, unknown>).itemId === "string" &&
        typeof (a as Record<string, unknown>).correct === "boolean",
    )
  );
}

/** Stored text → results, newest first; anything invalid is left out. */
export function parseHistory(raw: string | null): QuizResult[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isResult).slice(0, HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

export interface HistoryStore {
  get: () => readonly QuizResult[];
  getServerSnapshot: () => readonly QuizResult[];
  add: (result: QuizResult) => void;
  clear: () => void;
  subscribe: (listener: () => void) => () => void;
}

export function createHistoryStore(storage: () => Storage | null = defaultStorage): HistoryStore {
  const listeners = new Set<() => void>();
  let memory: string | null = null;
  // The snapshot must stay the same object while the stored text is unchanged.
  let cache: { raw: string | null; value: readonly QuizResult[] } = { raw: null, value: EMPTY };

  const read = (): string | null => {
    try {
      return storage()?.getItem(HISTORY_KEY) ?? memory;
    } catch {
      return memory;
    }
  };

  const write = (value: readonly QuizResult[]) => {
    const raw = JSON.stringify(value);
    memory = raw;
    try {
      storage()?.setItem(HISTORY_KEY, raw);
    } catch {
      // Full or blocked storage: the history still lasts for this session.
    }
    for (const listener of listeners) listener();
  };

  const get = () => {
    const raw = read();
    if (raw !== cache.raw) cache = { raw, value: parseHistory(raw) };
    return cache.value;
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === HISTORY_KEY) {
      for (const listener of listeners) listener();
    }
  };

  return {
    get,
    getServerSnapshot: () => EMPTY,
    add(result) {
      write([result, ...get()].slice(0, HISTORY_LIMIT));
    },
    clear() {
      write([]);
    },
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
  };
}

function defaultStorage(): Storage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

export const historyStore = createHistoryStore();
