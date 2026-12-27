import { describe, expect, it } from "vitest";

import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("defaults to no AI provider", () => {
    expect(parseEnv({}).AI_PROVIDER).toBe("none");
  });

  it("treats empty values as unset", () => {
    expect(parseEnv({ AI_PROVIDER: "", APP_URL: "" })).toMatchObject({ AI_PROVIDER: "none" });
  });

  it("accepts a valid configuration", () => {
    const env = parseEnv({
      NODE_ENV: "production",
      AI_PROVIDER: "none",
      APP_URL: "https://medos.example",
    });
    expect(env).toEqual({
      NODE_ENV: "production",
      AI_PROVIDER: "none",
      AI_DAILY_LIMIT: 50,
      APP_URL: "https://medos.example",
      DEV_FIXTURE_LECTURES: false,
      ELEVENLABS_MODEL: "eleven_v3",
      ELEVENLABS_VOICE_A: "EXAVITQu4vr4xnSDxMaL",
      ELEVENLABS_VOICE_B: "JBFqnCBsd6RMkjVDRZzb",
    });
  });

  it("limits Ask AI to 50 questions a day unless configured", () => {
    expect(parseEnv({}).AI_DAILY_LIMIT).toBe(50);
    expect(parseEnv({ AI_DAILY_LIMIT: "0" }).AI_DAILY_LIMIT).toBe(0);
    expect(() => parseEnv({ AI_DAILY_LIMIT: "-1" })).toThrowError(/AI_DAILY_LIMIT/);
  });

  it("leaves natural podcast voices off without an ElevenLabs key", () => {
    expect(parseEnv({}).ELEVENLABS_API_KEY).toBeUndefined();
  });

  it("keeps fixture lectures off unless explicitly enabled", () => {
    expect(parseEnv({}).DEV_FIXTURE_LECTURES).toBe(false);
    expect(parseEnv({ DEV_FIXTURE_LECTURES: "true" }).DEV_FIXTURE_LECTURES).toBe(true);
    expect(() => parseEnv({ DEV_FIXTURE_LECTURES: "yes" })).toThrowError(/DEV_FIXTURE_LECTURES/);
  });

  it("rejects an unsupported AI provider with an actionable message", () => {
    expect(() => parseEnv({ AI_PROVIDER: "gpt" })).toThrowError(/AI_PROVIDER/);
    expect(() => parseEnv({ AI_PROVIDER: "gpt" })).toThrowError(/\.env\.example/);
  });

  it("rejects a malformed APP_URL", () => {
    expect(() => parseEnv({ APP_URL: "not a url" })).toThrowError(/APP_URL/);
  });
});
