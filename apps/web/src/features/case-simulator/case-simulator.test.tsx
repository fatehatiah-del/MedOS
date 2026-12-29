import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { CaseSimulator } from "./case-simulator";
import { SIM_CASES } from "./cases";
import { stepById } from "./engine";
import { SIM_RESULTS_KEY } from "./storage";
import type { SimCase } from "./types";

const dka = SIM_CASES[0]!;
const meningitis = SIM_CASES.find((item) => item.id === "sim-meningitis-student")!;

afterEach(() => {
  window.localStorage.clear();
});

type User = ReturnType<typeof userEvent.setup>;

/** Answers every step of a case with its best options through the UI. */
async function playBest(user: User, simCase: SimCase) {
  let step = stepById(simCase, simCase.start);
  while (step) {
    const best = [...step.options]
      .filter((option) => option.points > 0 && !option.next)
      .sort((a, b) => b.points - a.points)
      .slice(0, step.select === "single" ? 1 : (step.maxPicks ?? step.options.length));
    for (const option of best) {
      const role = step.select === "single" ? "radio" : "checkbox";
      await user.click(screen.getByRole(role, { name: option.text.en }));
    }
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    expect(screen.getByText("Best answer")).toBeInTheDocument();
    const last = step.next === null;
    await user.click(screen.getByRole("button", { name: last ? "See results" : "Continue" }));
    step = step.next ? stepById(simCase, step.next) : undefined;
  }
}

describe("CaseSimulator", () => {
  it("lists the six cases and opens the first with its provenance and VERIFY warning", () => {
    render(<CaseSimulator language="en" />);
    const nav = screen.getByRole("navigation", { name: "Cases" });
    expect(within(nav).getAllByRole("button")).toHaveLength(6);
    expect(screen.getByRole("heading", { name: dka.title.en })).toBeInTheDocument();
    expect(screen.getByText(/written by Claude/)).toBeInTheDocument();
    expect(screen.getByTitle("Unverified clinical content")).toHaveTextContent("VERIFY");
    const stages = screen.getByRole("list", { name: "Case stages" });
    expect(within(stages).getAllByRole("listitem")).toHaveLength(7);
    expect(within(stages).getByText("Presenting complaint")).toHaveAttribute(
      "aria-current",
      "step",
    );
  });

  it("keeps Check disabled until an answer is chosen, then scores and explains the step", async () => {
    const user = userEvent.setup();
    render(<CaseSimulator language="en" />);
    const check = screen.getByRole("button", { name: "Check answer" });
    expect(check).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: /ABCDE assessment/ }));
    await user.click(check);
    expect(screen.getByText("Best answer")).toBeInTheDocument();
    expect(screen.getByText("3/3 points")).toBeInTheDocument();
    expect(screen.getByText(/Teaching point/)).toBeInTheDocument();
    expect(screen.getAllByRole("radio")[0]).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(/Which three history points matter most/)).toBeInTheDocument();
  });

  it("stops extra picks once the step's limit is reached", async () => {
    const user = userEvent.setup();
    render(<CaseSimulator language="en" />);
    await user.click(screen.getByRole("radio", { name: /ABCDE assessment/ }));
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const boxes = screen.getAllByRole("checkbox");
    for (const box of boxes.slice(0, 3)) await user.click(box);
    expect(boxes[3]).toBeDisabled();
    expect(boxes[4]).toBeDisabled();
    await user.click(boxes[0]!);
    expect(boxes[3]).toBeEnabled();
  });

  it("branches after a harmful choice and shows what happened", async () => {
    const user = userEvent.setup();
    render(<CaseSimulator language="en" />);
    await user.click(screen.getByRole("button", { name: new RegExp(meningitis.title.en) }));
    await user.click(screen.getByRole("radio", { name: /CT head and a lumbar puncture first/ }));
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    expect(screen.getByText("Missed")).toBeInTheDocument();
    expect(screen.getByText(/Could harm the patient/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(/Ninety minutes later/)).toBeInTheDocument();
  });

  it("finishes a case with full marks, saves the result and can restart", async () => {
    const user = userEvent.setup();
    render(<CaseSimulator language="en" />);
    await playBest(user, dka);
    expect(screen.getByRole("heading", { name: "Case complete" })).toBeInTheDocument();
    expect(screen.getByText("Score: 100%")).toBeInTheDocument();
    expect(screen.getByText("Harmful choices: 0")).toBeInTheDocument();
    expect(screen.getByText(dka.finalDiagnosis.en)).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Cases" });
    expect(within(nav).getByText("100%")).toBeInTheDocument();
    const saved = JSON.parse(window.localStorage.getItem(SIM_RESULTS_KEY) ?? "{}");
    expect(saved[dka.id]).toMatchObject({ lastPercent: 100, bestPercent: 100, attempts: 1 });

    await user.click(screen.getByRole("button", { name: "Restart case" }));
    expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
  }, 20_000);

  it("shows the case and its controls in German", () => {
    render(<CaseSimulator language="de" />);
    expect(screen.getByRole("navigation", { name: "Fälle" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: dka.title.de })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Antwort prüfen" })).toBeInTheDocument();
    expect(screen.getByText(/nicht muttersprachlich geprüft/)).toBeInTheDocument();
    expect(screen.getByText("Vorstellungsgrund")).toBeInTheDocument();
  });
});
