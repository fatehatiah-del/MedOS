import { type ClinicalCase, parseCaseFile, CASE_FILE_FORMAT, CASE_FILE_VERSION } from "./case-file";
import type { RunSummary } from "./engine";

/*
 * Imported cases and recent attempts live on this device (localStorage),
 * like the rest of the per-device study state. Stored cases are validated
 * again on every read, so a damaged or hand-edited entry is dropped rather
 * than crashing the runner. Shaped for useSyncExternalStore: snapshots are
 * cached by their raw text so React sees stable values.
 */

export const CASES_KEY = "medos-clinical-cases";
export const ATTEMPTS_KEY = "medos-clinical-case-attempts";
export const MAX_ATTEMPTS = 50;

export interface CaseLibrary {
  cases: ClinicalCase[];
  attempts: RunSummary[];
}

const EMPTY: CaseLibrary = { cases: [], attempts: [] };

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readCases(raw: string | null): ClinicalCase[] {
  if (!raw) return [];
  try {
    const parsed = parseCaseFile({
      format: CASE_FILE_FORMAT,
      version: CASE_FILE_VERSION,
      cases: JSON.parse(raw),
    });
    return parsed.ok ? parsed.cases : [];
  } catch {
    return [];
  }
}

function readAttempts(raw: string | null): RunSummary[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(
      (entry): entry is RunSummary =>
        typeof entry === "object" &&
        entry !== null &&
        (entry as RunSummary).format === "medos-case-attempt" &&
        typeof (entry as RunSummary).caseId === "string",
    );
  } catch {
    return [];
  }
}

export interface CaseStore {
  get: () => CaseLibrary;
  getServerSnapshot: () => CaseLibrary;
  subscribe: (listener: () => void) => () => void;
  /** Adds cases, replacing any with the same id. Returns how many were added and replaced. */
  importCases: (cases: readonly ClinicalCase[]) => { added: number; replaced: number };
  removeCase: (caseId: string) => void;
  recordAttempt: (summary: RunSummary) => void;
  clearAttempts: (caseId: string) => void;
}

export function createCaseStore(): CaseStore {
  const listeners = new Set<() => void>();
  let cache: { cases: string | null; attempts: string | null; value: CaseLibrary } | null = null;
  // Used when storage is unavailable (private mode, blocked cookies).
  let memory: { cases: string | null; attempts: string | null } = { cases: null, attempts: null };

  const raw = () => {
    const store = storage();
    if (!store) return memory;
    return { cases: store.getItem(CASES_KEY), attempts: store.getItem(ATTEMPTS_KEY) };
  };

  const get = (): CaseLibrary => {
    const current = raw();
    if (cache && cache.cases === current.cases && cache.attempts === current.attempts) {
      return cache.value;
    }
    const value = { cases: readCases(current.cases), attempts: readAttempts(current.attempts) };
    cache = { ...current, value };
    return value;
  };

  const write = (next: { cases?: ClinicalCase[]; attempts?: RunSummary[] }) => {
    const store = storage();
    const entries: [string, string | undefined][] = [
      [CASES_KEY, next.cases && JSON.stringify(next.cases)],
      [ATTEMPTS_KEY, next.attempts && JSON.stringify(next.attempts)],
    ];
    for (const [key, value] of entries) {
      if (value === undefined) continue;
      try {
        if (!store) throw new Error("no storage");
        store.setItem(key, value);
      } catch {
        memory = { ...memory, [key === CASES_KEY ? "cases" : "attempts"]: value };
      }
    }
    listeners.forEach((listener) => listener());
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === CASES_KEY || event.key === ATTEMPTS_KEY) {
      listeners.forEach((listener) => listener());
    }
  };

  return {
    get,
    getServerSnapshot: () => EMPTY,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && typeof window !== "undefined") {
        window.addEventListener("storage", onStorage);
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== "undefined") {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
    importCases(cases) {
      const existing = get().cases;
      const incoming = new Map(cases.map((entry) => [entry.id, entry]));
      const replaced = existing.filter((entry) => incoming.has(entry.id)).length;
      const kept = existing.filter((entry) => !incoming.has(entry.id));
      write({ cases: [...kept, ...incoming.values()] });
      return { added: incoming.size - replaced, replaced };
    },
    removeCase(caseId) {
      const { cases, attempts } = get();
      write({
        cases: cases.filter((entry) => entry.id !== caseId),
        attempts: attempts.filter((entry) => entry.caseId !== caseId),
      });
    },
    recordAttempt(summary) {
      write({ attempts: [summary, ...get().attempts].slice(0, MAX_ATTEMPTS) });
    },
    clearAttempts(caseId) {
      write({ attempts: get().attempts.filter((entry) => entry.caseId !== caseId) });
    },
  };
}

/** The store the app uses. */
export const caseStore = createCaseStore();
