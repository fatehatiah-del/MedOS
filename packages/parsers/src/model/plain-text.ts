import type { Block } from "./blocks";
import type { Inline } from "./inline";

/*
 * Plain-text helpers for parsed content. Kept apart from the schemas (which
 * are built with zod) so that browser code, such as the Study Guide, MCQ and
 * Question Bank renderers, can use them without bundling zod.
 */

/** The plain text of inline content, for search and comparisons. */
export function plainText(inlines: readonly Inline[]): string {
  return inlines
    .map((inline) => {
      switch (inline.type) {
        case "text":
        case "slide-ref":
          return inline.text;
        case "break":
          return "\n";
      }
    })
    .join("");
}

/** Plain text as inline content, without marks. Empty text yields no runs. */
export function textInlines(text: string): Inline[] {
  return text.length > 0 ? [{ type: "text", text }] : [];
}

/** The plain text of blocks, one line per paragraph, row or item. */
export function blocksText(blocks: readonly Block[]): string {
  const lines: string[] = [];
  const visit = (block: Block) => {
    switch (block.type) {
      case "paragraph":
        lines.push(plainText(block.inlines));
        break;
      case "list":
        for (const item of block.items) {
          lines.push(`${item.label ? `${item.label} ` : ""}${plainText(item.inlines)}`);
        }
        break;
      case "table":
        for (const row of block.rows) {
          lines.push(row.cells.map((cell) => blocksText(cell.blocks)).join(" | "));
        }
        break;
      case "callout":
        if (block.label) lines.push(block.label);
        block.blocks.forEach(visit);
        break;
      case "flow":
        lines.push(block.steps.map(plainText).join(" → "));
        break;
      case "figure":
        lines.push(plainText(block.caption));
        block.notes.forEach(visit);
        break;
      case "image":
      case "missing-image":
        break;
    }
  };
  blocks.forEach(visit);
  return lines.filter((line) => line.trim().length > 0).join("\n");
}
