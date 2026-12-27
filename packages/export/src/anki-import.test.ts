import { describe, expect, it } from "vitest";

import { toAnkiText } from "./anki";
import { MAX_IMPORT_CARDS, htmlToText, parseAnkiText } from "./anki-import";
import type { ExportCard, ExportSnapshot } from "./snapshot";

/* Invented card text: structure only. */

describe("htmlToText", () => {
  it("turns line breaks and blocks into new lines and decodes entities", () => {
    expect(htmlToText("Line one<br>Line two<br/>&amp; three")).toBe("Line one\nLine two\n& three");
    expect(htmlToText("<div>First</div><div>Second</div>")).toBe("First\nSecond");
    expect(htmlToText("<b>bold</b> &lt;tag&gt; &#946;-blocker &#x3b1;1")).toBe(
      "bold <tag> β-blocker α1",
    );
    expect(htmlToText("<ul><li>one</li><li>two</li></ul>")).toBe("• one\n• two");
  });

  it("drops scripts and styles entirely", () => {
    expect(htmlToText("a<script>alert(1)</script>b<style>p{}</style>c")).toBe("abc");
  });

  it("leaves unknown or invalid entities as written", () => {
    expect(htmlToText("&unknown; &#0; &#xFFFFFFF;")).toBe("&unknown; &#0; &#xFFFFFFF;");
  });
});

