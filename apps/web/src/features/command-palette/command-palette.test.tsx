import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { localeStore } from "@/i18n/locale";

import { CommandPalette } from "./command-palette";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const courses = [{ slug: "pharmacology", shortName: "Pharm I", colorToken: null }];

describe("CommandPalette", () => {
  beforeEach(() => {
    push.mockReset();
    window.localStorage.clear();
    act(() => localeStore.set("en"));
  });
  afterEach(() => {
    act(() => localeStore.set("en"));
    window.localStorage.clear();
  });

  it("opens with Ctrl+K from anywhere and focuses the field", async () => {
    const user = userEvent.setup();
    render(<CommandPalette courses={courses} />);
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.keyboard("{Control>}k{/Control}");
    const dialog = screen.getByRole("dialog", { name: "Command palette" });
    expect(
      within(dialog).getByRole("combobox", { name: "Page, course or search term" }),
    ).toHaveFocus();
    expect(within(dialog).getAllByRole("option").length).toBeGreaterThan(20);
  });

  it("toggles closed with ⌘K and closes with Escape", async () => {
    const user = userEvent.setup();
    render(<CommandPalette courses={courses} />);
    await user.keyboard("{Meta>}k{/Meta}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Meta>}k{/Meta}");
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Open the command palette" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("narrows as you type and opens the selected command with Enter", async () => {
    const user = userEvent.setup();
    render(<CommandPalette courses={courses} />);
    await user.keyboard("{Control>}k{/Control}");
    const field = screen.getByRole("combobox");

    await user.type(field, "smart");
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveTextContent("Smart Study");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(field).toHaveAttribute("aria-activedescendant", options[0]!.id);

    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/smart-study");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("moves with the arrow keys and offers a search of the study material", async () => {
    const user = userEvent.setup();
    render(<CommandPalette courses={courses} />);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "pharm");

    const options = screen.getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Pharm ICourses",
      "Search study material for “pharm”Search",
    ]);
    await user.keyboard("{ArrowDown}");
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowUp}{Enter}");
    expect(push).toHaveBeenCalledWith("/search?q=pharm");
  });

  it("opens a command on click", async () => {
    const user = userEvent.setup();
    render(<CommandPalette courses={courses} />);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "readiness");
    await user.click(screen.getByRole("option", { name: /Readiness/ }));
    expect(push).toHaveBeenCalledWith("/readiness");
  });

  it("speaks German when the interface is German", async () => {
    const user = userEvent.setup();
    act(() => localeStore.set("de"));
    render(<CommandPalette courses={courses} />);
    expect(screen.getByRole("button", { name: "Befehlspalette öffnen" })).toBeInTheDocument();

    await user.keyboard("{Control>}k{/Control}");
    const dialog = screen.getByRole("dialog", { name: "Befehlspalette" });
    await user.type(
      within(dialog).getByRole("combobox", { name: "Seite, Kurs oder Suchbegriff" }),
      "Rechner",
    );
    expect(within(dialog).getAllByRole("option")[0]).toHaveTextContent("Rechner");
    expect(
      within(dialog).getByText("↑ ↓ zum Wechseln, Enter zum Öffnen, Esc zum Schließen"),
    ).toBeInTheDocument();
  });
});
