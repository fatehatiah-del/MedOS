import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { CalculatorWorkbench } from "./workbench";

/*
 * The workbench end to end in the DOM: choose a calculator, fill in the form
 * and read the result, red flags, working and sources, in English and German.
 */

describe("CalculatorWorkbench", () => {
  it("opens on the first calculator with a valid default result", () => {
    render(<CalculatorWorkbench />);
    expect(screen.getByRole("heading", { name: "Wells score for DVT" })).toBeInTheDocument();
    expect(screen.getByTestId("calculator-value")).toHaveTextContent("0 points");
    expect(screen.getByTestId("calculator-band")).toHaveTextContent("Low probability of DVT");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("scores CURB-65 as boxes are ticked and raises a red flag at 3", async () => {
    const user = userEvent.setup();
    render(<CalculatorWorkbench initialId="curb-65" />);
    await user.click(screen.getByLabelText(/Confusion/));
    await user.click(screen.getByLabelText(/Urea > 7 mmol\/L/));
    expect(screen.getByTestId("calculator-band")).toHaveTextContent("Intermediate risk");
    await user.click(screen.getByLabelText(/^Age ≥ 65/));
    expect(screen.getByTestId("calculator-value")).toHaveTextContent("3 points");
    const alert = screen.getByRole("alert");
    expect(within(alert).getByText(/intensive care assessment/)).toBeInTheDocument();
    expect(screen.getByTestId("calculator-steps")).toHaveTextContent("Total = 3");
    expect(screen.getByRole("link", { name: /Lim WS/ })).toHaveAttribute(
      "href",
      "https://doi.org/10.1136/thorax.58.5.377",
    );
  });

  it("switches the interpretation to German", async () => {
    const user = userEvent.setup();
    render(<CalculatorWorkbench initialId="qsofa" />);
    await user.click(screen.getByLabelText(/^Respiratory rate ≥ 22\/min/));
    await user.click(screen.getByLabelText(/^Systolic BP ≤ 100 mm Hg/));
    await user.click(screen.getByLabelText("Deutsch"));
    expect(screen.getByTestId("calculator-band")).toHaveTextContent("qSOFA positiv");
    expect(screen.getByRole("heading", { name: "qSOFA" })).toBeInTheDocument();
    expect(screen.getByText("Warnhinweise")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Atemfrequenz ≥ 22\/min/)).toBeChecked();
  });

  it("recomputes numeric calculators and explains invalid input", async () => {
    const user = userEvent.setup();
    render(<CalculatorWorkbench initialId="anion-gap" />);
    expect(screen.getByTestId("calculator-value")).toHaveTextContent("12 mEq/L");
    const bicarbonate = screen.getByLabelText(/Bicarbonate/);
    await user.clear(bicarbonate);
    await user.type(bicarbonate, "10");
    expect(screen.getByTestId("calculator-value")).toHaveTextContent("26 mEq/L");
    expect(screen.getByTestId("calculator-band")).toHaveTextContent("Increased anion gap");
    await user.clear(bicarbonate);
    expect(screen.getByRole("note")).toHaveTextContent("Enter a number for Bicarbonate (HCO3).");
  });

  it("keeps each calculator's inputs when switching and resets on request", async () => {
    const user = userEvent.setup();
    render(<CalculatorWorkbench initialId="gcs" />);
    await user.selectOptions(screen.getByLabelText("Motor response"), "1");
    expect(screen.getByTestId("calculator-value")).toHaveTextContent("GCS 10 (E4 V5 M1)");
    await user.click(screen.getByRole("button", { name: "CURB-65" }));
    await user.click(screen.getByRole("button", { name: "Glasgow Coma Scale" }));
    expect(screen.getByTestId("calculator-value")).toHaveTextContent("GCS 10");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByTestId("calculator-value")).toHaveTextContent("GCS 15");
  });

  it("computes the three MELD versions from the form", async () => {
    const user = userEvent.setup();
    render(<CalculatorWorkbench initialId="meld" />);
    const set = async (label: RegExp, value: string) => {
      const input = screen.getByLabelText(label);
      await user.clear(input);
      await user.type(input, value);
    };
    await set(/Total bilirubin/, "2.5");
    await set(/^Creatinine/, "1.2");
    await set(/^Sodium/, "131");
    await set(/^Albumin/, "3.8");
    expect(screen.getByTestId("calculator-band")).toHaveTextContent(
      "MELD 12 · MELD-Na 18 · MELD 3.0 16",
    );
  });
});
