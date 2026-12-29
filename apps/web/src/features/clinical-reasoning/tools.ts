/** The tools on the Clinical Reasoning page. Plain module so the server page can use it. */
export const REASONING_TOOLS = ["ddx", "osce", "simulator"] as const;
export type ReasoningTool = (typeof REASONING_TOOLS)[number];

export function isReasoningTool(value: unknown): value is ReasoningTool {
  return REASONING_TOOLS.some((tool) => tool === value);
}
