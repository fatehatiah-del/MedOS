import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { localeStore } from "@/i18n/locale";

import { AnkiExportLink, apkgHref } from "./anki-export-link";

/* The deck page's Anki export: a plain download link with its note-type hint. */

afterEach(() => act(() => localeStore.set("en")));

describe("AnkiExportLink", () => {
  it("downloads the deck's package and describes the EN/DE fields", () => {
    render(<AnkiExportLink deckId="d1" deckName="Week 4 · Autonomic" />);
    const link = screen.getByRole("link", {
      name: "Export for Anki (.apkg): Download “Week 4 · Autonomic” as an Anki package",
    });
    expect(link).toHaveAttribute("href", apkgHref("d1"));
    expect(link).toHaveAttribute("download");
    expect(link).toHaveAccessibleDescription(/Front DE, Back DE and Source/);
  });

  it("is labelled in German", () => {
    render(<AnkiExportLink deckId="d1" deckName="Herz" />);
    act(() => localeStore.set("de"));
    expect(
      screen.getByRole("link", { name: /^Für Anki exportieren \(\.apkg\)/ }),
    ).toBeInTheDocument();
  });
});
