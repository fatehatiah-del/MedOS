import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AIMarkdown } from "./ai-markdown";

describe("AIMarkdown", () => {
  it("renders an answer's Markdown, with links opening in a new tab and tables wrapped", () => {
    const { container } = render(
      <AIMarkdown
        content={[
          "**Penicillin** binds PBPs. See [the guideline](https://example.org/pbp).",
          "",
          "| Drug | Target |",
          "| --- | --- |",
          "| Vancomycin | D-Ala-D-Ala |",
        ].join("\n")}
      />,
    );

    expect(screen.getByText("Penicillin").tagName).toBe("STRONG");
    const link = screen.getByRole("link", { name: "the guideline" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer noopener");
    expect(container.querySelector(".tableWrapper > table")).not.toBeNull();
    expect(screen.getByRole("cell", { name: "Vancomycin" })).toBeInTheDocument();
  });
});
