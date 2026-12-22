import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { rateFlashcard } from "./actions";
import { type ReviewCard, ReviewRunner } from "./review-runner";

vi.mock("./actions", () => ({ rateFlashcard: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const intervals = { again: "1m", hard: "6m", good: "10m", easy: "4d" };
const cards: ReviewCard[] = [
  { id: "c1", front: "First line of TB treatment?", back: "RIPE", intervals, source: null },
  { id: "c2", front: "Antidote for heparin?", back: "Protamine", intervals, source: null },
];

const later = () => new Date(Date.now() + 4 * 24 * 60 * 60_000).toISOString();

describe("ReviewRunner", () => {
  beforeEach(() => {
    vi.mocked(rateFlashcard).mockResolvedValue({
      ok: true,
      value: { due: later(), intervals },
    } as Awaited<ReturnType<typeof rateFlashcard>>);
  });

  it("moves focus to the answer when it is shown", async () => {
    const user = userEvent.setup();
    render(<ReviewRunner cards={cards} doneHref="/flashcards" />);

    await user.click(screen.getByRole("button", { name: "Show answer" }));

    await waitFor(() => expect(document.activeElement).toHaveTextContent("Answer: RIPE"));
    expect(screen.getByRole("group", { name: "Rate your recall" })).toBeInTheDocument();
  });

  it("runs a whole session from the keyboard, keeping focus on the card", async () => {
    const user = userEvent.setup();
    render(<ReviewRunner cards={cards} doneHref="/flashcards" />);
    expect(screen.getByRole("heading", { name: "Card 1 of 2" })).toBeInTheDocument();

    await user.keyboard(" ");
    await waitFor(() => expect(document.activeElement).toHaveTextContent("RIPE"));

    await user.keyboard("3");
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Antidote for heparin?"));
    expect(rateFlashcard).toHaveBeenCalledWith(
      expect.objectContaining({ cardId: "c1", rating: "good" }),
    );
    expect(screen.getByRole("heading", { name: "Card 2 of 2" })).toBeInTheDocument();
    expect(document.activeElement).not.toBe(document.body);

    await user.keyboard("{Enter}");
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Protamine"));
    await user.keyboard("4");

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Done for now" })),
    );
    expect(screen.getByText(/You reviewed 2 cards/)).toBeInTheDocument();
  });

  it("keeps the card and reports the error when a rating is not saved", async () => {
    vi.mocked(rateFlashcard).mockResolvedValueOnce({
      ok: false,
      error: "Could not save the rating.",
    } as Awaited<ReturnType<typeof rateFlashcard>>);
    const user = userEvent.setup();
    render(<ReviewRunner cards={cards} doneHref="/flashcards" />);

    await user.keyboard(" ");
    await user.keyboard("1");

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the rating.");
    expect(screen.getByRole("heading", { name: "Card 1 of 2" })).toBeInTheDocument();
  });

  it("hides the keyboard hint on touch screens", () => {
    render(<ReviewRunner cards={cards} doneHref="/flashcards" />);
    expect(screen.getByText(/Keys: Space/)).toHaveClass("pointer-coarse:hidden");
  });
});
