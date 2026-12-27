// @vitest-environment node
import { createHash } from "node:crypto";

import { ObjectMissingError } from "@medos/storage";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NOTEBOOK_IMAGE_MAX_BYTES } from "@/features/notebook/document";

/*
 * The notebook image routes: upload (POST), serving one image (GET [hash])
 * and the vocabulary used by autocorrect. The session and object storage are
 * replaced with in-memory fakes; everything else is the real code.
 */

const session = vi.hoisted(() => ({ getOptionalUserScope: vi.fn() }));
const storage = vi.hoisted(() => ({ getObjectStore: vi.fn() }));
vi.mock("@/server/session", () => session);
vi.mock("@/server/storage", () => storage);

const upload = await import("./route");
const image = await import("./[hash]/route");
const vocabulary = await import("../notebook-vocabulary/route");

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

let objects: Map<string, Uint8Array>;
let store: { putBytes: ReturnType<typeof vi.fn>; read: ReturnType<typeof vi.fn> };
let scope: {
  notebooks: {
    recordImage: ReturnType<typeof vi.fn>;
    image: ReturnType<typeof vi.fn>;
    vocabulary: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => {
  objects = new Map();
  store = {
    putBytes: vi.fn(async (key: string, bytes: Uint8Array) => void objects.set(key, bytes)),
    read: vi.fn(async (key: string) => {
      const bytes = objects.get(key);
      if (!bytes) throw new ObjectMissingError(key);
      return bytes;
    }),
  };
  scope = {
    notebooks: {
      recordImage: vi.fn(async () => undefined),
      image: vi.fn(async () => null),
      vocabulary: vi.fn(async () => ["ethosuximide", "valproate"]),
    },
  };
  storage.getObjectStore.mockReturnValue(store);
  session.getOptionalUserScope.mockResolvedValue(scope);
});
afterEach(() => vi.clearAllMocks());

function post(body: FormData | string, headers: Record<string, string> = {}) {
  return upload.POST(
    new Request("http://medos.test/api/notebook-images", { method: "POST", body, headers }),
  );
}
const form = (bytes: Uint8Array<ArrayBuffer> | null, name = "image") => {
  const data = new FormData();
  if (bytes) data.set(name, new File([bytes], "pasted.png"));
  return data;
};

describe("POST /api/notebook-images", () => {
  it("stores the image by content and records it as the user's", async () => {
    const response = await post(form(PNG), { origin: "http://medos.test" });
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const hash = sha(PNG);
    expect(await response.json()).toEqual({ src: `/api/notebook-images/${hash}` });
    expect(objects.get(`sha256/${hash}`)).toEqual(PNG);
    expect(scope.notebooks.recordImage).toHaveBeenCalledWith({
      contentHash: hash,
      storageKey: `sha256/${hash}`,
      mimeType: "image/png",
      sizeBytes: PNG.byteLength,
    });
  });

  it("refuses other sites before checking the session", async () => {
    const response = await post(form(PNG), { origin: "https://evil.test" });
    expect(response.status).toBe(403);
    expect(session.getOptionalUserScope).not.toHaveBeenCalled();
  });

  it("answers 401 without a session", async () => {
    session.getOptionalUserScope.mockResolvedValueOnce(null);
    expect((await post(form(PNG))).status).toBe(401);
    expect(store.putBytes).not.toHaveBeenCalled();
  });

  it("rejects missing, empty, oversized and non-image uploads", async () => {
    expect((await post(form(null))).status).toBe(400);
    expect((await post(form(PNG, "file"))).status).toBe(400);
    expect((await post(form(new Uint8Array()))).status).toBe(400);
    expect((await post("not a form", { "content-type": "text/plain" })).status).toBe(400);

    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>");
    expect((await post(form(svg))).status).toBe(415);

    const huge = new Uint8Array(NOTEBOOK_IMAGE_MAX_BYTES + 1);
    huge.set(PNG);
    expect((await post(form(huge))).status).toBe(413);
    expect(
      (await post(form(PNG), { "content-length": String(NOTEBOOK_IMAGE_MAX_BYTES * 2) })).status,
    ).toBe(413);
    expect(store.putBytes).not.toHaveBeenCalled();
  });

  it("answers 500 when storage or the database fails", async () => {
    store.putBytes.mockRejectedValueOnce(new Error("disk full"));
    expect((await post(form(PNG))).status).toBe(500);
    scope.notebooks.recordImage.mockRejectedValueOnce(new Error("db down"));
    expect((await post(form(PNG))).status).toBe(500);
  });
});

describe("GET /api/notebook-images/[hash]", () => {
  const get = (hash: string) =>
    image.GET(new Request(`http://medos.test/api/notebook-images/${hash}`), {
      params: Promise.resolve({ hash }),
    });
  const recorded = (bytes: Uint8Array, mimeType = "image/png") => {
    const hash = sha(bytes);
    objects.set(`sha256/${hash}`, bytes);
    scope.notebooks.image.mockResolvedValue({
      contentHash: hash,
      storageKey: `sha256/${hash}`,
      mimeType,
    });
    return hash;
  };

  it("serves the user's own image privately, sandboxed and with its recorded type", async () => {
    const hash = recorded(PNG);
    const response = await get(hash);
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(scope.notebooks.image).toHaveBeenCalledWith(hash);
  });

  it("answers 401 without a session and 404 for images that are not the user's", async () => {
    session.getOptionalUserScope.mockResolvedValueOnce(null);
    expect((await get(sha(PNG))).status).toBe(401);
    expect((await get(sha(PNG))).status).toBe(404);
  });

  it("answers 404 when the recorded file is missing from storage", async () => {
    const hash = recorded(PNG);
    objects.clear();
    expect((await get(hash)).status).toBe(404);
  });

  it("refuses to serve bytes that no longer match their hash or type", async () => {
    const hash = recorded(PNG);
    objects.set(`sha256/${hash}`, new Uint8Array([...PNG, 9]));
    expect((await get(hash)).status).toBe(500);

    recorded(PNG, "image/jpeg");
    expect((await get(sha(PNG))).status).toBe(500);
  });

  it("answers 500 when storage fails for another reason", async () => {
    const hash = recorded(PNG);
    store.read.mockRejectedValueOnce(new Error("network"));
    expect((await get(hash)).status).toBe(500);
  });
});

describe("GET /api/notebook-vocabulary", () => {
  it("returns the user's words privately, and 401 without a session", async () => {
    const response = await vocabulary.GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ words: ["ethosuximide", "valproate"] });

    session.getOptionalUserScope.mockResolvedValueOnce(null);
    expect((await vocabulary.GET()).status).toBe(401);
  });
});
