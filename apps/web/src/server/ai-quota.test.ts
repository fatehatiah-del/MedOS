// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { aiQuotaKey, withinLimit } = await import("./ai-quota");

describe("Ask AI daily allowance", () => {
  it("counts per account and per day in the semester's time zone", () => {
    // 23:30 UTC on 21 December is already 22 December in Berlin.
    expect(aiQuotaKey("u1", new Date("2026-12-21T23:30:00Z"))).toBe("ai-chat:u1:2026-12-22");
    expect(aiQuotaKey("u1", new Date("2026-12-21T22:30:00Z"))).toBe("ai-chat:u1:2026-12-21");
    expect(aiQuotaKey("u2", new Date("2026-12-21T22:30:00Z"))).toBe("ai-chat:u2:2026-12-21");
  });

  it("allows questions up to the limit, none past it, and none when the limit is 0", () => {
    expect(withinLimit(50, 50)).toBe(true);
    expect(withinLimit(51, 50)).toBe(false);
    expect(withinLimit(1, 0)).toBe(false);
  });
});
