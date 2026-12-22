import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reveal, revealAnnotation, revealSection } from "./reveal";

/* Bringing a Study Guide place into view and focus (jsdom; scrolling is recorded). */

let reducedMotion = false;
const scrolled: { element: Element; options: ScrollIntoViewOptions | undefined }[] = [];

beforeEach(() => {
  reducedMotion = false;
  scrolled.length = 0;
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reducedMotion && query.includes("reduce"),
      media: query,
    })),
  );
  Element.prototype.scrollIntoView = function (options?: boolean | ScrollIntoViewOptions) {
    scrolled.push({ element: this, options: typeof options === "object" ? options : undefined });
  };
  document.body.innerHTML = `
    <section data-sg-section="s-1">
      <h2 id="s-1">Big picture</h2>
      <p data-unit="0.1">Beta blockers <mark data-annotation-ids="a-1 a-2">lower heart rate</mark>.</p>
      <p data-unit="0.2">Second passage.</p>
    </section>
    <h2 id="s 2/odd">Odd id</h2>`;
  window.history.replaceState(null, "", "/guide");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("reveal", () => {
  it("does nothing for a missing element", () => {
    expect(reveal(null)).toBe(false);
    expect(scrolled).toEqual([]);
  });

  it("scrolls smoothly to the top and focuses without a lasting tabindex", () => {
    const heading = document.getElementById("s-1")!;
    expect(reveal(heading)).toBe(true);
    expect(scrolled[0]).toEqual({
      element: heading,
      options: { behavior: "smooth", block: "start" },
    });
    expect(document.activeElement).toBe(heading);
    expect(heading.getAttribute("tabindex")).toBe("-1");
    heading.blur();
    expect(heading.hasAttribute("tabindex")).toBe(false);
  });

  it("keeps an element's own tabindex", () => {
    const heading = document.getElementById("s-1")!;
    heading.setAttribute("tabindex", "0");
    reveal(heading);
    heading.blur();
    expect(heading.getAttribute("tabindex")).toBe("0");
  });

  it("jumps without animation for users who prefer reduced motion", () => {
    reducedMotion = true;
    reveal(document.getElementById("s-1"));
    expect(scrolled[0]?.options?.behavior).toBe("auto");
  });

  it("centres and briefly highlights a flashed element", () => {
    vi.useFakeTimers();
    const mark = document.querySelector("mark")!;
    reveal(mark, { flash: true });
    expect(scrolled[0]?.options?.block).toBe("center");
    expect(mark.classList.contains("sg-flash")).toBe(true);
    vi.advanceTimersByTime(1600);
    expect(mark.classList.contains("sg-flash")).toBe(false);
  });
});

describe("revealSection", () => {
  it("goes to a section and records it in the address, encoded", () => {
    expect(revealSection("s 2/odd")).toBe(true);
    expect(window.location.hash).toBe("#s%202%2Fodd");
    expect(document.activeElement?.id).toBe("s 2/odd");
  });

  it("leaves the address alone for an unknown section", () => {
    expect(revealSection("missing")).toBe(false);
    expect(window.location.hash).toBe("");
  });
});

describe("revealAnnotation", () => {
  it("prefers the marked text, matched as a whole id", () => {
    expect(revealAnnotation({ id: "a-2", sectionId: "s-1", unitPath: "0.2" })).toBe(true);
    expect(scrolled[0]?.element.tagName).toBe("MARK");
    scrolled.length = 0;
    // "a" is not one of the ids "a-1 a-2", so the passage is used instead.
    revealAnnotation({ id: "a", sectionId: "s-1", unitPath: "0.2" });
    expect((scrolled[0]?.element as HTMLElement).dataset.unit).toBe("0.2");
  });

  it("falls back to the passage, then the section, then gives up", () => {
    revealAnnotation({ id: "gone", sectionId: "s-1", unitPath: "9.9" });
    expect(scrolled[0]?.element.id).toBe("s-1");
    expect(window.location.hash).toBe("#s-1");

    expect(revealAnnotation({ id: "gone", sectionId: null, unitPath: null })).toBe(false);
    expect(revealAnnotation({ id: "gone", sectionId: "missing", unitPath: null })).toBe(false);
  });

  it("is not confused by quotes or brackets in ids", () => {
    expect(() => revealAnnotation({ id: '"]x[', sectionId: '"]', unitPath: '"]' })).not.toThrow();
  });
});
