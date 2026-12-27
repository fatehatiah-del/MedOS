/*
 * Deck snapshots: a versioned JSON copy of one deck's cards, with a SHA-256
 * checksum over its canonical form so a damaged or edited file is caught
 * before anything is restored. Snapshots cover card text only; scheduling and
 * review history stay on the server and are never rewritten by a restore.
 *
 * This module runs in the browser and on the server, so it uses Web Crypto
 * and hand-written validation (no zod in the client bundle).
 */

export const SNAPSHOT_FORMAT = "medos-deck-snapshot";
export const SNAPSHOT_VERSION = 1;
/** Matches the database's limit on each side of a card. */
export const MAX_SIDE = 5000;
export const MAX_SNAPSHOT_CARDS = 5000;
export const MAX_SNAPSHOT_BYTES = 30_000_000;

export interface SnapshotCard {
  id: string;
  front: string;
  back: string;
}

export interface SnapshotDeck {
  id: string;
  name: string;
  /** The course's slug. */
  course: string;
}

export interface DeckSnapshot {
  format: typeof SNAPSHOT_FORMAT;
  version: typeof SNAPSHOT_VERSION;
  createdAt: string;
  deck: SnapshotDeck;
  cards: SnapshotCard[];
  /** "sha256-" and the hex digest of the canonical JSON of everything else. */
  checksum: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHECKSUM = /^sha256-[0-9a-f]{64}$/;

/** The text as the server stores it: Unix line endings, trimmed. */
export const cleanSide = (value: string) => value.replace(/\r\n/g, "\n").trim();

/** JSON with object keys sorted at every level, so equal data always hashes equally. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function sha256(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"));
  return `sha256-${hex.join("")}`;
}

function body(snapshot: Omit<DeckSnapshot, "checksum">) {
  const { format, version, createdAt, deck, cards } = snapshot;
  return { format, version, createdAt, deck, cards };
}

export async function createSnapshot(input: {
  deck: SnapshotDeck;
  cards: readonly SnapshotCard[];
  createdAt: Date;
}): Promise<DeckSnapshot> {
  const unsigned: Omit<DeckSnapshot, "checksum"> = {
    format: SNAPSHOT_FORMAT,
    version: SNAPSHOT_VERSION,
    createdAt: input.createdAt.toISOString(),
    deck: { id: input.deck.id, name: input.deck.name, course: input.deck.course },
    cards: input.cards.map(({ id, front, back }) => ({ id, front, back })),
  };
  return { ...unsigned, checksum: await sha256(canonicalJson(body(unsigned))) };
}

/**
 * A fingerprint of the deck as it is now: the cards' ids and text, in id
 * order. A restore names the fingerprint it was previewed against, and is
 * refused if the deck has changed since.
 */
export async function deckFingerprint(cards: readonly SnapshotCard[]): Promise<string> {
  const sorted = cards
    .map(({ id, front, back }) => ({ id, front: cleanSide(front), back: cleanSide(back) }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return sha256(canonicalJson(sorted));
}

export type SnapshotResult = { ok: true; snapshot: DeckSnapshot } | { ok: false; error: string };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length <= max;

/** Checks the shape of a snapshot (not yet its checksum). */
export function parseSnapshot(value: unknown): SnapshotResult {
  const fail = (error: string): SnapshotResult => ({ ok: false, error });
  if (!isObject(value) || value.format !== SNAPSHOT_FORMAT) {
    return fail("This is not a MedOS deck snapshot.");
  }
  if (value.version !== SNAPSHOT_VERSION) {
    return fail(`This MedOS reads deck snapshots of version ${SNAPSHOT_VERSION}.`);
  }
  if (!isText(value.createdAt, 40) || Number.isNaN(Date.parse(value.createdAt))) {
    return fail("The snapshot has no valid date.");
  }
  const deck = value.deck;
  if (
    !isObject(deck) ||
    !isText(deck.id, 36) ||
    !UUID.test(deck.id) ||
    !isText(deck.name, 200) ||
    !isText(deck.course, 200)
  ) {
    return fail("The snapshot does not describe its deck.");
  }
  if (!Array.isArray(value.cards) || value.cards.length > MAX_SNAPSHOT_CARDS) {
    return fail(`A snapshot holds a list of at most ${MAX_SNAPSHOT_CARDS} cards.`);
  }
  const ids = new Set<string>();
  const cards: SnapshotCard[] = [];
  for (const [index, card] of value.cards.entries()) {
    if (
      !isObject(card) ||
      !isText(card.id, 36) ||
      !UUID.test(card.id) ||
      !isText(card.front, MAX_SIDE) ||
      !isText(card.back, MAX_SIDE) ||
      cleanSide(card.front).length === 0 ||
      cleanSide(card.back).length === 0
    ) {
      return fail(`Card ${index + 1} in the snapshot is not valid.`);
    }
    if (ids.has(card.id)) return fail(`Card ${index + 1} appears twice in the snapshot.`);
    ids.add(card.id);
    cards.push({ id: card.id, front: card.front, back: card.back });
  }
  if (!isText(value.checksum, 80) || !CHECKSUM.test(value.checksum)) {
    return fail("The snapshot has no checksum.");
  }
  return {
    ok: true,
    snapshot: {
      format: SNAPSHOT_FORMAT,
      version: SNAPSHOT_VERSION,
      createdAt: value.createdAt,
      deck: { id: deck.id, name: deck.name, course: deck.course },
      cards,
      checksum: value.checksum,
    },
  };
}

export async function verifySnapshot(snapshot: DeckSnapshot): Promise<boolean> {
  return (await sha256(canonicalJson(body(snapshot)))) === snapshot.checksum;
}

/** Reads a snapshot file: JSON, shape, then checksum. */
export async function readSnapshotText(text: string): Promise<SnapshotResult> {
  if (text.length > MAX_SNAPSHOT_BYTES) return { ok: false, error: "The file is too large." };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "The file is not valid JSON." };
  }
  const parsed = parseSnapshot(json);
  if (!parsed.ok) return parsed;
  if (!(await verifySnapshot(parsed.snapshot))) {
    return {
      ok: false,
      error: "The checksum does not match: the file was changed or damaged after it was saved.",
    };
  }
  return parsed;
}

export interface SnapshotDiff {
  /** Cards in both, whose text differs. Restoring puts the snapshot's text back. */
  changed: { id: string; current: SnapshotCard; snapshot: SnapshotCard }[];
  /**
   * Cards in the snapshot that are no longer in the deck (by id, or by text for
   * a card an earlier restore added back). Restoring adds them as new cards.
   */
  missing: SnapshotCard[];
  /** Cards in the deck that the snapshot does not have. A restore never removes them. */
  added: SnapshotCard[];
  unchanged: number;
}

export function diffSnapshot(
  current: readonly SnapshotCard[],
  snapshot: Pick<DeckSnapshot, "cards">,
): SnapshotDiff {
  const now = new Map(current.map((card) => [card.id, card]));
  const then = new Set(snapshot.cards.map((card) => card.id));
  const textKey = (card: SnapshotCard) => `${cleanSide(card.front)}\u0000${cleanSide(card.back)}`;
  // Cards the snapshot does not know, by text: a card added back by an earlier
  // restore has a new id but the same text, and must not be added twice.
  const unknownByText = new Map<string, SnapshotCard[]>();
  for (const card of current) {
    if (then.has(card.id)) continue;
    const list = unknownByText.get(textKey(card)) ?? [];
    list.push(card);
    unknownByText.set(textKey(card), list);
  }
  const matched = new Set<string>();
  const diff: SnapshotDiff = { changed: [], missing: [], added: [], unchanged: 0 };
  for (const card of snapshot.cards) {
    const live = now.get(card.id);
    if (!live) {
      const twin = unknownByText.get(textKey(card))?.find((entry) => !matched.has(entry.id));
      if (twin) {
        matched.add(twin.id);
        diff.unchanged += 1;
      } else diff.missing.push(card);
    } else if (textKey(live) !== textKey(card)) {
      diff.changed.push({ id: card.id, current: live, snapshot: card });
    } else diff.unchanged += 1;
  }
  diff.added = current.filter((card) => !then.has(card.id) && !matched.has(card.id));
  return diff;
}

/** What a restore will write, in batches small enough for one request each. */
export interface RestoreBatch {
  restore: SnapshotCard[];
  recreate: { front: string; back: string }[];
}

export function restoreBatches(
  restore: readonly SnapshotCard[],
  recreate: readonly SnapshotCard[],
  maxChars = 300_000,
  maxCards = 200,
): RestoreBatch[] {
  const batches: RestoreBatch[] = [];
  let batch: RestoreBatch = { restore: [], recreate: [] };
  let chars = 0;
  const push = (card: SnapshotCard, into: "restore" | "recreate") => {
    const size = card.front.length + card.back.length + 64;
    const count = batch.restore.length + batch.recreate.length;
    if (count > 0 && (count >= maxCards || chars + size > maxChars)) {
      batches.push(batch);
      batch = { restore: [], recreate: [] };
      chars = 0;
    }
    if (into === "restore") batch.restore.push(card);
    else batch.recreate.push({ front: card.front, back: card.back });
    chars += size;
  };
  restore.forEach((card) => push(card, "restore"));
  recreate.forEach((card) => push(card, "recreate"));
  if (batch.restore.length + batch.recreate.length > 0) batches.push(batch);
  return batches;
}
