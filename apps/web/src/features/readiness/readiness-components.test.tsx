import { activityHeatmap, readinessOf } from "@medos/study-engine";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ActivityHeatmapView, dayTitle } from "./activity-heatmap";
import { ReadinessBreakdown, ReadinessIndex } from "./readiness-breakdown";

const NOW = new Date("2026-12-16T11:00:00Z");

describe("ActivityHeatmapView", () => {
  it("summarises the activity in words and shades each day", () => {
    const heatmap = activityHeatmap(
      [
        { at: new Date("2026-12-15T09:00:00Z"), kind: "flashcard" },
        { at: new Date("2026-12-15T10:00:00Z"), kind: "mcq" },
        { at: new Date("2026-12-14T09:00:00Z"), kind: "recall" },
      ],
      NOW,
      { weeks: 4, timeZone: "UTC" },
    );
    const { container } = render(<ActivityHeatmapView heatmap={heatmap} />);
    expect(
      screen.getByRole("img", {
        name: "3 graded study events on 2 days in the last 4 weeks; the busiest day had 2.",
      }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('[data-level="4"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-level="2"]')).toHaveLength(1);
    expect(container.querySelector('[title^="Tuesday, 15 December"]')?.getAttribute("title")).toBe(
      "Tuesday, 15 December: 1 flashcard review, 1 MCQ answer",
    );
  });

  it("says so when there is no activity", () => {
    render(
      <ActivityHeatmapView heatmap={activityHeatmap([], NOW, { weeks: 2, timeZone: "UTC" })} />,
    );
    expect(
      screen.getByRole("img", { name: "No study activity in the last 2 weeks." }),
    ).toBeInTheDocument();
  });

  it("titles a future day with its date only", () => {
    expect(
      dayTitle({
        date: "2026-12-20",
        total: 0,
        flashcard: 0,
        mcq: 0,
        recall: 0,
        level: 0,
        future: true,
      }),
    ).toBe("Sunday, 20 December");
  });
});

describe("readiness", () => {
  const input = {
    lectures: 10,
    completedLectures: 6,
    mcqAnswered: 40,
    mcqCorrect: 30,
    reviews30: 0,
    remembered30: 0,
    recallRated: 0,
    recallGoodOrEasy: 0,
    reviewedCards: 20,
    overdueCards: 5,
    activeDays: 7,
    consistencyDays: 14,
  };

  it("shows the index, its band and what it is not", () => {
    render(<ReadinessIndex readiness={readinessOf(input)} />);
    expect(screen.getByText("65")).toBeInTheDocument();
    expect(screen.getByText("Building")).toBeInTheDocument();
    expect(screen.getByText(/not a prediction of an exam result/)).toBeInTheDocument();
  });

  it("explains a missing index instead of showing zero", () => {
    render(
      <ReadinessIndex
        readiness={readinessOf({ ...input, lectures: 0, mcqAnswered: 0, reviewedCards: 0 })}
      />,
    );
    expect(screen.getByText(/Not enough data yet/)).toHaveTextContent("(1 so far)");
  });

  it("lists every component with its evidence, and no bar where data is missing", () => {
    render(<ReadinessBreakdown readiness={readinessOf(input)} />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(4);
    expect(screen.getByRole("progressbar", { name: "MCQ accuracy" })).toHaveAttribute(
      "aria-valuetext",
      "75%: 30 of 40 answers correct",
    );
    expect(screen.getAllByText("Not enough data")).toHaveLength(2);
  });
});
