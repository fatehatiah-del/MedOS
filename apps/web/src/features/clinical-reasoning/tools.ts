/** The two tools on the Clinical Reasoning page. Plain module so the server page can use it. */
export type ReasoningTool = "ddx" | "osce";

export function isReasoningTool(value: unknown): value is ReasoningTool {
  return value === "ddx" || value === "osce";
}
