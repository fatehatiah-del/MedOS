import { type DeckSnapshot, parseSnapshot } from "./snapshot";

/*
 * The versions of one deck kept on this device (localStorage): numbered
 * snapshots, newest first, at most MAX_VERSIONS. A version that fails its
 * shape check on read is dropped; its checksum is checked again before any
 * restore. Saving can fail when the browser's storage is full; the caller
 * then offers the file download instead.
 */

export const MAX_VERSIONS = 10;
export const historyKey = (deckId: string) => `medos-deck-snapshots:${deckId}`;

export interface SnapshotVersion {
  version: number;
  snapshot: DeckSnapshot;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const onStorage = (event: StorageEvent) => {
  if (event.key?.startsWith("medos-deck-snapshots:")) notify();
};

/** For useSyncExternalStore: updates from this tab and from other tabs. */
export function subscribeHistory(listener: () => void): () => void {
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
}

/** The stored text of a deck's history: a stable snapshot value for React. */
export function rawHistory(deckId: string): string | null {
  try {
    return storage()?.getItem(historyKey(deckId)) ?? null;
  } catch {
    return null;
  }
}

export function readHistory(deckId: string): SnapshotVersion[] {
  return parseHistory(rawHistory(deckId));
}

export function parseHistory(raw: string | null): SnapshotVersion[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const versions: SnapshotVersion[] = [];
    for (const entry of value) {
      if (typeof entry !== "object" || entry === null) continue;
      const { version, snapshot } = entry as { version?: unknown; snapshot?: unknown };
      if (typeof version !== "number" || !Number.isInteger(version) || version < 1) continue;
      const parsed = parseSnapshot(snapshot);
      if (parsed.ok) versions.push({ version, snapshot: parsed.snapshot });
    }
    return versions.sort((a, b) => b.version - a.version);
  } catch {
    return [];
  }
}

function writeHistory(deckId: string, versions: readonly SnapshotVersion[]): boolean {
  const store = storage();
  if (!store) return false;
  try {
    if (versions.length === 0) store.removeItem(historyKey(deckId));
    else store.setItem(historyKey(deckId), JSON.stringify(versions));
    notify();
    return true;
  } catch {
    return false;
  }
}

/** Keeps a snapshot as the next version. Returns its number, or null if it could not be kept. */
export function saveVersion(deckId: string, snapshot: DeckSnapshot): number | null {
  const versions = readHistory(deckId);
  const version = (versions[0]?.version ?? 0) + 1;
  const next = [{ version, snapshot }, ...versions].slice(0, MAX_VERSIONS);
  return writeHistory(deckId, next) ? version : null;
}

export function removeVersion(deckId: string, version: number): boolean {
  return writeHistory(
    deckId,
    readHistory(deckId).filter((entry) => entry.version !== version),
  );
}
