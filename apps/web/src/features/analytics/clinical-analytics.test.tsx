import { studyAnalytics } from "@medos/study-engine";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ClinicalAnalytics } from "./clinical-analytics";

/* Invented activity: structure only. */
const NOW = new Date("2026-12-23T10:00:00Z");
const ZONE = "Europe/Berlin";
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

describe("ClinicalAnalytics", () => {
  it("shows empty measures as no data, never as zero", () => {
    render(
      <ClinicalAnalytics
        analytics={studyAnalytics(
          { cardReviews: [], mcqAnswers: [], topics: [], cardDues: [] },
          NOW,
          { timeZone: ZONE },
        )}
        scopeLabel="all courses"
      />,
    );
    expect(screen.getAllByText("No data yet")).toHaveLength(5);
    expect(screen.getByText(/No reviewed cards fall due in the next 14 days/)).toBeInTheDocument();
    expect(screen.getByText(/No MCQ answers with a topic yet/)).toBeInTheDocument();
  });

  it("shows accuracy, streak, the forecast and mastery bands with their evidence", () => {
    const analytics = studyAnalytics(
      {
        cardReviews: [
          { at: hoursAgo(1), success: true },
          { at: hoursAgo(2), success: false },
          { at: hoursAgo(30), success: true },
        ],
        mcqAnswers: [{ at: hoursAgo(3), success: true }],
        topics: [
          { topic: "Heart failure", answered: 10, correct: 5 },
          { topic: "Antiarrhythmic drugs", answered: 12, correct: 11 },
          { topic: "Pharmacokinetics", answered: 2, correct: 2 },
        ],
        cardDues: [hoursAgo(1), new Date("2026-12-24T09:00:00Z"), new Date("2026-12-24T10:00:00Z")],
      },
      NOW,
      { timeZone: ZONE },
    );
    render(<ClinicalAnalytics analytics={analytics} scopeLabel="Pharmacology I" />);

    expect(screen.getAllByText("67%")).toHaveLength(2);
    expect(screen.getAllByText("2 of 3 reviews not rated Again")).toHaveLength(2);
    expect(screen.getByText("2 days")).toBeInTheDocument();

    const forecast = screen.getByRole("list", { name: "Cards due each day, Pharmacology I" });
    const days = within(forecast).getAllByRole("listitem");
    expect(days).toHaveLength(14);
    expect(days[0]).toHaveTextContent("Today: 1 card");
    expect(days[1]).toHaveTextContent("Thursday, 24 December: 2 cards");
    expect(
      screen.getByText(/3 cards due over the next 14 days, 1 of them already due/),
    ).toBeInTheDocument();

    const table = screen.getByRole("table", { name: /MCQ results by organ system/ });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      "Cardiovascular2273%Developing",
      "Heart failure1050%Weak",
      "Antiarrhythmic drugs1292%Secure",
      "General and unclassified2100%Too few answers",
      "Pharmacokinetics2100%Too few answers",
    ]);
  });
});
