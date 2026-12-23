import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { rateFlashcard, undoFlashcardRating } from "@/features/flashcards/actions";
import type { ReviewCard } from "@/features/flashcards/review-runner";

import { KeyboardReviewRunner } from "./keyboard-review-runner";

vi.mock("@/features/flashcards/actions", () => ({
  rateFlashcard: vi.fn(),
  undoFlashcardRating: vi.fn(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

/* Invented cards: structure only. */
const intervals = { again: "1 min", hard: "6 min", good: "10 min", easy: "4 d" };
const cards: ReviewCard[] = [
  { id: "c1", front: "Front one", back: "Back one", intervals, source: null },
  { id: "c2", front: "Front two", back: "Back two", intervals, source: null },
];
const later = () => new Date(Date.now() + 4 * 86_400_000).toISOString();

type RateResult = Awaited<ReturnType<typeof rateFlashcard>>;
type UndoResult = Awaited<ReturnType<typeof undoFlashcardRating>>;

function renderRunner() {
  const user = userEvent.setup();
  render(
    <KeyboardReviewRunner
      cards={cards}
      doneHref="/flashcards"
      standardHref="/flashcards/pharmacology/review"
    />,
  );
  return user;
}

describe("KeyboardReviewRunner", () => {
  let review = 0;
  beforeEach(() => {
    review = 0;
    vi.mocked(rateFlashcard).mockReset();
    vi.mocked(undoFlashcardRating).mockReset();
    vi.mocked(rateFlashcard).mockImplementation(async () => {
      review += 1;
      return {
        ok: true,
        value: { due: later(), state: "review", intervals, reviewId: `r${review}` },
      } satisfies RateResult;
    });
    vi.mocked(undoFlashcardRating).mockResolvedValue({
      ok: true,
      value: { cardId: "c1", state: "new" },
    } satisfies UndoResult);
  });

  it("flips with Space and rates with 1–4, moving focus with the session", async () => {
    const user = renderRunner();
    expect(screen.getByRole("heading", { name: "Card 1 of 2" })).toBeInTheDocument();

    await user.keyboard(" ");
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Answer: Back one"));
    // Number keys do nothing until the answer shows.
    await user.keyboard("3");
    await waitFor(() =>
      expect(rateFlashcard).toHaveBeenCalledWith(
        expect.objectContaining({ cardId: "c1", rating: "good" }),
      ),
    );
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Front two"));
    expect(screen.getByRole("status")).toHaveTextContent("Rated Good.");
    expect(rateFlashcard).toHaveBeenCalledTimes(1);
  });

  it("ignores rating keys before the answer shows", async () => {
    const user = renderRunner();
    await user.keyboard("4");
    expect(rateFlashcard).not.toHaveBeenCalled();
  });

  it("undoes the last rating with U, bringing the card back with its answer", async () => {
    const user = renderRunner();
    await user.keyboard(" ");
    await user.keyboard("1");
    await waitFor(() => expect(screen.getByText("Front two")).toBeInTheDocument());

    await user.keyboard("u");
    await waitFor(() => expect(undoFlashcardRating).toHaveBeenCalledWith({ reviewId: "r1" }));
    await waitFor(() => expect(screen.getByText("Front one")).toBeInTheDocument());
    expect(screen.getByText("Back one")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Rating undone");
    expect(screen.getByText(/0 reviewed · 2 to go/)).toBeInTheDocument();
  });

  it("undoes with Ctrl+Z too, and says when there is nothing to undo", async () => {
    const user = renderRunner();
    await user.keyboard("{Control>}z{/Control}");
    expect(undoFlashcardRating).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("There is no rating to undo.");

    await user.keyboard(" ");
    await user.keyboard("2");
    await waitFor(() => expect(screen.getByText("Front two")).toBeInTheDocument());
    await user.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(undoFlashcardRating).toHaveBeenCalledWith({ reviewId: "r1" }));
  });

  it("shows the server's reason when a rating cannot be undone, and keeps the session", async () => {
    vi.mocked(undoFlashcardRating).mockResolvedValue({
      ok: false,
      error: "Ratings can be undone for one hour.",
    });
    const user = renderRunner();
    await user.keyboard(" ");
    await user.keyboard("3");
    await waitFor(() => expect(screen.getByText("Front two")).toBeInTheDocument());
    await user.keyboard("u");
    expect(await screen.findByRole("alert")).toHaveTextContent("one hour");
    expect(screen.getByText("Front two")).toBeInTheDocument();
  });

  it("flags with F and lists flagged cards at the end", async () => {
    const user = renderRunner();
    await user.keyboard("f");
    expect(screen.getByRole("button", { name: "Flagged" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Card 1 of 2, flagged" })).toBeInTheDocument();
    await user.keyboard(" ");
    await user.keyboard("4");
    await waitFor(() => expect(screen.getByText("Front two")).toBeInTheDocument());
    await user.keyboard(" ");
    await user.keyboard("3");

    expect(await screen.findByRole("heading", { name: "Done for now" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Flagged this session" })).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Front one");
  });

  it("opens the shortcut help with ? and closes it with Escape, ignoring keys while open", async () => {
    const user = renderRunner();
    await user.keyboard("?");
    const dialog = await screen.findByRole("dialog", { name: "Review shortcuts" });
    expect(dialog).toHaveTextContent("Undo the last rating");

    await user.keyboard(" ");
    expect(screen.queryByText("Back one")).not.toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.keyboard(" ");
    await waitFor(() => expect(screen.getByText("Back one")).toBeInTheDocument());
  });

  it("works with the on-screen buttons and links back to the standard mode", async () => {
    const user = renderRunner();
    await user.click(screen.getByRole("button", { name: "Show answer" }));
    await user.click(screen.getByRole("button", { name: /Good/ }));
    await waitFor(() => expect(screen.getByText("Front two")).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(screen.getByText("Front one")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Standard mode" })).toHaveAttribute(
      "href",
      "/flashcards/pharmacology/review",
    );
  });

  it("does not take keys typed into a field", async () => {
    const user = userEvent.setup();
    render(
      <>
        <input aria-label="Notes" />
        <KeyboardReviewRunner cards={cards} doneHref="/flashcards" standardHref="/x" />
      </>,
    );
    await user.click(screen.getByLabelText("Notes"));
    await user.keyboard(" f?");
    expect(screen.queryByText("Back one")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Notes")).toHaveValue(" f?");
  });
});
