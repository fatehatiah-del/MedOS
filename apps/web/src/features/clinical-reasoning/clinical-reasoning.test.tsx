import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ClinicalReasoning } from "./clinical-reasoning";
import { isReasoningTool } from "./tools";

describe("ClinicalReasoning", () => {
  it("switches between the tools", async () => {
    const user = userEvent.setup();
    render(<ClinicalReasoning />);
    expect(screen.getByRole("button", { name: "Check my reasoning" })).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "OSCE station timer and grader" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Check my reasoning", hidden: true }),
    ).not.toBeVisible();
  });

  it("opens the tool named in the address and switches both tools to German", async () => {
    const user = userEvent.setup();
    render(<ClinicalReasoning initialTool="osce" />);
    expect(screen.getByRole("button", { name: "Start" })).toBeVisible();
    await user.click(screen.getByRole("radio", { name: "Deutsch" }));
    expect(
      screen.getByRole("tab", { name: "OSCE-Stationstimer und Bewertung" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nur zum Lernen/)).toBeInTheDocument();
  });

  it("opens the branching case simulator tab", async () => {
    const user = userEvent.setup();
    render(<ClinicalReasoning />);
    await user.click(screen.getByRole("tab", { name: "Branching case simulator" }));
    expect(screen.getByRole("button", { name: "Check answer" })).toBeVisible();
    await user.click(screen.getByRole("radio", { name: "Deutsch" }));
    expect(screen.getByRole("tab", { name: "Verzweigter Fallsimulator" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Antwort prüfen" })).toBeVisible();
  });

  it("recognises only the three tool names", () => {
    expect(isReasoningTool("ddx")).toBe(true);
    expect(isReasoningTool("osce")).toBe(true);
    expect(isReasoningTool("simulator")).toBe(true);
    expect(isReasoningTool("calculators")).toBe(false);
    expect(isReasoningTool(undefined)).toBe(false);
  });
});
