import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { answerMcqQuestion } from "./actions";
import { LearnRunner } from "./learn-runner";
import type { ClientQuestion, Feedback } from "./views";

vi.mock("./actions", () => ({ answerMcqQuestion: vi.fn(), finishMcqSession: vi.fn() }));
vi.mock("@/features/review/actions", () => ({ setQuestionReviewLater: vi.fn() }));
vi.mock("@/features/ai/actions", () => ({ requestAI: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const text = (value: string) => [{ type: "text" as const, text: value }];
const question = (key: string, stem: string): ClientQuestion => ({
  key,
  number: Number(key.slice(1)),
  stem: text(stem),
  options: ["A", "B", "C", "D"].map((label) => ({ label, text: text(`Option ${label}`) })),
  topic: "Antibiotics",
  questionType: null,
  image: null,
});
const questions = [
  question("q1", "Which drug inhibits cell-wall synthesis?"),
  question("q2", "Next?"),
];

const feedback: Feedback = {
  correct: true,
  correctIndex: 1,
  explanation: text("Beta-lactams bind penicillin-binding proteins."),
  optionExplanations: [null, null, null, null],
  sourceRef: "S12",
  revealImage: null,
};

function renderRunner() {
  return render(
    <LearnRunner
      sessionId="s1"
      resourceId="r1"
      questions={questions}
      answered={{}}
      reviewLater={[]}
      aiConfigured={false}
    />,
  );
}

describe("LearnRunner", () => {
  beforeEach(() => {
    vi.mocked(answerMcqQuestion).mockResolvedValue({
      ok: true,
      value: { selected: 1, feedback },
    } as Awaited<ReturnType<typeof answerMcqQuestion>>);
  });

  it("moves focus to the feedback once the answer is checked", async () => {
    const user = userEvent.setup();
    renderRunner();

    await user.click(screen.getByRole("radio", { name: /Option B/ }));
    expect(screen.getByRole("radio", { name: /Option B/ })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Check answer" }));

    // The options are disabled now; focus must not fall back to the page body.
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Correct: B."));
    expect(document.activeElement).toHaveTextContent("Beta-lactams bind");
    expect(screen.getByRole("radio", { name: /Option B/ })).toBeDisabled();
  });

  it("answers and goes on with the keyboard alone", async () => {
    const user = userEvent.setup();
    renderRunner();
    screen.getByRole("radio", { name: /Option A/ }).focus();

    await user.keyboard("b");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Correct: B."));
    expect(answerMcqQuestion).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: "s1", key: "q1", optionIndex: 1 }),
    );

    // Enter from the feedback goes to the next question, whose heading takes focus.
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Question 2 of 2" })).toHaveFocus(),
    );
  });

  it("hides the keyboard hint on touch screens", () => {
    renderRunner();
    expect(screen.getByText(/Keys: A–D/)).toHaveClass("pointer-coarse:hidden");
  });
});
