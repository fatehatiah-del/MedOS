import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StudyDeck } from "./deck";
import { ExamSimulation, deckUrl } from "./exam-simulation";
import { STORAGE_PREFIX, loadSaved, saveSaved } from "./storage";

// The question components can show an AI action, whose Server Function is not reachable here.
vi.mock("@/features/ai/actions", () => ({ requestAI: vi.fn() }));

/*
 * The exam simulation as the user meets it: the deck loads, an exam is set
 * up, answered, flagged, reviewed in the drawer and submitted; the results
 * break the score down and launch a drill on the weak topic. Progress
 * survives a reload, and time running out submits the exam.
 */

const text = (value: string) => [{ type: "text" as const, text: value }];

/* Invented questions: structure only. Four on "Alpha" (lecture 1), two on "Beta" (lecture 2). */
const questions = [
  ["L1", "Alpha"],
  ["L1", "Alpha"],
  ["L1", "Alpha"],
  ["L1", "Alpha"],
  ["L2", "Beta"],
  ["L2", "Beta"],
] as const;

const deck: StudyDeck = {
  version: 1,
  course: { slug: "pharmacology", name: "Pharmacology I", shortName: "Pharmacology" },
  generatedAt: "2026-12-24T07:00:00.000Z",
  lectures: [
    {
      id: "L1",
      weekNumber: 1,
      number: 1,
      title: "Receptors",
      label: "Week 1 · Lecture 1 · Receptors",
    },
    {
      id: "L2",
      weekNumber: 2,
      number: 1,
      title: "Kinetics",
      label: "Week 2 · Lecture 1 · Kinetics",
    },
  ],
  questions: questions.map(([lectureId, topic], index) => ({
    id: `res-${lectureId}:q${index + 1}`,
    resourceId: `res-${lectureId}`,
    lectureId,
    question: {
      key: `q${index + 1}`,
      number: index + 1,
      stem: text(`Synthetic stem ${index + 1}`),
      options: ["A", "B", "C", "D"].map((label) => ({ label, text: text(`Option ${label}`) })),
      topic,
      questionType: "vignette",
      image: null,
    },
  })),
  answers: Object.fromEntries(
    questions.map(([lectureId], index) => [
      `res-${lectureId}:q${index + 1}`,
      {
        correctIndex: 0,
        explanation: text(`Explanation ${index + 1}`),
        optionExplanations: [null, null, null, null],
        sourceRef: null,
        revealImage: null,
      },
    ]),
  ),
  outdatedQuizzes: 0,
};

const NOW = Date.UTC(2026, 11, 24, 8, 0, 0);
let clock = NOW;
const now = () => clock;
const noShuffle = () => 0.999_999;

