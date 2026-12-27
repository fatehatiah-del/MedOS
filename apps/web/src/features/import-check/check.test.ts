// @vitest-environment node
import { describe, expect, it } from "vitest";

import { MAX_FINDINGS, PREVIEW_ITEMS, checkDeckText, excerpt, readablePath } from "./check";
import { DECK_SCHEMA, EXAMPLE_DECK } from "./deck-schema";
import { validate } from "./json-schema";

const valid = () => structuredClone(EXAMPLE_DECK) as unknown as Record<string, unknown>;
const pretty = (value: unknown) => JSON.stringify(value, null, 2);

describe("checkDeckText", () => {
  it("accepts the example deck and previews it", () => {
    const report = checkDeckText(pretty(EXAMPLE_DECK));
    expect(report.errors).toBe(0);
    expect(report.warnings).toBe(0);
    expect(report.preview).toMatchObject({
      name: "Example deck",
      course: "pharmacology",
      language: "en",
      flashcardCount: 1,
      mcqCount: 1,
    });
  });

  it("matches the schema the deck types describe", () => {
    expect(validate(EXAMPLE_DECK as never, DECK_SCHEMA)).toEqual([]);
  });

  it("reports a syntax error at its line and column, with no preview", () => {
    const report = checkDeckText('{\n  "format": "medos-deck",\n  "version": 1,\n}');
    expect(report.errors).toBe(1);
    expect(report.findings[0]).toMatchObject({ severity: "error", line: 4, column: 1 });
    expect(report.findings[0]!.message).toMatch(/Trailing comma/);
    expect(report.preview).toBeNull();
  });

  it("points a schema error at the offending value, with a readable path and hint", () => {
    const deck = valid();
    (deck.mcqs as { answer: string }[])[0]!.answer = "b";
    const text = pretty(deck);
    const report = checkDeckText(text);
    const finding = report.findings.find((f) => f.path === "mcqs[0].answer")!;
    expect(finding.severity).toBe("error");
    expect(text.split("\n")[finding.line - 1]).toContain('"answer": "b"');
    expect(text.split("\n")[finding.line - 1]![finding.column - 1]).toBe('"');
    expect(finding.hint).toMatch(/letter of the correct option/);
    expect(report.preview).toBeNull();
  });

  it("points an unknown field at its key and a missing field at its object", () => {
    const deck = valid();
    const card = (deck.flashcards as Record<string, unknown>[])[0]!;
    card.answer = "x";
    delete card.back;
    const text = pretty(deck);
    const report = checkDeckText(text);
    const unknown = report.findings.find((f) => f.message.startsWith('unknown field "answer"'))!;
    expect(text.split("\n")[unknown.line - 1]!.slice(unknown.column - 1)).toMatch(/^"answer"/);
    expect(unknown.path).toBe("flashcards[0].answer");
    const missing = report.findings.find((f) => f.message.includes('"back"'))!;
    expect(missing.path).toBe("flashcards[0]");
    expect(text.split("\n")[missing.line - 1]!.trim()).toBe("{");
  });

  it("requires format, version, deck name and source", () => {
    const report = checkDeckText(pretty({ format: "anki", version: 2, deck: {}, flashcards: [] }));
    const messages = report.findings.map((f) => `${f.path}: ${f.message}`);
    expect(messages).toEqual(
      expect.arrayContaining([
        'format: must be "medos-deck", but is "anki"',
        "version: must be 1, but is 2",
        'deck: is missing the required field "name"',
        'deck: is missing the required field "source"',
        ": has no flashcards and no mcqs, so there is nothing to import",
      ]),
    );
  });

  it("rejects an unknown course id with the list of valid ones", () => {
    const deck = valid();
    (deck.deck as Record<string, unknown>).course = "anatomy";
    const finding = checkDeckText(pretty(deck)).findings[0]!;
    expect(finding.path).toBe("deck.course");
    expect(finding.hint).toContain("pharmacology");
  });

  it("refuses an answer letter beyond the options", () => {
    const deck = valid();
    (deck.mcqs as { answer: string }[])[0]!.answer = "D";
    const finding = checkDeckText(pretty(deck)).findings[0]!;
    expect(finding).toMatchObject({ severity: "error", path: "mcqs[0].answer" });
    expect(finding.message).toBe('names option "D", but the question has only 3 options (A–C)');
  });

  it("refuses text that is only spaces", () => {
    const deck = valid();
    (deck.flashcards as { front: string }[])[0]!.front = "   ";
    const finding = checkDeckText(pretty(deck)).findings[0]!;
    expect(finding).toMatchObject({
      severity: "error",
      path: "flashcards[0].front",
      message: "contains only spaces",
    });
  });

  it("warns about duplicates but still previews the file", () => {
    const deck = valid();
    const cards = deck.flashcards as { front: string; back: string }[];
    cards.push({ front: " front of the CARD ", back: "Another back" });
    const mcq = (deck.mcqs as { stem: string; options: string[]; answer: string }[])[0]!;
    mcq.options[2] = "first option";
    (deck.mcqs as unknown[]).push({ ...mcq, options: ["x", "y"], answer: "A" });
    const text = pretty(deck);
    const report = checkDeckText(text);
    expect(report.errors).toBe(0);
    expect(report.findings.map((f) => `${f.path}: ${f.message}`)).toEqual([
      "flashcards[1].front: has the same front as flashcards[0]; both would be imported",
      "mcqs[0].options[2]: is the same as option A",
      "mcqs[1].stem: has the same stem as mcqs[0]; both would be imported",
    ]);
    expect(report.preview?.flashcardCount).toBe(2);
  });

  it("warns about a field given twice in one object", () => {
    const text = pretty(EXAMPLE_DECK).replace(
      '"name": "Example deck",',
      '"name": "A",\n    "name": "B",',
    );
    const report = checkDeckText(text);
    expect(report.warnings).toBe(1);
    expect(report.findings[0]!.message).toMatch(/appears twice/);
    expect(report.preview?.name).toBe("B");
  });

  it("lists findings in file order and caps the list", () => {
    const flashcards = Array.from({ length: MAX_FINDINGS + 20 }, () => ({ front: 1, back: 2 }));
    const report = checkDeckText(pretty({ ...EXAMPLE_DECK, flashcards }));
    expect(report.findings).toHaveLength(MAX_FINDINGS);
    expect(report.omitted).toBe((MAX_FINDINGS + 20) * 2 - MAX_FINDINGS);
    const lines = report.findings.map((f) => f.line);
    expect(lines).toEqual([...lines].sort((a, b) => a - b));
  });

  it("previews only the first items of a long deck", () => {
    const flashcards = Array.from({ length: 12 }, (_, i) => ({ front: `F${i}`, back: `B${i}` }));
    const report = checkDeckText(pretty({ ...EXAMPLE_DECK, flashcards }));
    expect(report.preview?.flashcardCount).toBe(12);
    expect(report.preview?.flashcards).toHaveLength(PREVIEW_ITEMS);
  });

  it("refuses a file over the size limit before parsing it", () => {
    const report = checkDeckText(" ".repeat(2_000_001));
    expect(report.findings[0]!.message).toMatch(/limit is 2 MB/);
  });

  it("refuses a top-level value that is not an object", () => {
    const report = checkDeckText("[]");
    expect(report.findings[0]!.message).toBe("must be an object { … }, but is a list [ … ]");
  });
});

describe("readablePath", () => {
  it("turns JSON Pointers into dotted paths with indexes", () => {
    expect(readablePath("")).toBe("");
    expect(readablePath("/mcqs/3/options/0")).toBe("mcqs[3].options[0]");
    expect(readablePath("/a~1b/c~0d")).toBe("a/b.c~d");
  });
});

describe("excerpt", () => {
  it("returns the line and the caret offset", () => {
    expect(excerpt('{\n  "a": x\n}', 2, 8)).toEqual({ text: '  "a": x', caret: 7 });
  });

  it("cuts a long line around the column", () => {
    const line = "a".repeat(100) + "X" + "b".repeat(100);
    const cut = excerpt(line, 1, 101, 40);
    expect(cut.text.startsWith("…")).toBe(true);
    expect(cut.text.endsWith("…")).toBe(true);
    expect(cut.text[cut.caret]).toBe("X");
  });
});
