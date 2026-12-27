import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { EXAMPLE_DECK } from "./deck-schema";
import { ImportCheckPanel } from "./import-check-panel";

describe("ImportCheckPanel", () => {
  it("checks the example and previews it", async () => {
    const user = userEvent.setup();
    render(<ImportCheckPanel />);
    await user.click(screen.getByRole("button", { name: "Insert example" }));
    await user.click(screen.getByRole("button", { name: "Check file" }));
    expect(screen.getByText("Ready to import")).toBeInTheDocument();
    expect(screen.getByText("Preview: what an import would add")).toBeInTheDocument();
    expect(screen.getByText(/1 flashcard, 1 multiple-choice question/)).toBeInTheDocument();
    expect(screen.getByText(/B\. Second option \(answer\)/)).toBeInTheDocument();
  });

  it("lists an error with its line, column, path and the line itself", async () => {
    render(<ImportCheckPanel />);
    const bad = JSON.stringify({ ...EXAMPLE_DECK, version: 2 }, null, 2);
    fireEvent.change(screen.getByLabelText("Or paste the contents of the file"), {
      target: { value: bad },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check file" }));
    expect(screen.getByText("1 error")).toBeInTheDocument();
    expect(screen.getByText("line 3, column 14")).toBeInTheDocument();
    expect(screen.getByText(/must be 1, but is 2/)).toBeInTheDocument();
    expect(screen.getByText(/"version": 2,/, { selector: "pre" })).toBeInTheDocument();
    expect(screen.queryByText("Preview: what an import would add")).not.toBeInTheDocument();
  });

  it("reads a chosen file in the browser", async () => {
    const user = userEvent.setup();
    render(<ImportCheckPanel />);
    const file = new File(['{"format": "medos-deck",'], "deck.json", { type: "application/json" });
    await user.upload(screen.getByLabelText("Choose a .json file"), file);
    expect(await screen.findByText("deck.json")).toBeInTheDocument();
    expect(screen.getByText(/ends inside an object/)).toBeInTheDocument();
  });

  it("disables checking until there is text", () => {
    render(<ImportCheckPanel />);
    expect(screen.getByRole("button", { name: "Check file" })).toBeDisabled();
  });
});
