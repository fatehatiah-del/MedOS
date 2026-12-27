import { describe, expect, it } from "vitest";

import { parseCaseFile, parseCaseFileText, rubricTotal } from "./case-file";
import { caseFileJson } from "./fixtures";

describe("case files", () => {
  it("reads a valid file, filling default stage titles and rubric ids", () => {
    const result = parseCaseFile(caseFileJson());
    if (!result.ok) throw new Error(result.errors.join("\n"));
    const [station, practice] = result.cases;
    expect(station?.stages.map((stage) => stage.title)).toEqual([
      "History",
      "Focused examination",
      "Management",
    ]);
    expect(station?.stages[2]?.hints).toEqual([]);
    expect(station?.stages[1]?.information).toBeNull();
    expect(station?.osce?.rubric.map((item) => item.id)).toEqual([
      "introduces",
      "examines",
      "item-3",
    ]);
    expect(station?.osce && rubricTotal(station.osce)).toBe(5);
    expect(practice?.osce).toBeNull();
    expect(practice?.course).toBeNull();
  });

  it("normalises line endings and trims text", () => {
    const result = parseCaseFile(caseFileJson({ stem: "  Line one\r\nLine two  " }));
    expect(result.ok && result.cases[0]?.stem).toBe("Line one\nLine two");
  });

  it("refuses other formats and versions", () => {
    expect(parseCaseFile({ ...caseFileJson(), format: "other" }).ok).toBe(false);
    expect(parseCaseFile({ ...caseFileJson(), version: 2 }).ok).toBe(false);
    expect(parseCaseFile([]).ok).toBe(false);
    expect(parseCaseFile({ ...caseFileJson(), cases: [] }).ok).toBe(false);
  });

  it("requires provenance and a model answer for every stage", () => {
    const noSource = parseCaseFile(caseFileJson({ source: "" }));
    expect(noSource).toEqual({ ok: false, errors: ["cases[0].source: write some text"] });
    const noAnswer = parseCaseFile(
      caseFileJson({ stages: [{ kind: "history", prompt: "P", modelAnswer: [] }] }),
    );
    expect(noAnswer.ok).toBe(false);
    expect(!noAnswer.ok && noAnswer.errors[0]).toContain("stages[0].modelAnswer");
  });

  it("names the path of every problem", () => {
    const result = parseCaseFile(
      caseFileJson({
        id: "Bad Id",
        stages: [{ kind: "surgery", prompt: "P", modelAnswer: ["A"] }],
        osce: { minutes: 0, rubric: [{ criterion: "C", points: 1.5, stage: "management" }] },
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("cases[0].id"),
        expect.stringContaining("cases[0].stages[0].kind"),
        expect.stringContaining("cases[0].osce.minutes"),
        expect.stringContaining("cases[0].osce.rubric[0].points"),
        expect.stringContaining("cases[0].osce.rubric[0].stage"),
      ]),
    );
  });

  it("refuses duplicate case and rubric ids", () => {
    const file = caseFileJson();
    const duplicate = parseCaseFile({ ...file, cases: [file.cases[0], file.cases[0]] });
    expect(!duplicate.ok && duplicate.errors).toEqual([
      'cases[1].id: "synthetic-station" is used twice',
    ]);
    const rubric = parseCaseFile(
      caseFileJson({
        osce: {
          minutes: 5,
          rubric: [
            { id: "same", criterion: "A" },
            { id: "same", criterion: "B" },
          ],
        },
      }),
    );
    expect(rubric.ok).toBe(false);
  });

  it("keeps a pass mark only when the file gives one", () => {
    const result = parseCaseFile(
      caseFileJson({ osce: { minutes: 5, rubric: [{ criterion: "A" }] } }),
    );
    expect(result.ok && result.cases[0]?.osce).toEqual({
      minutes: 5,
      passPercent: null,
      rubric: [{ id: "item-1", criterion: "A", points: 1, stage: null }],
    });
  });

  it("reads file text, refusing broken JSON", () => {
    expect(parseCaseFileText("{not json")).toEqual({
      ok: false,
      errors: ["The file is not valid JSON."],
    });
    expect(parseCaseFileText(JSON.stringify(caseFileJson())).ok).toBe(true);
  });
});
