// @vitest-environment node
import type { DeckSummary, Flashcard } from "@medos/database";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";

import {
  type DeckReader,
  apkgCards,
  apkgDeckName,
  apkgFilename,
  apkgResponse,
} from "./apkg-response";

/* The per-deck Anki package download: signed-in owner only, private, an .apkg zip. */

const NOW = new Date("2026-12-29T08:00:00Z");

const summary: DeckSummary = {
  deck: { id: "d1", name: "Week 4 · Autonomic::drugs" } as DeckSummary["deck"],
  course: {
    id: "c1",
    slug: "pharmacology",
    name: "Pharmacology I",
    shortName: "Pharm",
    colorToken: null,
  },
  lecture: { id: "l1", number: 2, title: "Adrenergic receptors", weekNumber: 4 },
  total: 2,
  due: 0,
  fresh: 2,
};

const card = (id: string, extra: Partial<Flashcard> = {}) =>
  ({
    id,
    front: "Beta-1?\nDE: Beta-1?",
    back: "Gs",
    origin: "manual",
    deletedAt: null,
    ...extra,
  }) as Flashcard;

function reader(cards: Flashcard[], found = true): DeckReader {
  return {
    flashcards: {
      decks: { get: async (id) => (found && id === "d1" ? summary : null) },
      cards: { list: async () => cards },
    },
  };
}

describe("apkg download", () => {
  it("needs a session", async () => {
    const response = await apkgResponse(null, "d1", NOW);
    expect(response.status).toBe(401);
  });

  it("answers 404 for a deck that is not the user's", async () => {
    const response = await apkgResponse(reader([], false), "d1", NOW);
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("sends the deck as a private .apkg attachment", async () => {
    const response = await apkgResponse(reader([card("a"), card("b")]), "d1", NOW);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Content-Disposition")).toContain(
      'filename="medos-pharm-week-4-autonomic-drugs-2026-12-29.apkg"',
    );
    const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
    expect(Object.keys(files).sort()).toEqual(["collection.anki2", "media"]);
    expect(strFromU8(files.media!)).toBe("{}");
  });
});

describe("apkg deck mapping", () => {
  it("names the deck MedOS::course::deck without stray level separators", () => {
    expect(apkgDeckName(summary)).toBe("MedOS::Pharmacology I::Week 4 · Autonomic:drugs");
  });

  it("tags and sources cards from the lecture, leaving deleted cards out", () => {
    const cards = apkgCards(summary, [
      card("a", { origin: "study-guide" }),
      card("b", { deletedAt: new Date() }),
    ]);
    expect(cards).toEqual([
      {
        id: "a",
        front: "Beta-1?\nDE: Beta-1?",
        back: "Gs",
        tags: ["MedOS::pharmacology::week-4::lecture-2", "MedOS::from-study-guide"],
        source: "Pharmacology I · Week 4 · Lecture 2: Adrenergic receptors",
      },
    ]);
  });

  it("uses the course alone for a course deck", () => {
    const [mapped] = apkgCards({ ...summary, lecture: null }, [card("a")]);
    expect(mapped).toMatchObject({ tags: ["MedOS::pharmacology"], source: "Pharmacology I" });
    expect(apkgFilename(summary, NOW)).toMatch(/\.apkg$/);
  });
});
