import { describe, expect, it } from "vitest";

import type { ProcessReport, ProcessedResource } from "./process/process";
import { processLines } from "./report";

/* The processing part of the sync report: every number is counted, never estimated. */

const entry = (overrides: Partial<ProcessedResource>): ProcessedResource =>
  ({
    resourceId: "r",
    label: "Pharma/w1/Study Guide.docx",
    reason: "new",
    ...overrides,
  }) as ProcessedResource;

const report = (overrides: Partial<ProcessReport>): ProcessReport => ({
  dryRun: false,
  total: 0,
  upToDate: 0,
  failedBefore: [],
  processed: [],
  ...overrides,
});

describe("processLines", () => {
  it("counts each outcome of a real run and lists what happened to each file", () => {
    const lines = processLines(
      report({
        upToDate: 4,
        processed: [
          entry({
            outcome: "parsed",
            stats: { sections: 23, tables: 9, figures: 0 } as unknown as ProcessedResource["stats"],
            issues: [
              { message: "A table had merged cells", location: "section 4" },
              { message: "An image could not be read" },
            ] as ProcessedResource["issues"],
          }),
          entry({
            label: "Pharma/w1/lecture.pdf",
            outcome: "failed",
            message: "The file is damaged.",
          }),
          entry({ label: "Pharma/w1/notes.pages", outcome: "unsupported" }),
        ],
      }),
    );
    expect(lines).toEqual([
      "Processing",
      "  Read into content       1",
      "  Could not be read       1",
      "  Not supported           1",
      "  Already current         4",
      "",
      "Processed:",
      "  [read] Pharma/w1/Study Guide.docx — 23 sections · 9 tables",
      "      note: A table had merged cells (section 4)",
      "      note: An image could not be read",
      "  [could not read] Pharma/w1/lecture.pdf — The file is damaged.",
      "  [not supported] Pharma/w1/notes.pages",
    ]);
  });

  it("splits camel-cased statistics into words", () => {
    const lines = processLines(
      report({
        processed: [
          entry({
            outcome: "parsed",
            stats: {
              learningObjectives: 3,
              goldenPoints: 25,
            } as unknown as ProcessedResource["stats"],
          }),
        ],
      }),
    );
    expect(lines.at(-1)).toBe(
      "  [read] Pharma/w1/Study Guide.docx — 3 learning objectives · 25 golden points",
    );
  });

  it("says what a dry run would process, and why, without claiming outcomes", () => {
    const lines = processLines(
      report({
        dryRun: true,
        upToDate: 2,
        processed: [
          entry({ reason: "new" }),
          entry({ label: "b.docx", reason: "source-changed" }),
          entry({ label: "c.docx", reason: "parser-updated" }),
          entry({ label: "d.docx", reason: "requested" }),
        ],
      }),
    );
    expect(lines.slice(0, 4)).toEqual([
      "Processing (dry run)",
      "  Would process           4",
      "  Already current         2",
      "  Files imported by a sync are processed right after it.",
    ]);
    expect(lines.slice(5)).toEqual([
      "Would process:",
      "  [new] Pharma/w1/Study Guide.docx",
      "  [source changed] b.docx",
      "  [parser updated] c.docx",
      "  [requested] d.docx",
    ]);
    expect(lines.join("\n")).not.toMatch(/Read into content|Could not be read/);
  });

  it("lists earlier failures with how to retry them", () => {
    const lines = processLines(
      report({
        failedBefore: [
          { label: "old.pdf", message: "Encrypted PDF" },
          { label: "other.pdf", message: null },
        ],
      }),
    );
    expect(lines).toContain("  Failed before           2");
    expect(lines.slice(-3)).toEqual([
      'Could not be read earlier (run "process --all" to try again):',
      "  old.pdf — Encrypted PDF",
      "  other.pdf",
    ]);
  });

  it("reports an empty run without a file list", () => {
    expect(processLines(report({}))).toEqual([
      "Processing",
      "  Read into content       0",
      "  Could not be read       0",
      "  Not supported           0",
      "  Already current         0",
    ]);
  });
});
