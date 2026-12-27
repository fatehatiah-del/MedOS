import { describe, expect, it } from "vitest";

import { PRIMARY_NAV, SETTINGS_NAV } from "@/config/navigation";

import {
  CATALOG,
  LOCALES,
  type MessageKey,
  NAV_LABEL_KEYS,
  isLocale,
  pluralKey,
  translate,
} from "./catalog";

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const keys = Object.keys(CATALOG.en) as MessageKey[];

describe("interface string catalog", () => {
  it("has every English key in German, with text", () => {
    expect(Object.keys(CATALOG.de).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(CATALOG.de[key].trim(), key).not.toBe("");
      expect(CATALOG.en[key].trim(), key).not.toBe("");
    }
  });

  it("uses the same placeholders in both languages", () => {
    for (const key of keys) {
      expect(placeholders(CATALOG.de[key]), key).toEqual(placeholders(CATALOG.en[key]));
    }
  });

  it("translates the main navigation and study screens into German", () => {
    expect(translate("de", "nav.today")).toBe("Heute");
    expect(translate("de", "nav.flashcards")).toBe("Karteikarten");
    expect(translate("de", "review.showAnswer")).toBe("Antwort zeigen");
    expect(translate("en", "review.showAnswer")).toBe("Show answer");
  });

  it("fills placeholders and leaves unknown ones visible", () => {
    expect(translate("en", "review.progress", { reviewed: 2, remaining: 5 })).toBe(
      "2 reviewed · 5 to go",
    );
    expect(translate("de", "recall.ratedOf", { done: 1 })).toBe(
      "Du hast 1 von {total} Fragen bewertet.",
    );
  });

  it("picks the singular or plural form", () => {
    expect(pluralKey("review.doneBody", 1)).toBe("review.doneBody.one");
    expect(pluralKey("review.doneBody", 0)).toBe("review.doneBody.other");
    expect(translate("de", pluralKey("review.doneBody", 3), { count: 3 })).toContain("3 Karten");
  });

  it("has a label for every main destination", () => {
    for (const { href } of [...PRIMARY_NAV, SETTINGS_NAV]) {
      const key = NAV_LABEL_KEYS[href];
      expect(key, href).toBeDefined();
      expect(translate("en", key!)).toBe(
        [...PRIMARY_NAV, SETTINGS_NAV].find((item) => item.href === href)?.label,
      );
    }
  });

  it("recognises only supported locales", () => {
    expect(LOCALES).toEqual(["en", "de"]);
    expect(isLocale("de")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it("never claims a certified language level", () => {
    for (const locale of LOCALES) {
      for (const text of Object.values(CATALOG[locale])) {
        expect(text.toLowerCase()).not.toMatch(/certif|zertifi/);
      }
    }
  });
});
