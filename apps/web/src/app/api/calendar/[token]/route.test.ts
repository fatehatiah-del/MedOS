// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => ({
  storageConfigFromEnv: vi.fn(),
  readCalendarFeed: vi.fn(),
}));
vi.mock("@medos/storage", () => storage);

const { GET } = await import("./route");

const token = "0123456789abcdef0123456789abcdef";
const s3 = { provider: "s3", endpoint: "https://s3.invalid", bucket: "medos" };
const get = (raw: string) =>
  GET(new Request(`http://medos.test/api/calendar/${raw}`), {
    params: Promise.resolve({ token: raw }),
  });

beforeEach(() => {
  storage.storageConfigFromEnv.mockReturnValue(s3);
  storage.readCalendarFeed.mockResolvedValue(
    new TextEncoder().encode("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n"),
  );
});
afterEach(() => vi.clearAllMocks());

describe("GET /api/calendar/[token]", () => {
  it("serves the feed as an uncached-by-robots calendar, with or without .ics", async () => {
    for (const raw of [token, `${token}.ics`]) {
      const response = await get(raw);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      expect(response.headers.get("content-disposition")).toContain("euc-confirmed.ics");
      expect(await response.text()).toContain("BEGIN:VCALENDAR");
    }
    expect(storage.readCalendarFeed).toHaveBeenCalledWith(s3, token);
  });

  it("answers 404 for a malformed token without reading storage or configuration", async () => {
    for (const raw of [
      "short",
      token.toUpperCase(),
      `${token}0`,
      `../${token}`,
      `${token}.ics.ics`,
    ]) {
      const response = await get(raw);
      expect(response.status, raw).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    expect(storage.storageConfigFromEnv).not.toHaveBeenCalled();
    expect(storage.readCalendarFeed).not.toHaveBeenCalled();
  });

  it("answers 404 when storage is not configured, or is a local folder", async () => {
    storage.storageConfigFromEnv.mockImplementationOnce(() => {
      throw new Error("STORAGE_PROVIDER is invalid");
    });
    expect((await get(token)).status).toBe(404);
    storage.storageConfigFromEnv.mockReturnValueOnce({ provider: "local", directory: null });
    expect((await get(token)).status).toBe(404);
    expect(storage.readCalendarFeed).not.toHaveBeenCalled();
  });

  it("answers 404 for a feed that does not exist and 502 when storage fails", async () => {
    storage.readCalendarFeed.mockResolvedValueOnce(null);
    expect((await get(token)).status).toBe(404);

    storage.readCalendarFeed.mockRejectedValueOnce(new Error("HTTP 500"));
    const failed = await get(token);
    expect(failed.status).toBe(502);
    expect(failed.headers.get("cache-control")).toBe("no-store");
    expect(await failed.text()).not.toContain("HTTP 500");
  });
});
