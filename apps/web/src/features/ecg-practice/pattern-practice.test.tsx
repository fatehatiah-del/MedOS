import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { HISTORY_KEY } from "./history-store";
import { PatternPractice } from "./pattern-practice";

describe("PatternPractice", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows a pattern's drawing and sourced features, and switches pattern", async () => {
    const user = userEvent.setup();
    render(<PatternPractice />);
    expect(screen.getByRole("img", { name: "Normal sinus rhythm" })).toBeInTheDocument();
    expect(screen.getByText(/Regular rhythm at 60–100 bpm/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Source: Normal Sinus Rhythm/ })[0]).toHaveAttribute(
      "href",
      "https://litfl.com/normal-sinus-rhythm-ecg-library/",
    );

    await user.click(screen.getByRole("button", { name: /Mobitz II$/ }));
    expect(
      screen.getByRole("img", { name: "Second-degree AV block, Mobitz II" }),
    ).toBeInTheDocument();
    expect(screen.getByText("[VERIFY]")).toBeInTheDocument();
  });

  it("switches to German and labels the translation as Claude's", async () => {
    const user = userEvent.setup();
    render(<PatternPractice />);
    await user.click(screen.getByRole("radio", { name: "Deutsch" }));
    expect(screen.getByRole("img", { name: "Normaler Sinusrhythmus" })).toBeInTheDocument();
    expect(screen.getByText(/Claudes eigene Übersetzung/)).toBeInTheDocument();
    expect(window.localStorage.getItem("medos.pattern-practice.language")).toBe("de");
    // The preference lives on in the module for this session; switch back for the next tests.
    await user.click(screen.getByRole("radio", { name: "English" }));
  });

  it("runs a 10-question quiz without revealing the answer, and saves the score", async () => {
    const user = userEvent.setup();
    render(<PatternPractice />);
    await user.click(screen.getByRole("tab", { name: "Quiz" }));
    await user.click(screen.getByRole("button", { name: "Start a 10-question quiz" }));

    let correct = 0;
    for (let i = 0; i < 10; i++) {
      // The drawing's accessible name must not be the answer.
      expect(screen.getByRole("img", { name: "Which pattern is this?" })).toBeInTheDocument();
      const group = screen.getByRole("group", { name: "Which pattern is this?" });
      const options = within(group).getAllByRole("button");
      expect(options).toHaveLength(4);
      // Answer the first option, whatever it is.
      await user.click(options[0]!);
      const status = screen.getByRole("status");
      if (within(status).queryByText("Correct")) correct += 1;
      else expect(within(status).getByText(/Not quite: this is/)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: i === 9 ? "See result" : "Next" }));
    }

    expect(screen.getByText(new RegExp(`^${correct} / 10`))).toBeInTheDocument();
    const saved = JSON.parse(window.localStorage.getItem(HISTORY_KEY)!);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ set: "ecg", total: 10, correct });
  });

  it("shows the systematic reading checklist with ticks", async () => {
    const user = userEvent.setup();
    render(<PatternPractice />);
    await user.click(screen.getByRole("tab", { name: "Systematic reading" }));
    const rate = screen.getByRole("checkbox", { name: "1. Rate" });
    await user.click(rate);
    expect(rate).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "9. QT interval" })).toBeInTheDocument();
  });
});