describe("parseAnkiText", () => {
  it("reads an Anki plain-text export with its headers", () => {
    const file = [
      "#separator:tab",
      "#html:true",
      "#notetype column:1",
      "#deck column:2",
      "#tags column:5",
      "Basic\tPharma::Week 1\tWhat does <b>atropine</b> block?\tMuscarinic receptors<br>(competitively)\tpharma autonomic",
      "",
    ].join("\n");
    const result = parseAnkiText(file);
    expect(result.issues).toEqual([]);
    expect(result.html).toBe(true);
    expect(result.cards).toEqual([
      {
        front: "What does atropine block?",
        back: "Muscarinic receptors\n(competitively)",
        deck: "Pharma::Week 1",
        tags: ["pharma", "autonomic"],
        guid: null,
        line: 6,
      },
    ]);
  });

  it("round-trips a MedOS Anki export, keeping the card id as the GUID", () => {
    const card: ExportCard = {
      id: "11111111-1111-4111-8111-111111111111",
      deckId: "22222222-2222-4222-8222-222222222222",
      deck: "Week 1 · Receptors",
      front: 'Line one\nwith "quotes" & <brackets>',
      back: "Tab\there",
      origin: "manual",
      sourceSection: null,
      sourceSectionId: null,
      sourceQuote: null,
      fsrs: {
        state: "new",
        due: "2026-10-05T08:00:00.000Z",
        stability: 0,
        difficulty: 0,
        scheduledDays: 0,
        learningSteps: 0,
        reps: 0,
        lapses: 0,
        lastReview: null,
      },
      deletedAt: null,
      createdAt: "2026-10-05T08:00:00.000Z",
      updatedAt: "2026-10-05T08:00:00.000Z",
      source: {
        courseId: "33333333-3333-4333-8333-333333333333",
        course: "Pharmacology I",
        courseSlug: "pharmacology",
        week: 1,
        lectureId: null,
        lecture: 1,
        lectureTitle: null,
        resourceId: null,
        resourceKind: null,
        file: null,
        fileContentHash: null,
      },
    };
    const text = toAnkiText({ flashcards: { cards: [card] } } as unknown as ExportSnapshot);
    const result = parseAnkiText(text);
    expect(result.issues).toEqual([]);
    expect(result.cards).toHaveLength(1);
    expect(result.cards[0]).toMatchObject({
      front: 'Line one\nwith "quotes" & <brackets>',
      // Tabs cannot survive a tab-separated file; MedOS's own export writes a space.
      back: "Tab here",
      deck: "MedOS::Pharmacology I::Week 1 · Receptors",
      tags: ["MedOS::pharmacology::week-1::lecture-1"],
      guid: card.id,
    });
  });

  it("reads a plain CSV with quoted fields, commas and line breaks", () => {
    const file = 'Front,Back\n"Drug, class","Line 1\nLine 2"\nSimple,"He said ""no"""\n';
    const result = parseAnkiText(file);
    expect(result.separator).toBe(",");
    expect(result.html).toBe(false);
    // The heading row is an ordinary card: a file without headers has no header row.
    expect(result.cards.map((card) => [card.front, card.back, card.line])).toEqual([
      ["Front", "Back", 1],
      ["Drug, class", "Line 1\nLine 2", 2],
      ["Simple", 'He said "no"', 4],
    ]);
  });

  it("guesses the separator from the first card line, ignoring quoted ones", () => {
    expect(parseAnkiText("a;b\nc;d").separator).toBe(";");
    expect(parseAnkiText('"x,y";z').separator).toBe(";");
    expect(parseAnkiText("a\tb,c").separator).toBe("\t");
    expect(parseAnkiText("only one field").separator).toBe("\t");
  });

  it("honours named and literal separators and the columns header", () => {
    const piped = parseAnkiText("#separator:Pipe\n#columns:Back|Front\nanswer|question");
    expect(piped.cards[0]).toMatchObject({ front: "question", back: "answer" });
    const literal = parseAnkiText("#separator:~\nq~a");
    expect(literal.cards[0]).toMatchObject({ front: "q", back: "a" });
    const unknown = parseAnkiText("#separator:weird\nq\ta");
    expect(unknown.issues[0]).toMatchObject({ line: 0 });
    expect(unknown.cards).toHaveLength(1);
  });

  it("applies file-wide deck and tags headers", () => {
    const result = parseAnkiText("#deck:Micro\n#tags:bugs gram\nq\ta");
    expect(result.cards[0]).toMatchObject({ deck: "Micro", tags: ["bugs", "gram"] });
  });

  it("reports rows it cannot use, with their line, and keeps the rest", () => {
    const file = [
      "#html:true",
      "only a front",
      "front\t",
      '<img src="x.png">\tback',
      "[sound:a.mp3]\tback",
      `${"x".repeat(5001)}\tback`,
      "good\tcard",
    ].join("\n");
    const result = parseAnkiText(file);
    expect(result.cards.map((card) => card.front)).toEqual(["good"]);
    expect(result.issues.map((issue) => issue.line)).toEqual([2, 3, 4, 5, 6]);
    expect(result.issues[2]!.message).toMatch(/picture or sound/);
  });

  it("reports an unclosed quote instead of failing", () => {
    const result = parseAnkiText('q\t"never closed\nmore');
    expect(result.issues.some((issue) => /never closed/.test(issue.message))).toBe(true);
  });

  it("handles Windows line endings and a byte order mark", () => {
    const result = parseAnkiText("\uFEFF#separator:tab\r\nq1\ta1\r\nq2\ta2\r\n");
    expect(result.cards.map((card) => [card.front, card.back, card.line])).toEqual([
      ["q1", "a1", 2],
      ["q2", "a2", 3],
    ]);
  });

  it("says so when there are no cards", () => {
    expect(parseAnkiText("").issues).toEqual([{ line: 0, message: "The file has no cards." }]);
    expect(parseAnkiText("#separator:tab\n\n\n").cards).toEqual([]);
  });

  it("refuses files over 5 MB and stops after the card limit", () => {
    const huge = parseAnkiText("x".repeat(5 * 1024 * 1024 + 1));
    expect(huge.cards).toEqual([]);
    expect(huge.issues[0]!.message).toMatch(/5 MB/);

    const many = Array.from({ length: MAX_IMPORT_CARDS + 3 }, (_, i) => `q${i}\ta${i}`).join("\n");
    const limited = parseAnkiText(many);
    expect(limited.cards).toHaveLength(MAX_IMPORT_CARDS);
    expect(limited.issues).toHaveLength(1);
    expect(limited.issues[0]!.message).toMatch(/Stopped after/);
  });
});
