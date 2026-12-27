// @vitest-environment node
import { ObjectMissingError } from "@medos/storage";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Podcast audio. ElevenLabs is never called: `speakDialogue` is replaced, and
 * signing uses a test secret. The signature checks are the real ones.
 */

vi.mock("server-only", () => ({}));
vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-podcast-route");

const session = vi.hoisted(() => ({ getCurrentUser: vi.fn() }));
const storage = vi.hoisted(() => ({ getObjectStore: vi.fn() }));
const voices = vi.hoisted(() => ({ voicesConfigured: vi.fn(), speakDialogue: vi.fn() }));
vi.mock("@/server/session", () => session);
vi.mock("@/server/storage", () => storage);
vi.mock("@/server/podcast-voices", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...voices,
}));

const { VoiceError, audioKey, signTurns } = await import("@/server/podcast-voices");
const { POST } = await import("./route");

const turns = [
  { host: "A" as const, text: "What does a raised troponin mean?" },
  { host: "B" as const, text: "Damage to heart muscle cells." },
  { host: "A" as const, text: "Is it specific for infarction?" },
  { host: "B" as const, text: "No, myocarditis and sepsis raise it too." },
];
const MP3 = new Uint8Array([0xff, 0xfb, 0x90, 0x00]);

let objects: Map<string, Uint8Array>;
let store: { read: ReturnType<typeof vi.fn>; putBytes: ReturnType<typeof vi.fn> };

beforeEach(() => {
  objects = new Map();
  store = {
    read: vi.fn(async (key: string) => {
      const bytes = objects.get(key);
      if (!bytes) throw new ObjectMissingError(key);
      return bytes;
    }),
    putBytes: vi.fn(async (key: string, bytes: Uint8Array) => void objects.set(key, bytes)),
  };
  storage.getObjectStore.mockReturnValue(store);
  session.getCurrentUser.mockResolvedValue({ id: "u-1", email: "a@b.test", displayName: "A" });
  voices.voicesConfigured.mockReturnValue(true);
  voices.speakDialogue.mockResolvedValue(MP3);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function post(body: unknown, headers: Record<string, string> = {}, signal?: AbortSignal) {
  return POST(
    new Request("http://medos.test/api/podcasts/audio", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "content-type": "application/json", ...headers },
      signal,
    }),
  );
}
const signed = () => ({ turns, signature: signTurns(turns)! });

describe("POST /api/podcasts/audio", () => {
  it("voices a signed dialogue once, then replays it from storage", async () => {
    const first = await post(signed(), { origin: "http://medos.test" });
    expect(first.status).toBe(200);
    expect(first.headers.get("content-type")).toBe("audio/mpeg");
    expect(first.headers.get("content-length")).toBe(String(MP3.length));
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(MP3);
    expect(objects.get(audioKey(turns))).toEqual(MP3);

    const again = await post(signed());
    expect(again.status).toBe(200);
    expect(voices.speakDialogue).toHaveBeenCalledOnce();
  });

  it("refuses other sites, anonymous callers and an unconfigured server", async () => {
    expect((await post(signed(), { origin: "https://evil.test" })).status).toBe(403);

    session.getCurrentUser.mockResolvedValueOnce(null);
    expect((await post(signed())).status).toBe(401);

    voices.voicesConfigured.mockReturnValueOnce(false);
    expect((await post(signed())).status).toBe(503);
    expect(voices.speakDialogue).not.toHaveBeenCalled();
  });

  it("refuses unsigned, tampered and malformed dialogues without spending credits", async () => {
    const { signature } = signed();
    const tampered = turns.map((turn, index) =>
      index === 1 ? { ...turn, text: "Anything." } : turn,
    );
    for (const body of [
      "not json",
      {},
      { turns, signature: "0".repeat(64) },
      { turns: tampered, signature },
      { turns: turns.slice(0, 3), signature: signTurns(turns.slice(0, 3)) },
      { turns: [...turns, { host: "C", text: "x" }], signature },
      { turns, signature: "not-hex" },
    ]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(voices.speakDialogue).not.toHaveBeenCalled();
  });

  it("still plays the episode when the replay cache cannot be read or written", async () => {
    store.read.mockRejectedValueOnce(new Error("network"));
    store.putBytes.mockRejectedValueOnce(new Error("disk full"));
    const response = await post(signed());
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(MP3);
  });

  it("passes on ElevenLabs' own explanation and hides other failures", async () => {
    voices.speakDialogue.mockRejectedValueOnce(new VoiceError("The ElevenLabs key was rejected."));
    const rejected = await post(signed());
    expect(rejected.status).toBe(502);
    expect(await rejected.text()).toBe("The ElevenLabs key was rejected.");

    voices.speakDialogue.mockRejectedValueOnce(new Error("socket hang up"));
    const failed = await post(signed());
    expect(failed.status).toBe(502);
    expect(await failed.text()).not.toContain("socket");
  });

  it("answers 499 when the listener cancels", async () => {
    const controller = new AbortController();
    voices.speakDialogue.mockImplementationOnce(async () => {
      controller.abort();
      throw new Error("aborted");
    });
    expect((await post(signed(), {}, controller.signal)).status).toBe(499);
  });
});