function serve(response: () => Promise<Response> | Response) {
  const fetchMock = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  localStorage.clear();
  clock = NOW;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function setUp(count: string) {
  const user = userEvent.setup();
  render(<ExamSimulation courseSlug="pharmacology" now={now} random={noShuffle} />);
  const countField = await screen.findByLabelText("Number of questions");
  await user.clear(countField);
  await user.type(countField, count);
  return user;
}

describe("the exam simulation", () => {
  it("loads the course's deck from its own address", async () => {
    const fetchMock = serve(() => json(deck));
    render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByText("Receptors")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/study-decks/pharmacology",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
    expect(deckUrl("public & global")).toBe("/api/study-decks/public%20%26%20global");
    expect(screen.getByText("6 available.")).toBeInTheDocument();
  });

  it("runs a timed exam: answer, flag, review flagged in the drawer, submit, see the breakdown", async () => {
    serve(() => json(deck));
    const user = await setUp("6");
    await user.click(screen.getByRole("checkbox", { name: /Shuffle/ }));
    await user.click(screen.getByRole("button", { name: /Start exam · 6 questions/ }));

    // 6 questions × 90 s = 9:00 on the clock.
    expect(await screen.findByText(/Question 1 of 6/, { selector: "h2" })).toBeInTheDocument();
    expect(screen.getByTestId("countdown")).toHaveTextContent("9:00");
    expect(screen.queryByText("Explanation 1")).not.toBeInTheDocument();

    // Q1 right (A), Q2 wrong (B) and flagged, Q3 skipped, Q4 wrong, Q5 right, Q6 skipped.
    await user.click(screen.getAllByRole("radio")[0] as HTMLElement);
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.keyboard("b");
    await user.keyboard("f");
    expect(screen.getByRole("button", { name: "Flagged" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: /Question 4, unanswered/ }));
    await user.keyboard("2");
    await user.keyboard("{ArrowRight}");
    await user.keyboard("1");

    // The saved state survives a reload.
    expect(loadSaved("pharmacology").active?.answers).toEqual({
      "res-L1:q1": 0,
      "res-L1:q2": 1,
      "res-L1:q4": 1,
      "res-L2:q5": 0,
    });

    // The flagged-question drawer lists Q2 and jumps to it.
    await user.click(screen.getByRole("button", { name: "Review flagged" }));
    const drawer = await screen.findByRole("dialog", { name: "Review before submitting" });
    expect(within(drawer).getByText("1 flagged · 2 unanswered")).toBeInTheDocument();
    await user.click(within(drawer).getByRole("button", { name: "Unanswered" }));
    expect(within(drawer).getByText("Synthetic stem 6")).toBeInTheDocument();
    await user.click(within(drawer).getByRole("button", { name: "Flagged" }));
    await user.click(within(drawer).getByRole("button", { name: /Question 2/ }));
    expect(await screen.findByText(/Question 2 of 6/, { selector: "h2" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Submit exam" }));
    const confirm = await screen.findByRole("dialog", { name: "Submit the exam?" });
    expect(within(confirm).getByText(/2 questions are unanswered/)).toBeInTheDocument();
    clock = NOW + 125_000;
    await user.click(within(confirm).getByRole("button", { name: "Submit" }));

    // 2 of 6 correct: 33%. Alpha 1/4, Beta 1/2.
    expect(await screen.findByText("33%")).toBeInTheDocument();
    expect(screen.getByText(/2 of 6 correct/)).toBeInTheDocument();
    expect(screen.getByText(/time 2:05/)).toBeInTheDocument();
    const byLecture = screen.getByRole("region", { name: "Score by lecture" });
    expect(within(byLecture).getByText("1 / 4")).toBeInTheDocument();
    expect(within(byLecture).getByText("Week 2 · Lecture 1 · Kinetics")).toBeInTheDocument();
    const byTopic = screen.getByRole("region", { name: "Score by topic" });
    expect(within(byTopic).getByText("25%")).toBeInTheDocument();
    expect(within(byTopic).getByText("50%")).toBeInTheDocument();

    // The review shows the missed questions with the source's explanation.
    expect(screen.getByRole("button", { name: "Missed (4)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Explanation 2")).toBeInTheDocument();
    expect(screen.queryByText("Explanation 1")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Flagged (1)" }));
    expect(screen.getByText("Explanation 2")).toBeInTheDocument();
    expect(screen.queryByText("Explanation 4")).not.toBeInTheDocument();

    expect(loadSaved("pharmacology").history).toEqual([
      expect.objectContaining({ correct: 2, scored: 6, percent: 33 }),
    ]);
  });

  it("launches a drill on the weak topics with the missed questions first", async () => {
    serve(() => json(deck));
    const user = await setUp("6");
    await user.click(screen.getByRole("radio", { name: "Untimed" }));
    await user.click(screen.getByRole("button", { name: /Start exam/ }));
    await screen.findByText(/Question 1 of 6/, { selector: "h2" });
    // Everything right except Q1 and Q2 (Alpha): Alpha 2/4 is weak, Beta 2/2 is not.
    for (const key of ["2", "2", "1", "1", "1", "1"]) {
      await user.keyboard(key);
      await user.keyboard("{ArrowRight}");
    }
    await user.click(screen.getByRole("button", { name: "Submit exam" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Submit" }),
    );

    expect(await screen.findByText("Alpha · 50%")).toBeInTheDocument();
    expect(screen.queryByText(/Beta ·/)).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Drill questions"), "10");
    await user.click(screen.getByRole("button", { name: "Drill weak topics" }));

    // Only Alpha's four questions, the two missed ones first; untimed.
    expect(
      await screen.findByText(/Weak-topic drill · Question 1 of 4/, { selector: "h2" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Untimed")).toBeInTheDocument();
    const drill = loadSaved("pharmacology").active;
    expect(drill?.questionIds.slice(0, 2).sort()).toEqual(["res-L1:q1", "res-L1:q2"]);
    expect(new Set(drill?.questionIds)).toEqual(
      new Set(["res-L1:q1", "res-L1:q2", "res-L1:q3", "res-L1:q4"]),
    );
  });

  it("narrows the exam to chosen lectures", async () => {
    serve(() => json(deck));
    const user = userEvent.setup();
    render(<ExamSimulation courseSlug="pharmacology" now={now} random={noShuffle} />);
    await user.click(await screen.findByRole("checkbox", { name: /Kinetics/ }));
    expect(screen.getByText("2 available.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start exam · 2 questions/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Start exam/ }));
    expect(await screen.findByText("Week 2 · Lecture 1 · Kinetics")).toBeInTheDocument();
  });

  it("refuses an empty exam with a clear message", async () => {
    serve(() => json(deck));
    const user = await setUp("0");
    await user.click(screen.getByRole("button", { name: /Start exam/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose at least one question.");
  });

  it("resumes an exam in progress after a reload", async () => {
    serve(() => json(deck));
    saveSaved("pharmacology", {
      active: {
        id: "saved",
        courseSlug: "pharmacology",
        deckGeneratedAt: deck.generatedAt,
        label: "Exam simulation",
        questionIds: deck.questions.slice(0, 3).map((entry) => entry.id),
        answers: { "res-L1:q1": 2 },
        flagged: ["res-L1:q2"],
        timeMs: {},
        index: 1,
        startedAt: NOW - 60_000,
        deadline: NOW + 210_000,
        status: "in-progress",
        submittedAt: null,
      },
      history: [],
    });
    render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByText(/Question 2 of 3/, { selector: "h2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Flagged" })).toBeInTheDocument();
    expect(screen.getByText("1 of 3 answered · 1 flagged")).toBeInTheDocument();
  });

  it("submits by itself when the time runs out", async () => {
    serve(() => json(deck));
    saveSaved("pharmacology", {
      active: {
        id: "timed",
        courseSlug: "pharmacology",
        deckGeneratedAt: deck.generatedAt,
        label: "Exam simulation",
        questionIds: [deck.questions[0]?.id as string],
        answers: { [deck.questions[0]?.id as string]: 0 },
        flagged: [],
        timeMs: {},
        index: 0,
        startedAt: NOW,
        deadline: NOW + 3_000,
        status: "in-progress",
        submittedAt: null,
      },
      history: [],
    });
    render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByTestId("countdown")).toHaveTextContent("0:03");
    clock = NOW + 3_000; // the next tick (within a second) sees the deadline
    expect(await screen.findByText(/1 of 1 correct/, {}, { timeout: 2_500 })).toBeInTheDocument();
    expect(loadSaved("pharmacology").active).toMatchObject({
      status: "submitted",
      submittedAt: NOW + 3_000,
    });
  });

  it("submits an exam whose time ran out while the page was closed", async () => {
    serve(() => json(deck));
    saveSaved("pharmacology", {
      active: {
        id: "late",
        courseSlug: "pharmacology",
        deckGeneratedAt: deck.generatedAt,
        label: "Exam simulation",
        questionIds: [deck.questions[0]?.id as string],
        answers: {},
        flagged: [],
        timeMs: {},
        index: 0,
        startedAt: NOW - 600_000,
        deadline: NOW - 1,
        status: "in-progress",
        submittedAt: null,
      },
      history: [],
    });
    render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByText(/0 of 1 correct/)).toBeInTheDocument();
    expect(loadSaved("pharmacology").active?.submittedAt).toBe(NOW - 1);
  });

  it("explains when the questions are not saved for offline use yet", async () => {
    serve(() => json({ error: "offline" }, 503));
    render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByText("Not available offline yet")).toBeInTheDocument();
  });

  it("explains a network failure while offline, an ended session and a broken response", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    serve(() => Promise.reject(new TypeError("Failed to fetch")));
    const first = render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByText("Not available offline yet")).toBeInTheDocument();
    first.unmount();
    vi.restoreAllMocks();

    serve(() => json({ error: "Authentication required." }, 401));
    const second = render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    second.unmount();

    serve(() => json({ version: 99 }));
    render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  });

  it("says when a course has no questions yet", async () => {
    serve(() => json({ ...deck, lectures: [], questions: [], answers: {} }));
    render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    expect(await screen.findByText("No questions in this course yet")).toBeInTheDocument();
  });

  it("warns when the device will not keep the exam", async () => {
    serve(() => json(deck));
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    render(<ExamSimulation courseSlug="pharmacology" now={now} />);
    await waitFor(() =>
      expect(screen.getByText(/not letting MedOS save on this device/)).toBeInTheDocument(),
    );
    setItem.mockRestore();
    expect(localStorage.getItem(`${STORAGE_PREFIX}pharmacology`)).toBeNull();
  });
});
