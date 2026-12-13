import { describe, expect, it } from "vitest";

import { readCalendarFeed } from "./index";

const config = {
  endpoint: "https://example.r2.cloudflarestorage.com",
  bucket: "medos",
  region: "auto",
  accessKeyId: "AKIATEST",
  secretAccessKey: "secret",
};
const token = "0123456789abcdef0123456789abcdef";

describe("readCalendarFeed", () => {
  it("reads only cal/<token>/euc-confirmed.ics, signed", async () => {
    let seen: Request | undefined;
    const fetchStub = (async (input: Request) => {
      seen = input;
      return new Response("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
    }) as unknown as typeof fetch;
    const bytes = await readCalendarFeed(config, token, fetchStub);
    expect(new TextDecoder().decode(bytes!)).toContain("BEGIN:VCALENDAR");
    expect(new URL(seen!.url).pathname).toBe(`/medos/cal/${token}/euc-confirmed.ics`);
    expect(seen!.headers.get("authorization")).toMatch(/^AWS4-HMAC-SHA256/);
  });

  it("returns null for a missing object and never touches storage for a bad token", async () => {
    let calls = 0;
    const notFound = (async () => {
      calls += 1;
      return new Response("", { status: 404 });
    }) as unknown as typeof fetch;
    expect(await readCalendarFeed(config, token, notFound)).toBeNull();
    for (const bad of ["../sha256/x", "short", token.toUpperCase(), token + "/x"]) {
      expect(await readCalendarFeed(config, bad, notFound)).toBeNull();
    }
    expect(calls).toBe(1);
  });

  it("fails on a storage error", async () => {
    const boom = (async () => new Response("", { status: 500 })) as unknown as typeof fetch;
    await expect(readCalendarFeed(config, token, boom)).rejects.toThrow(/HTTP 500/);
  });
});
