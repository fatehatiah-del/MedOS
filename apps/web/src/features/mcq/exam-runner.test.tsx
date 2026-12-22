import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { finishMcqSession, saveMcqAnswer } from "./actions";
import { ExamClock, ExamRunner } from "./exam-runner";
import type * as QuestionModule from "./question";
import type { ClientQuestion } from "./views";

vi.mock("./actions", () => ({ saveMcqAnswer: vi.fn(), finishMcqSession: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/features/ai/actions", () => ({ requestAI: vi.fn() }));

// Counts renders of the question so the test can see what a clock tick re-renders.
const stemRenders = vi.hoisted(() => ({ count: 0 }));
vi.mock("./question", async (importOriginal) => {
  const actual = await importOriginal<typeof QuestionModule>();
  return {
    ...actual,
    QuestionStem: (props: Parameters<typeof actual.QuestionStem>[0]) => {
      stemRenders.count += 1;
      return actual.QuestionStem(props);
    },
  };
});

const text = (value: string) => [{ type: "text" as const, text: value }];
const questions: ClientQuestion[] = Array.from({ length: 20 }, (_, index) => ({
  key: `q${index + 1}`,
  number: index + 1,
  stem: text(`Stem ${index + 1}`),
  options: ["A", "B", "C", "D"].map((label) => ({ label, text: text(`Option ${label}`) })),
  topic: null,
  questionType: null,
  image: null,
}));

const START = new Date("2026-12-22T10:00:00Z");

describe("ExamRunner timer", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval", "setTimeout"] });
    vi.setSystemTime(START);
    stemRenders.count = 0;
    vi.mocked(saveMcqAnswer).mockResolvedValue({ ok: true, value: { expired: false } });
    vi.mocked(finishMcqSession).mockResolvedValue({ ok: true, value: undefined });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("re-renders only the clock, not the question, on each tick", () => {
    render(
      <ExamRunner
        sessionId="s1"
        resourceId="r1"
        modeLabel="Exam"
        questions={questions}
        draft={{ answers: {}, flagged: [], timeMs: {} }}
        startedAt={START.toISOString()}
        timeLimitSeconds={30 * 60}
        serverNow={START.toISOString()}
      />,
    );
    expect(screen.getByRole("timer")).toHaveTextContent("30:00");
    const afterMount = stemRenders.count;

    // One tick at a time, so React commits each one.
    for (let second = 0; second < 10; second += 1) {
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
    }

    expect(screen.getByRole("timer")).toHaveTextContent("29:50");
    // Before the clock had its own state, these 10 ticks rendered the question 20 times.
    expect(stemRenders.count - afterMount).toBe(0);
  });
});

describe("ExamClock", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(START);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("corrects for the server's clock, announces the last minute and expires at zero", () => {
    const onExpire = vi.fn();
    const onAnnounce = vi.fn();
    // The server is 30 s ahead of the browser, so only 90 s of the 2 minutes remain.
    render(
      <ExamClock
        startedAt={START.toISOString()}
        timeLimitSeconds={120}
        serverNow={new Date(START.getTime() + 30_000).toISOString()}
        onExpire={onExpire}
        onAnnounce={onAnnounce}
      />,
    );
    expect(screen.getByRole("timer")).toHaveTextContent("Time left: 1:30");

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(onAnnounce).toHaveBeenCalledWith("One minute left.");
    expect(screen.getByRole("timer")).toHaveClass("text-danger");
    expect(onExpire).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(onExpire).toHaveBeenCalled();
    expect(screen.getByRole("timer")).toHaveTextContent("0:00");
  });
});
