import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SidebarNav } from "@/components/shell/sidebar-nav";

import { LanguageToggle } from "./language-toggle";
import { LOCALE_STORAGE_KEY, localeStore, useT } from "./locale";

vi.mock("next/navigation", () => ({ usePathname: () => "/flashcards" }));

function Greeting() {
  const t = useT();
  return <p>{t("review.showAnswer")}</p>;
}

describe("interface language", () => {
  beforeEach(() => {
    window.localStorage.clear();
    act(() => localeStore.set("en"));
  });
  afterEach(() => {
    act(() => localeStore.set("en"));
    window.localStorage.clear();
  });

  it("defaults to English and switches to German from the toggle", async () => {
    render(
      <>
        <LanguageToggle />
        <Greeting />
      </>,
    );
    expect(screen.getByText("Show answer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByRole("button", { name: "Deutsch" }));

    expect(screen.getByText("Antwort zeigen")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deutsch" })).toHaveAttribute("aria-pressed", "true");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("de");
    expect(document.documentElement.lang).toBe("de");
  });

  it("reads a stored choice and ignores unknown values", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "de");
    expect(localeStore.get()).toBe("de");
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "xx");
    expect(localeStore.get()).toBe("en");
    expect(localeStore.getServerSnapshot()).toBe("en");
  });

  it("translates the main navigation and keeps the active page", () => {
    act(() => localeStore.set("de"));
    render(<SidebarNav courses={[]} />);
    expect(screen.getByRole("navigation", { name: "Hauptmenü" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Heute" })).toHaveAttribute("href", "/today");
    expect(screen.getByRole("link", { name: "Karteikarten" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Einstellungen" })).toBeInTheDocument();
  });

  it("keeps English navigation names by default", () => {
    render(<SidebarNav courses={[]} />);
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Statistics" })).toBeInTheDocument();
  });
});
