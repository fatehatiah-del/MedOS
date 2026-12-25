"use client";

import { Badge, Button, EmptyState, Notice } from "@medos/ui";
import { History } from "lucide-react";
import { useId, useMemo, useState, useSyncExternalStore } from "react";

import { downloadTextFile, fileSlug } from "@/lib/download-file";

import { currentDeckState, restoreDeckSnapshotBatch } from "./actions";
import { parseHistory, rawHistory, removeVersion, saveVersion, subscribeHistory } from "./history";
import {
  type DeckSnapshot,
  type SnapshotCard,
  type SnapshotDeck,
  type SnapshotDiff,
  createSnapshot,
  diffSnapshot,
  readSnapshotText,
  restoreBatches,
  verifySnapshot,
} from "./snapshot";

/*
 * Versioned snapshots of one deck: take one (kept on this device and
 * downloadable as JSON), import a snapshot file, preview what a restore
 * would change, and restore only the chosen cards. Before a restore that
 * rewrites cards, the deck as it is is kept as a new version, so a restore
 * can itself be undone.
 */

interface DeckStateLike {
  fingerprint: string;
  cards: SnapshotCard[];
}

export interface SnapshotPanelProps {
  deck: SnapshotDeck;
  /** Injected in tests. */
  actions?: {
    current: (deckId: string) => Promise<DeckStateLike | null>;
    restore: typeof restoreDeckSnapshotBatch;
  };
  now?: () => Date;
}

const defaultActions = { current: currentDeckState, restore: restoreDeckSnapshotBatch };

interface Preview {
  label: string;
  snapshot: DeckSnapshot;
  state: DeckStateLike;
  diff: SnapshotDiff;
  restore: Set<string>;
  recreate: Set<string>;
}

type Message = { tone: "neutral" | "danger"; text: string } | null;

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const cardLine = (card: { front: string }) =>
  card.front.length > 120 ? `${card.front.slice(0, 117)}…` : card.front;

function download(snapshot: DeckSnapshot, version: number | null) {
  const name = `${fileSlug(snapshot.deck.name)}${version ? `-v${version}` : ""}.medos-snapshot.json`;
  downloadTextFile(name, `${JSON.stringify(snapshot, null, 2)}\n`, "application/json");
}

