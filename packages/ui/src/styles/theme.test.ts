/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/*
 * WCAG 2.1 AA contrast for the colour pairs the components actually use,
 * computed from the tokens in theme.css for both themes: 4.5:1 for text,
 * 3:1 for focus rings and course marks (non-text, SC 1.4.11). A token change
 * that breaks a pair fails here before it reaches a screen.
 */

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "theme.css"), "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, hex]) => [name!, hex!]),
  );
}

const light = tokens(":root");
const dark = { ...light, ...tokens('[data-theme="dark"]') };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(foreground: string, background: string): number {
  const [high, low] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (high! + 0.05) / (low! + 0.05);
}

const TEXT_PAIRS: [foreground: string, background: string][] = [
  ...["fg", "fg-muted", "fg-subtle", "accent"].flatMap((fg) =>
    ["surface", "canvas", "subtle", "hover"].map((bg): [string, string] => [fg, bg]),
  ),
  ["accent", "accent-soft"],
  ["accent-fg", "accent"],
  ["accent-fg", "accent-hover"],
  // Badges, verdicts and notices: status text on its own soft fill, and on the surface.
  ["success", "success-soft"],
  ["warning", "warning-soft"],
  ["danger", "danger-soft"],
  ["success", "surface"],
  ["warning", "surface"],
  ["danger", "surface"],
  ["fg", "highlight"],
  ["fg", "highlight-note"],
];

const COURSES = Object.keys(light).filter((name) => name.startsWith("course-"));

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("%s theme contrast", (_, theme) => {
  it.each(TEXT_PAIRS)("%s on %s meets 4.5:1", (fg, bg) => {
    expect(theme[fg], fg).toBeDefined();
    expect(theme[bg], bg).toBeDefined();
    expect(contrast(theme[fg]!, theme[bg]!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["surface", "canvas"])("the focus ring stands out on %s (3:1)", (bg) => {
    expect(contrast(theme["focus-ring"]!, theme[bg]!)).toBeGreaterThanOrEqual(3);
  });

  it("course colours stand out on the surface (3:1)", () => {
    expect(COURSES.length).toBe(6);
    for (const course of COURSES) {
      expect(contrast(theme[course]!, theme.surface!), course).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("contrast", () => {
  it("matches the WCAG reference values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });
});

describe("touch screens", () => {
  it("keep text fields at 16px on phones, so focusing one does not zoom the page", () => {
    const rule = /@media \(pointer: coarse\) and \(max-width: 767\.98px\) \{([\s\S]*?)\n\}/.exec(
      css,
    );
    expect(rule?.[1]).toMatch(/textarea,\s*select \{\s*font-size: 16px;/);
    expect(rule?.[1]).toMatch(/input:not\(/);
    // At the top level, outside any @layer, so it applies over the text-size utilities.
    const before = css.slice(0, rule!.index);
    expect(before.split("{").length - before.split("}").length).toBe(0);
  });

  it("respects reduced motion", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
});
