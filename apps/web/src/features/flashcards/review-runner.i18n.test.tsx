import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { localeStore } from "@/i18n/locale";

import { ReviewRunner } from "./review-runner";

vi.mock("./actions", () => ({
  rateFlashcard: vi.fn(async () => ({
    ok: true,
    value: {
      due: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      state: "review",
      intervals: { again: "10 min", hard: "1 d", good: "3 d", easy: "8 d" },
    },
  })),
}));

const card = {
  id: "00000000-0000-4000-8000-000000000001",
  front: "Drug of choice?",
  back: "Answer text",
  intervals: { again: "1 min", hard: "6 min", good: "10 min", easy: "5 d" },
  source: null,
};

afterEach(() => act(() => localeStore.set("en")));

describe("flashcard review in German", () => {
  it("shows the review controls in the chosen language, never the card text", async () => {
    act(() => localeStore.set("de"));
    const user = userEvent.setup();
    render(<ReviewRunner cards={[card]} doneHref="/flashcards" />);

    expect(screen.getByText("0 wiederholt · 1 offen")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Antwort zeigen" }));
    // Study material stays as written.
    expect(screen.getByText("Answer text")).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Wie gut hast du dich erinnert?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Gut/ }));

    expect(await screen.findByRole("heading", { name: "Für jetzt fertig" })).toBeInTheDocument();
    expect(screen.getByText(/Du hast 1 Karte wiederholt/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Zurück zu den Decks" })).toHaveAttribute(
      "href",
      "/flashcards",
    );
  });

  it("keeps English by default", () => {
    render(<ReviewRunner cards={[card]} doneHref="/flashcards" />);
    expect(screen.getByRole("button", { name: "Show answer" })).toBeInTheDocument();
    expect(
      screen.getByText("Keys: Space to show the answer, then 1–4 to rate."),
    ).toBeInTheDocument();
  });
});