export function SnapshotPanel({
  deck,
  actions = defaultActions,
  now = () => new Date(),
}: SnapshotPanelProps) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const inputId = useId();

  const raw = useSyncExternalStore(
    subscribeHistory,
    () => rawHistory(deck.id),
    () => null,
  );
  const versions = useMemo(() => parseHistory(raw), [raw]);

  async function work(task: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await task();
    } catch {
      setMessage({ tone: "danger", text: "Something went wrong. Nothing was changed." });
    } finally {
      setBusy(false);
    }
  }

  async function freshState(): Promise<DeckStateLike | null> {
    const state = await actions.current(deck.id);
    if (!state) setMessage({ tone: "danger", text: "This deck could not be found." });
    return state;
  }

  /** Keeps the deck as it is now as a new version. */
  async function keepCurrent(
    state: DeckStateLike,
  ): Promise<{ snapshot: DeckSnapshot; version: number | null }> {
    const snapshot = await createSnapshot({ deck, cards: state.cards, createdAt: now() });
    const version = saveVersion(deck.id, snapshot);
    return { snapshot, version };
  }

  const takeSnapshot = () =>
    work(async () => {
      const state = await freshState();
      if (!state) return;
      const { snapshot, version } = await keepCurrent(state);
      if (version === null) {
        download(snapshot, null);
        setMessage({
          tone: "neutral",
          text: "This browser's storage is full, so the snapshot was downloaded as a file instead.",
        });
      } else {
        setMessage({
          tone: "neutral",
          text: `Saved version ${version} with ${snapshot.cards.length} ${snapshot.cards.length === 1 ? "card" : "cards"}.`,
        });
      }
    });

  async function showPreview(snapshot: DeckSnapshot, label: string) {
    if (!(await verifySnapshot(snapshot))) {
      setMessage({
        tone: "danger",
        text: "This version's checksum does not match, so it cannot be restored.",
      });
      return;
    }
    const state = await freshState();
    if (!state) return;
    const diff = diffSnapshot(state.cards, snapshot);
    setPreview({
      label,
      snapshot,
      state,
      diff,
      restore: new Set(diff.changed.map((entry) => entry.id)),
      recreate: new Set(diff.missing.map((card) => card.id)),
    });
  }

  const openPreview = (snapshot: DeckSnapshot, label: string) =>
    work(() => showPreview(snapshot, label));

  const importFile = (file: File) =>
    work(async () => {
      const result = await readSnapshotText(await file.text());
      if (!result.ok) {
        setMessage({ tone: "danger", text: result.error });
        return;
      }
      await showPreview(result.snapshot, `the file ${file.name}`);
    });

  const restore = (current: Preview) =>
    work(async () => {
      const changed = current.diff.changed
        .filter((entry) => current.restore.has(entry.id))
        .map((entry) => entry.snapshot);
      const missing = current.diff.missing.filter((card) => current.recreate.has(card.id));
      let backup = "";
      if (changed.length > 0) {
        const kept = await keepCurrent(current.state);
        backup =
          kept.version === null
            ? " The deck as it was was downloaded as a file first."
            : ` The deck as it was is kept as version ${kept.version}.`;
        if (kept.version === null) download(kept.snapshot, null);
      }
      let fingerprint = current.state.fingerprint;
      let updated = 0;
      let created = 0;
      for (const batch of restoreBatches(changed, missing)) {
        const result = await actions.restore({
          deckId: deck.id,
          expectedFingerprint: fingerprint,
          ...batch,
        });
        if (!result.ok) {
          const done =
            updated + created > 0 ? ` ${updated + created} cards were restored before this.` : "";
          setMessage({ tone: "danger", text: `${result.error}${done}` });
          setPreview(null);
          return;
        }
        fingerprint = result.value.fingerprint;
        updated += result.value.updated;
        created += result.value.created;
      }
      setPreview(null);
      setMessage({
        tone: "neutral",
        text: `Restored from ${current.label}: ${updated} ${updated === 1 ? "card" : "cards"} rewritten, ${created} added.${backup}`,
      });
    });

  const toggle = (kind: "restore" | "recreate", id: string, on: boolean) =>
    setPreview((current) => {
      if (!current) return current;
      const next = new Set(current[kind]);
      if (on) next.add(id);
      else next.delete(id);
      return { ...current, [kind]: next };
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <Button variant="primary" onClick={takeSnapshot} disabled={busy}>
          Take a snapshot
        </Button>
        <div className="space-y-1">
          <label htmlFor={inputId} className="block text-sm font-medium text-fg">
            Restore from a snapshot file
          </label>
          <input
            id={inputId}
            type="file"
            accept="application/json,.json"
            disabled={busy}
            className="block text-sm text-fg-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-fg"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void importFile(file);
            }}
          />
        </div>
      </div>

      {message ? (
        <div role={message.tone === "danger" ? "alert" : "status"}>
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      ) : null}

      {preview ? (
        <PreviewView
          preview={preview}
          busy={busy}
          deckId={deck.id}
          onToggle={toggle}
          onCancel={() => setPreview(null)}
          onRestore={() => restore(preview)}
        />
      ) : null}

      {versions.length === 0 ? (
        <EmptyState
          size="compact"
          icon={<History />}
          title="No versions on this device"
          description="Take a snapshot before a big edit, so you can compare and restore the cards later."
        />
      ) : (
        <ul
          className="divide-y divide-border rounded-xl border border-border bg-surface"
          aria-label="Versions"
        >
          {versions.map(({ version, snapshot }) => (
            <li
              key={version}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="space-y-0.5">
                <p className="text-[14.5px] font-medium text-fg">
                  Version {version}{" "}
                  <span className="font-normal text-fg-muted">
                    · {DATE.format(new Date(snapshot.createdAt))} · {snapshot.cards.length}{" "}
                    {snapshot.cards.length === 1 ? "card" : "cards"}
                  </span>
                </p>
                <p className="font-mono text-[11.5px] text-fg-subtle" title={snapshot.checksum}>
                  {snapshot.checksum.slice(0, 19)}…
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => openPreview(snapshot, `version ${version}`)}
                  aria-label={`Compare and restore version ${version}`}
                >
                  Compare and restore
                </Button>
                <Button
                  size="sm"
                  onClick={() => download(snapshot, version)}
                  aria-label={`Download version ${version}`}
                >
                  Download
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  aria-label={`Delete version ${version}`}
                  onClick={() => {
                    if (window.confirm(`Delete version ${version} from this device?`)) {
                      removeVersion(deck.id, version);
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PreviewView({
  preview,
  busy,
  deckId,
  onToggle,
  onCancel,
  onRestore,
}: {
  preview: Preview;
  busy: boolean;
  deckId: string;
  onToggle: (kind: "restore" | "recreate", id: string, on: boolean) => void;
  onCancel: () => void;
  onRestore: () => void;
}) {
  const { diff, snapshot } = preview;
  const chosen = preview.restore.size + preview.recreate.size;
  const nothing = diff.changed.length === 0 && diff.missing.length === 0;
  return (
    <section
      aria-labelledby="snapshot-preview"
      className="space-y-4 rounded-xl border border-border bg-surface p-5"
    >
      <div className="space-y-1">
        <h3 id="snapshot-preview" className="text-[15px] font-semibold text-fg">
          Restore from {preview.label}?
        </h3>
        <p className="text-[13px] text-fg-muted">
          Taken {DATE.format(new Date(snapshot.createdAt))}. Checksum verified.
        </p>
      </div>
      {snapshot.deck.id !== deckId ? (
        <Notice tone="warning">
          This snapshot was taken from another deck ({snapshot.deck.name}). Its cards will be added
          to this deck as new cards.
        </Notice>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="outline">{diff.changed.length} changed</Badge>
        <Badge tone="outline">{diff.missing.length} not in the deck</Badge>
        <Badge tone="outline">{diff.added.length} new since, kept</Badge>
        <Badge tone="outline">{diff.unchanged} unchanged</Badge>
      </div>
      {nothing ? <p className="text-sm text-fg">The deck already matches this snapshot.</p> : null}

      {diff.changed.length > 0 ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-fg">
            Put back the snapshot&apos;s text
          </legend>
          {diff.changed.map((entry) => (
            <label
              key={entry.id}
              className="flex items-start gap-3 rounded-lg border border-border p-3"
            >
              <input
                type="checkbox"
                className="mt-1 size-4 accent-[var(--accent)]"
                checked={preview.restore.has(entry.id)}
                onChange={(event) => onToggle("restore", entry.id, event.target.checked)}
              />
              <span className="grid min-w-0 gap-1 text-[13.5px] sm:grid-cols-2 sm:gap-4">
                <span className="min-w-0">
                  <span className="block text-[12px] text-fg-subtle">Now</span>
                  <span className="whitespace-pre-wrap text-fg">{entry.current.front}</span>
                  <span className="block whitespace-pre-wrap text-fg-muted">
                    {entry.current.back}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] text-fg-subtle">In the snapshot</span>
                  <span className="whitespace-pre-wrap text-fg">{entry.snapshot.front}</span>
                  <span className="block whitespace-pre-wrap text-fg-muted">
                    {entry.snapshot.back}
                  </span>
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}

      {diff.missing.length > 0 ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-fg">Add back as new cards</legend>
          <p className="text-[12.5px] text-fg-subtle">
            These start with a fresh review schedule; their old history stays where it was.
          </p>
          {diff.missing.map((card) => (
            <label key={card.id} className="flex items-start gap-3 text-[13.5px] text-fg">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[var(--accent)]"
                checked={preview.recreate.has(card.id)}
                onChange={(event) => onToggle("recreate", card.id, event.target.checked)}
              />
              <span className="min-w-0">{cardLine(card)}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      {diff.added.length > 0 ? (
        <p className="text-[13px] text-fg-muted">
          {diff.added.length} {diff.added.length === 1 ? "card was" : "cards were"} added after this
          snapshot. A restore never deletes cards, so they stay.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={onRestore} disabled={busy || chosen === 0}>
          Restore {chosen} {chosen === 1 ? "card" : "cards"}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
