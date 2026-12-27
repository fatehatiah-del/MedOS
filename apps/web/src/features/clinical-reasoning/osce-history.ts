import type { OsceDomain } from "./osce-stations";
import { DOMAIN_ORDER } from "./osce-stations";
import type { PartScore } from "./osce-grading";
import { STATION_MS } from "./osce-timer";

/*
 * Saved OSCE sessions live in this browser's localStorage only. Every read is
 * validated again, so a hand-edited or older entry is dropped instead of
 * breaking the page. Nothing is sent to the server.
 */

export const HISTORY_KEY = "medos.osce-sessions.v1";
export const HISTORY_LIMIT = 50;
export const EXPORT_FORMAT = "medos-osce-sessions";
export const EXPORT_VERSION = 1;

export interface OsceSession {
  id: string;
  stationId: string;
  completedAt: string;
  elapsedMs: number;
  checkedItemIds: string[];
  earned: number;
  possible: number;
  percent: number;
  byDomain: PartScore<OsceDomain>[];
}

export interface OsceExport {
  format: typeof EXPORT_FORMAT;
  version: typeof EXPORT_VERSION;
  exportedAt: string;
  sessions: OsceSession[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isDomainScore(value: unknown): value is PartScore<OsceDomain> {
  return (
    isRecord(value) &&
    typeof value.key === "string" &&
    (DOMAIN_ORDER as readonly string[]).includes(value.key) &&
    isNonNegative(value.earned) &&
    isNonNegative(value.possible) &&
    isNonNegative(value.percent) &&
    value.percent <= 100
  );
}

export function isOsceSession(value: unknown): value is OsceSession {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.stationId === "string" &&
    typeof value.completedAt === "string" &&
    !Number.isNaN(Date.parse(value.completedAt)) &&
    isNonNegative(value.elapsedMs) &&
    value.elapsedMs <= STATION_MS &&
    Array.isArray(value.checkedItemIds) &&
    value.checkedItemIds.every((id) => typeof id === "string") &&
    isNonNegative(value.earned) &&
    isNonNegative(value.possible) &&
    value.earned <= value.possible &&
    isNonNegative(value.percent) &&
    value.percent <= 100 &&
    Array.isArray(value.byDomain) &&
    value.byDomain.every(isDomainScore)
  );
}

/** Parses stored JSON; anything that is not a valid session is dropped. Newest first. */
export function parseHistory(raw: string | null): OsceSession[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(isOsceSession)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
    .slice(0, HISTORY_LIMIT);
}

/** Adds a session at the front and keeps the newest HISTORY_LIMIT. */
export function addSession(history: readonly OsceSession[], session: OsceSession): OsceSession[] {
  if (!isOsceSession(session)) throw new Error("Refusing to save an invalid OSCE session.");
  return [session, ...history.filter((entry) => entry.id !== session.id)].slice(0, HISTORY_LIMIT);
}

export function buildExport(sessions: readonly OsceSession[], now: Date): OsceExport {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    sessions: [...sessions],
  };
}

export function exportFileName(now: Date): string {
  return `medos-osce-sessions-${now.toISOString().slice(0, 10)}.json`;
}

export interface HistoryStore {
  read(): OsceSession[];
  /** False when the browser refused to store the history. */
  write(sessions: readonly OsceSession[]): boolean;
}

/** A store over localStorage that never throws (private mode, quota, disabled storage). */
export function localHistoryStore(
  storage: Pick<Storage, "getItem" | "setItem"> | null,
): HistoryStore {
  return {
    read() {
      try {
        return parseHistory(storage?.getItem(HISTORY_KEY) ?? null);
      } catch {
        return [];
      }
    },
    write(sessions) {
      try {
        if (!storage) return false;
        storage.setItem(HISTORY_KEY, JSON.stringify(sessions));
        return true;
      } catch {
        return false;
      }
    },
  };
}
