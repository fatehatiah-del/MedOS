import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as DownloadFile from "@/lib/download-file";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readHistory } from "./history";
import { RESTORE_MESSAGES } from "./logic";
import { type SnapshotCard, createSnapshot, deckFingerprint } from "./snapshot";
import { SnapshotPanel } from "./snapshot-panel";

// The real Server Functions need a signed-in request; the panel gets a fake deck instead.
vi.mock("./actions", () => ({ currentDeckState: vi.fn(), restoreDeckSnapshotBatch: vi.fn() }));
const download = vi.hoisted(() => vi.fn());
vi.mock("@/lib/download-file", async (original) => ({
  ...(await original<typeof DownloadFile>()),
  downloadTextFile: download,
}));

const deck = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Renal deck",
  course: "pharmacology",
};
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** A deck on a pretend server, with the same conflict rule as the real one. */
function fakeServer(initial: SnapshotCard[]) {
  let cards = initial.map((card) => ({ ...card }));
  let next = 100;
  return {
    get cards() {
      return cards;
    },
    set cards(value: SnapshotCard[]) {
      cards = value;
    },
    actions: {
      current: vi.fn(async () => ({ fingerprint: await deckFingerprint(cards), cards })),
      restore: vi.fn(async (input: unknown) => {
        const { expectedFingerprint, restore, recreate } = input as {
          expectedFingerprint: string;
          restore: SnapshotCard[];
          recreate: { front: string; back: string }[];
        };
        if ((await deckFingerprint(cards)) !== expectedFingerprint) {
          return { ok: false as const, error: RESTORE_MESSAGES.stale };
        }
        cards = cards.map((card) => restore.find((entry) => entry.id === card.id) ?? card);
        for (const text of recreate) cards = [...cards, { id: id((next += 1)), ...text }];
        return {
          ok: true as const,
          value: {
            updated: restore.length,
            created: recreate.length,
            fingerprint: await deckFingerprint(cards),
          },
        };
      }),
    },
  };
}

const now = () => new Date("2026-12-25T09:00:00Z");

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  download.mockReset();
});

function upload(text: string, name = "deck.medos-snapshot.json") {
  fireEvent.change(screen.getByLabelText("Restore from a snapshot file"), {
    target: { files: [new File([text], name, { type: "application/json" })] },
  });
}

describe("deck snapshots", () => {
  it("take a version, compare it with the edited deck and restore the chosen cards", async () => {
    const user = userEvent.setup();
    const server = fakeServer([
      { id: id(1), front: "Front one", back: "Back one" },
      { id: id(2), front: "Front two", back: "Back two" },
    ]);
    render(<SnapshotPanel deck={deck} actions={server.actions} now={now} />);
    expect(screen.getByText("No versions on this device")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Take a snapshot" }));
    expect(await screen.findByText("Saved version 1 with 2 cards.")).toBeInTheDocument();
    const versions = screen.getByRole("list", { name: "Versions" });
    expect(within(versions).getByText(/Version 1/)).toBeInTheDocument();

    // The deck is edited after the snapshot.
    server.cards = [
      { id: id(1), front: "Front one, edited", back: "Back one" },
      { id: id(3), front: "Front three", back: "Back three" },
    ];

    await user.click(screen.getByRole("button", { name: "Compare and restore version 1" }));
    expect(
      await screen.findByRole("heading", { name: "Restore from version 1?" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 changed")).toBeInTheDocument();
    expect(screen.getByText("1 not in the deck")).toBeInTheDocument();
    expect(screen.getByText("1 new since, kept")).toBeInTheDocument();
    expect(screen.getByText("Front one, edited")).toBeInTheDocument();

    // Leave the edited card alone; only bring back the deleted one.
    const changed = screen.getByRole("group", { name: "Put back the snapshot's text" });
    await user.click(within(changed).getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Restore 1 card" }));
    expect(
      await screen.findByText("Restored from version 1: 0 cards rewritten, 1 added."),
    ).toBeInTheDocument();
    expect(server.cards.map((card) => card.front)).toEqual([
      "Front one, edited",
      "Front three",
      "Front two",
    ]);

    // Now restore the edit too: the deck as it was is kept first.
    await user.click(screen.getByRole("button", { name: "Compare and restore version 1" }));
    await user.click(await screen.findByRole("button", { name: "Restore 1 card" }));
    expect(
      await screen.findByText(
        "Restored from version 1: 1 card rewritten, 0 added. The deck as it was is kept as version 2.",
      ),
    ).toBeInTheDocument();
    expect(server.cards[0]?.front).toBe("Front one");
    expect(readHistory(deck.id)[0]?.snapshot.cards[0]?.front).toBe("Front one, edited");
  });

  it("refuse a restore when the deck changed after the preview", async () => {
    const user = userEvent.setup();
    const server = fakeServer([{ id: id(1), front: "A", back: "B" }]);
    render(<SnapshotPanel deck={deck} actions={server.actions} now={now} />);
    await user.click(screen.getByRole("button", { name: "Take a snapshot" }));
    await screen.findByText(/Saved version 1/);
    server.cards = [];
    await user.click(screen.getByRole("button", { name: "Compare and restore version 1" }));
    await screen.findByRole("button", { name: "Restore 1 card" });
    server.cards = [{ id: id(9), front: "Added on another device", back: "B" }];
    await user.click(screen.getByRole("button", { name: "Restore 1 card" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(RESTORE_MESSAGES.stale);
    expect(server.cards).toHaveLength(1);
  });

  it("check imported files and warn about snapshots of another deck", async () => {
    const server = fakeServer([]);
    render(<SnapshotPanel deck={deck} actions={server.actions} now={now} />);
    const other = await createSnapshot({
      deck: { ...deck, id: "22222222-2222-4222-8222-222222222222", name: "Other deck" },
      cards: [{ id: id(5), front: "Other front", back: "Other back" }],
      createdAt: now(),
    });

    upload(JSON.stringify({ ...other, cards: [{ ...other.cards[0], front: "Tampered" }] }));
    expect(await screen.findByRole("alert")).toHaveTextContent("checksum does not match");

    upload(JSON.stringify(other), "other.json");
    expect(
      await screen.findByRole("heading", { name: "Restore from the file other.json?" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/taken from another deck \(Other deck\)/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Restore 1 card" }));
    expect(await screen.findByText(/0 cards rewritten, 1 added\./)).toBeInTheDocument();
    expect(server.cards.map((card) => card.front)).toEqual(["Other front"]);
  });

  it("download a version as JSON", async () => {
    const user = userEvent.setup();
    const server = fakeServer([{ id: id(1), front: "A", back: "B" }]);
    render(<SnapshotPanel deck={deck} actions={server.actions} now={now} />);
    await user.click(screen.getByRole("button", { name: "Take a snapshot" }));
    await user.click(await screen.findByRole("button", { name: "Download version 1" }));
    const [name, text, type] = download.mock.calls[0] ?? [];
    expect(name).toBe("renal-deck-v1.medos-snapshot.json");
    expect(type).toBe("application/json");
    expect(JSON.parse(text as string)).toMatchObject({ format: "medos-deck-snapshot", deck });
  });
});
