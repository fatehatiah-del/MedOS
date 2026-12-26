import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DdxTrainer } from "./ddx-trainer";
import { VIGNETTES } from "./ddx-vignettes";

const first = VIGNETTES[0]!;

async function answerPerfectly(user: ReturnType<typeof userEvent.setup>) {
  for (const finding of first.findings.filter((item) => item.redFlag)) {
    await user.click(screen.getByRole("checkbox", { name: finding.text.en }));
  }
  const selects = screen.getAllByRole("combobox");
  for (const [position, diagnosisId] of first.topThree.entries()) {
    await user.selectOptions(selects[position]!, diagnosisId);
  }
  const best = first.workup.find((option) => option.id === first.firstLineWorkupId)!;
  await user.click(screen.getByRole("radio", { name: new RegExp(best.name.en.slice(0, 15)) }));
}

describe("DdxTrainer", () => {
  it("lists all twelve cases and opens the first one", () => {
    render(<DdxTrainer language="en" />);
    const nav = screen.getByRole("navigation", { name: "Cases" });
    expect(within(nav).getAllByRole("button")).toHaveLength(12);
    expect(screen.getByRole("heading", { name: first.title.en })).toBeInTheDocument();
    expect(screen.getByText(/written by Claude/)).toBeInTheDocument();
  });

  it("keeps the check button disabled until the answer is complete", async () => {
    const user = userEvent.setup();
    render(<DdxTrainer language="en" />);
    const check = screen.getByRole("button", { name: "Check my reasoning" });
    expect(check).toBeDisabled();
    await answerPerfectly(user);
    expect(check).toBeEnabled();
  });

  it("marks a perfect answer 100 % and shows pearls and sources", async () => {
    const user = userEvent.setup();
    render(<DdxTrainer language="en" />);
    await answerPerfectly(user);
    await user.click(screen.getByRole("button", { name: "Check my reasoning" }));

    expect(screen.getByText("Overall: 100%")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Clinical pearls" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Overview of Acute Coronary Syndromes/ }),
    ).toHaveAttribute("href", expect.stringMatching(/^https:\/\//));
    expect(screen.getAllByText("VERIFY").length).toBeGreaterThan(0);
    // The case nav shows the score.
    const nav = screen.getByRole("navigation", { name: "Cases" });
    expect(within(nav).getByText("100%")).toBeInTheDocument();
    // Inputs are locked after marking.
    expect(screen.getAllByRole("checkbox")[0]).toBeDisabled();
  });

  it("warns when a must-not-miss diagnosis is left out", async () => {
    const user = userEvent.setup();
    render(<DdxTrainer language="en" />);
    const selects = screen.getAllByRole("combobox");
    await user.selectOptions(selects[0]!, "acs");
    await user.selectOptions(selects[1]!, "pericarditis");
    await user.selectOptions(selects[2]!, "gord");
    await user.click(screen.getByRole("radio", { name: /Exercise ECG/ }));
    await user.click(screen.getByRole("button", { name: "Check my reasoning" }));

    expect(screen.getByText(/Must-not-miss diagnosis left out/)).toHaveTextContent(
      /Acute aortic dissection, Pulmonary embolism/,
    );
    expect(screen.getByText(/Your choice/)).toBeInTheDocument();
  });

  it("does not offer the same diagnosis in two slots", async () => {
    const user = userEvent.setup();
    render(<DdxTrainer language="en" />);
    const selects = screen.getAllByRole("combobox");
    await user.selectOptions(selects[0]!, "acs");
    const option = within(selects[1]!).getByRole("option", { name: "Acute coronary syndrome" });
    expect(option).toBeDisabled();
  });

  it("resets with Try again and moves on with Next case", async () => {
    const user = userEvent.setup();
    render(<DdxTrainer language="en" />);
    await answerPerfectly(user);
    await user.click(screen.getByRole("button", { name: "Check my reasoning" }));
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("button", { name: "Check my reasoning" })).toBeDisabled();

    await answerPerfectly(user);
    await user.click(screen.getByRole("button", { name: "Check my reasoning" }));
    await user.click(screen.getByRole("button", { name: "Next case" }));
    expect(screen.getByRole("heading", { name: VIGNETTES[1]!.title.en })).toBeInTheDocument();
  });

  it("shows German text and the translation note in German", () => {
    render(<DdxTrainer language="de" />);
    expect(screen.getByRole("heading", { name: first.title.de })).toBeInTheDocument();
    expect(screen.getByText(/Übersetzung von Claude/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Überlegung prüfen" })).toBeDisabled();
  });
});
