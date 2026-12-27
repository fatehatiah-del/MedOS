import { describe, expect, it } from "vitest";

import { hasUnmarkedFigure, splitVerify } from "./bilingual";

describe("splitVerify", () => {
  it("splits text around each marker", () => {
    expect(splitVerify("within 4.5 hours [VERIFY] of onset")).toEqual([
      { kind: "text", text: "within 4.5 hours " },
      { kind: "verify" },
      { kind: "text", text: " of onset" },
    ]);
  });

  it("handles a marker at the end and text without markers", () => {
    expect(splitVerify("over 20 mmHg [VERIFY]")).toEqual([
      { kind: "text", text: "over 20 mmHg " },
      { kind: "verify" },
    ]);
    expect(splitVerify("plain")).toEqual([{ kind: "text", text: "plain" }]);
  });
});

describe("hasUnmarkedFigure", () => {
  it("flags a figure without the marker", () => {
    expect(hasUnmarkedFigure("give within 24 hours")).toBe(true);
  });

  it("accepts a marked figure and text without figures", () => {
    expect(hasUnmarkedFigure("within 24 hours [VERIFY]")).toBe(false);
    expect(hasUnmarkedFigure("no numbers here")).toBe(false);
  });

  it("does not count the name of the 12-lead ECG as a figure", () => {
    expect(hasUnmarkedFigure("12-lead ECG straight away")).toBe(false);
    expect(hasUnmarkedFigure("12-Kanal-EKG sofort")).toBe(false);
    expect(hasUnmarkedFigure("24-hour urine protein collection")).toBe(false);
  });
});
