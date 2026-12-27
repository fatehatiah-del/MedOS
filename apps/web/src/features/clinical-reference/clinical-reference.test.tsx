import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { ClinicalReference } from "./clinical-reference";
import { OWN_TERMS_KEY } from "./logic";

/*
 * The drawer as the user meets it: opened from the button or with Alt+L,
 * searched as they type, closed with Escape, and their own terms kept in
 * this browser.
 */

beforeEach(() => {
  window.localStorage.clear();
});

const dialog = () => screen.queryByRole("dialog", { name: "Clinical reference" });

describe("ClinicalReference", () => {
  it("opens with Alt+L and closes with Escape", async () => {
    render(<ClinicalReference />);
    expect(dialog()).toBeNull();
    act(() => {
      fireEvent.keyDown(document.body, { key: "l", code: "KeyL", altKey: true });
    });
    expect(dialog()).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(dialog()).toBeNull();
  });

  it("does not open while the user types in a field on the page", () => {
    render(
      <>
        <input aria-label="Notes" />
        <ClinicalReference />
      </>,
    );
    const notes = screen.getByRole("textbox", { name: "Notes" });
    act(() => {
      fireEvent.keyDown(notes, { key: "@", code: "KeyL", altKey: true });
    });
    expect(dialog()).toBeNull();
  });

  it("searches lab values and shows both units and the source", async () => {
    const user = userEvent.setup();
    render(<ClinicalReference />);
    await user.click(screen.getByRole("button", { name: /reference/i }));
    await user.type(screen.getByRole("searchbox", { name: "Search lab values" }), "potassium");
    const row = screen.getByRole("rowheader", { name: /Potassium/ }).closest("tr")!;
    expect(within(row).getByText("3.5–5.0 mEq/L")).toBeInTheDocument();
    expect(within(row).getByText("3.5–5.0 mmol/L")).toBeInTheDocument();
    expect(screen.getByText(/National Board of Medical Examiners/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the sheet" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^https:\/\/nbme\.org\//),
    );
  });

  it("searches the glossary in German and adds, keeps and removes the user's own term", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ClinicalReference />);
    await user.click(screen.getByRole("button", { name: /reference/i }));
    await user.click(screen.getByRole("tab", { name: /Glossary/ }));
    await user.type(screen.getByRole("searchbox", { name: "Search the glossary" }), "übelkeit");
    expect(screen.getByText("nausea")).toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox", { name: "Search the glossary" }));
    await user.type(screen.getByRole("textbox", { name: "German" }), "die Visite");
    await user.type(screen.getByRole("textbox", { name: "English" }), "ward round");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByText("ward round")).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(OWN_TERMS_KEY)!)).toEqual([
      expect.objectContaining({ de: "die Visite", en: "ward round" }),
    ]);

    // Adding the same pair again is refused.
    await user.type(screen.getByRole("textbox", { name: "German" }), "die Visite");
    await user.type(screen.getByRole("textbox", { name: "English" }), "ward round");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByRole("alert")).toHaveTextContent("already in the glossary");

    // The term survives reopening.
    unmount();
    render(<ClinicalReference />);
    await user.click(screen.getByRole("button", { name: /reference/i }));
    await user.click(screen.getByRole("tab", { name: /Glossary/ }));
    await user.click(screen.getByRole("button", { name: "Remove your term die Visite" }));
    expect(screen.queryByText("ward round")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(OWN_TERMS_KEY)!)).toEqual([]);
  });
});
