import { describe, expect, it } from "vitest";

import { GLOSSARY, type GlossaryTerm } from "./glossary";
import { LAB_VALUES } from "./lab-values";
import {
  MAX_OWN_TERMS,
  MAX_TERM_LENGTH,
  isTypingTarget,
  matchesQuery,
  normalise,
  parseOwnTerms,
  referenceCommand,
  searchGlossary,
  searchLabs,
  serialiseOwnTerms,
  validateTerm,
} from "./logic";

describe("normalise", () => {
  it("spells out umlauts and ß, drops accents and punctuation", () => {
    expect(normalise("Übelkeit")).toBe("uebelkeit");
    expect(normalise("Fußschmerzen")).toBe("fussschmerzen");
    expect(normalise("Café-au-lait")).toBe("cafe au lait");
    expect(normalise("  Na⁺ (Sodium) ")).toBe("na sodium");
    expect(normalise("HCO₃⁻")).toBe("hco3");
  });
});

describe("matchesQuery", () => {
  it("needs every query word to start a word of the fields", () => {
    expect(matchesQuery("pot", "Potassium (K⁺)")).toBe(true);
    expect(matchesQuery("tassium", "Potassium (K⁺)")).toBe(false);
    expect(matchesQuery("cortisol 0800", "Cortisol", "0800 h")).toBe(true);
    expect(matchesQuery("cortisol 2100", "Cortisol", "0800 h")).toBe(false);
  });

  it("finds umlauts however they are typed", () => {
    expect(matchesQuery("übel", "die Übelkeit")).toBe(true);
    expect(matchesQuery("uebel", "die Übelkeit")).toBe(true);
    expect(matchesQuery("ubel", "die Übelkeit")).toBe(true);
  });

  it("matches everything with an empty query", () => {
    expect(matchesQuery("   ", "anything")).toBe(true);
  });
});

describe("searchLabs", () => {
  it("finds an analyte by name or abbreviation, best match first", () => {
    expect(searchLabs(LAB_VALUES, "potassium")[0]?.analyte).toBe("Potassium (K⁺)");
    expect(searchLabs(LAB_VALUES, "hb").map((value) => value.analyte)).toEqual([
      "Hemoglobin, blood",
      "Hemoglobin, blood",
      // HbA1c starts with "hb" too, but an exact abbreviation ranks first.
      "Hemoglobin A1c",
    ]);
    expect(searchLabs(LAB_VALUES, "tsh")[0]?.analyte).toBe("Thyroid-stimulating hormone (TSH)");
  });

  it("matches a qualifier or a group, and keeps source order without a query", () => {
    expect(searchLabs(LAB_VALUES, "ferritin female")).toHaveLength(1);
    expect(searchLabs(LAB_VALUES, "csf glucose")).toEqual([
      expect.objectContaining({ group: "Cerebrospinal fluid", conventional: "40–70 mg/dL" }),
    ]);
    expect(searchLabs(LAB_VALUES, "")).toEqual(LAB_VALUES);
    expect(searchLabs(LAB_VALUES, "zzz")).toEqual([]);
  });
});

describe("searchGlossary", () => {
  it("searches both languages", () => {
    expect(searchGlossary(GLOSSARY, "ward").map((term) => term.de)).toEqual(["Krankenstation"]);
    expect(searchGlossary(GLOSSARY, "notaufnahme").map((term) => term.en)).toEqual([
      "emergency room",
    ]);
  });

  it("ranks an exact word above a longer one", () => {
    const found = searchGlossary(GLOSSARY, "krankenhaus").map((term) => term.de);
    expect(found[0]).toBe("das Krankenhaus");
  });
});

describe("validateTerm", () => {
  const existing: GlossaryTerm[] = [{ id: "x", de: "die Visite", en: "ward round", source: null }];

  it("cleans whitespace and accepts a new pair", () => {
    expect(validateTerm({ de: "  der  Arztbrief ", en: "discharge letter" }, existing)).toEqual({
      ok: true,
      term: { de: "der Arztbrief", en: "discharge letter" },
    });
  });

  it("refuses empty, too long and repeated pairs", () => {
    expect(validateTerm({ de: "x", en: " " }, existing).ok).toBe(false);
    expect(validateTerm({ de: "x".repeat(MAX_TERM_LENGTH + 1), en: "y" }, existing).ok).toBe(false);
    expect(validateTerm({ de: "Die  VISITE", en: "Ward round" }, existing)).toEqual({
      ok: false,
      error: "That pair is already in the glossary.",
    });
  });
});

