import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DiagramSvg } from "./diagram-svg";
import { DIAGRAMS, findDiagram, labelBox, maskAnswer, presetMasks } from "./diagrams";

const overlaps = (
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("bundled diagrams", () => {
  it("ships the five requested diagrams", () => {
    expect(DIAGRAMS.map((d) => d.id)).toEqual([
      "brachial-plexus",
      "circle-of-willis",
      "cranial-nerve-nuclei",
      "heart-chambers-valves",
      "lumbar-spine-levels",
    ]);
    expect(new Set(DIAGRAMS.map((d) => d.id)).size).toBe(DIAGRAMS.length);
  });

  for (const diagram of DIAGRAMS) {
    describe(diagram.id, () => {
      it("labels every structure in English and German", () => {
        expect(diagram.labels.length).toBeGreaterThanOrEqual(10);
        expect(new Set(diagram.labels.map((l) => l.id)).size).toBe(diagram.labels.length);
        for (const label of diagram.labels) {
          expect(label.en.trim(), label.id).not.toBe("");
          expect(label.de.trim(), label.id).not.toBe("");
        }
        expect(diagram.title.de).not.toBe("");
        expect(diagram.description.de).not.toBe("");
      });

      it("keeps every label inside the drawing, clear of the others", () => {
        const boxes = diagram.labels.map((label) => ({ id: label.id, ...labelBox(label) }));
        for (const box of boxes) {
          expect(box.x, box.id).toBeGreaterThanOrEqual(0);
          expect(box.y, box.id).toBeGreaterThanOrEqual(0);
          expect(box.x + box.w, box.id).toBeLessThanOrEqual(diagram.width);
          expect(box.y + box.h, box.id).toBeLessThanOrEqual(diagram.height);
        }
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            expect(overlaps(boxes[i]!, boxes[j]!), `${boxes[i]!.id} / ${boxes[j]!.id}`).toBe(false);
          }
        }
      });

      it("presets one mask per label with stable ids", () => {
        const masks = presetMasks(diagram);
        expect(masks).toHaveLength(diagram.labels.length);
        expect(presetMasks(diagram)).toEqual(masks);
        for (const mask of masks) {
          for (const value of [mask.x, mask.y, mask.w, mask.h, mask.x + mask.w, mask.y + mask.h]) {
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
          }
        }
      });

      it("draws the labels in the chosen language", () => {
        for (const locale of ["en", "de"] as const) {
          const { container, unmount } = render(
            <DiagramSvg diagram={diagram} locale={locale} title={diagram.title[locale]} />,
          );
          const texts = [...container.querySelectorAll("text")].map((node) => node.textContent);
          for (const label of diagram.labels) expect(texts).toContain(label[locale]);
          expect(container.querySelector("svg")).toHaveAttribute("role", "img");
          // Inert drawing: no scripts, links or embedded content.
          expect(container.querySelector("script, a, foreignObject, image")).toBeNull();
          unmount();
        }
      });
    });
  }

  it("gives bundled masks an answer in the interface language", () => {
    const heart = findDiagram("heart-chambers-valves")!;
    const mitral = presetMasks(heart).find((mask) => mask.labelId === "mitral")!;
    expect(maskAnswer(heart, mitral, "en")).toEqual({ text: "Mitral valve", verify: false });
    expect(maskAnswer(heart, mitral, "de")).toEqual({ text: "Mitralklappe", verify: false });
    expect(maskAnswer(undefined, { label: "Typed" }, "de")).toEqual({
      text: "Typed",
      verify: false,
    });
  });

  it("marks levels that vary between people for checking", () => {
    const spine = findDiagram("lumbar-spine-levels")!;
    const flagged = spine.labels.filter((label) => label.verify).map((label) => label.id);
    expect(flagged).toEqual(["conus", "lumbar-puncture", "tuffier"]);
  });
});