describe("own terms in storage", () => {
  it("round-trips the user's terms and drops shipped ones", () => {
    const own: GlossaryTerm = { id: "own-1", de: "die Visite", en: "ward round", source: null };
    const raw = serialiseOwnTerms([own, GLOSSARY[0]!]);
    expect(parseOwnTerms(raw)).toEqual([own]);
  });

  it("ignores anything malformed rather than trusting it", () => {
    expect(parseOwnTerms(null)).toEqual([]);
    expect(parseOwnTerms("{not json")).toEqual([]);
    expect(parseOwnTerms('{"a":1}')).toEqual([]);
    expect(
      parseOwnTerms(
        JSON.stringify([
          { id: "uol-1", de: "a", en: "b" }, // not an own id
          { id: "own-2", de: 3, en: "b" },
          { id: "own-3", de: " ", en: "b" },
          { id: "own-4", de: "x".repeat(MAX_TERM_LENGTH + 1), en: "b" },
          null,
          { id: "own-5", de: " der  Arztbrief ", en: "discharge letter" },
        ]),
      ),
    ).toEqual([{ id: "own-5", de: "der Arztbrief", en: "discharge letter", source: null }]);
  });

  it("keeps at most the maximum number of terms", () => {
    const many = Array.from({ length: MAX_OWN_TERMS + 5 }, (_, index) => ({
      id: `own-${index}`,
      de: `d${index}`,
      en: `e${index}`,
    }));
    expect(parseOwnTerms(JSON.stringify(many))).toHaveLength(MAX_OWN_TERMS);
  });
});

describe("referenceCommand", () => {
  it("toggles with Alt+L, by key or by physical key", () => {
    expect(referenceCommand({ key: "l", altKey: true }, false)).toBe("toggle");
    expect(referenceCommand({ key: "L", altKey: true }, true)).toBe("toggle");
    // Option+L on a Mac reports another character for the same physical key.
    expect(referenceCommand({ key: "¬", code: "KeyL", altKey: true }, false)).toBe("toggle");
  });

  it("leaves typing, AltGr, other modifiers and plain keys alone", () => {
    expect(referenceCommand({ key: "@", code: "KeyL", altKey: true, inField: true }, false)).toBe(
      null,
    );
    expect(referenceCommand({ key: "l", altKey: true, ctrlKey: true }, false)).toBeNull();
    expect(referenceCommand({ key: "l", altKey: true, metaKey: true }, false)).toBeNull();
    expect(referenceCommand({ key: "L", altKey: true, shiftKey: true }, false)).toBeNull();
    expect(referenceCommand({ key: "l" }, false)).toBeNull();
    expect(referenceCommand({ key: "q", altKey: true }, false)).toBeNull();
  });

  it("closes with Escape only when open", () => {
    expect(referenceCommand({ key: "Escape" }, true)).toBe("close");
    expect(referenceCommand({ key: "Escape" }, false)).toBeNull();
  });

  it("uses none of the keyboard study session's keys", () => {
    // Space, Enter, 1–4, F, U, Ctrl/⌘+Z, ?, H and Escape in the review session (PR #5).
    for (const key of [" ", "Enter", "1", "2", "3", "4", "f", "u", "?", "h"]) {
      expect(referenceCommand({ key }, false)).toBeNull();
    }
    expect(referenceCommand({ key: "z", ctrlKey: true }, false)).toBeNull();
  });
});

describe("isTypingTarget", () => {
  it("recognises fields and editable areas", () => {
    const input = document.createElement("input");
    const div = document.createElement("div");
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    const inner = document.createElement("span");
    editable.append(inner);
    document.body.append(input, div, editable);
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(div)).toBe(false);
    expect(isTypingTarget(inner)).toBe(true);
    expect(isTypingTarget(null)).toBe(false);
    input.remove();
    div.remove();
    editable.remove();
  });
});
