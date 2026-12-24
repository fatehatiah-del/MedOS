// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The service worker (public/sw.js) exactly as the browser runs it, loaded
 * into a sandbox with an in-memory Cache Storage and a scripted network.
 * What it keeps, what it never keeps, and what it answers offline.
 */

const source = readFileSync(fileURLToPath(new URL("../../public/sw.js", import.meta.url)), "utf8");
const ORIGIN = "https://medos.test";

/** A minimal Request: the browser's own cannot be built with mode "navigate". */
interface FakeRequest {
  url: string;
  method: string;
  mode: string;
}

const request = (path: string, init: Partial<FakeRequest> = {}): FakeRequest => ({
  url: path.startsWith("http") ? path : `${ORIGIN}${path}`,
  method: "GET",
  mode: "cors",
  ...init,
});
const page = (path: string) => request(path, { mode: "navigate" });

/** A response as the network gives it: same-origin ("basic"), optionally redirected. */
function networkResponse(body: string, { status = 200, redirected = false } = {}) {
  const response = new Response(body, { status });
  Object.defineProperty(response, "type", { value: "basic" });
  Object.defineProperty(response, "redirected", { value: redirected });
  return response;
}

class FakeCache {
  entries = new Map<string, Response>();
  async match(key: FakeRequest | string) {
    const url = typeof key === "string" ? new URL(key, ORIGIN).href : key.url;
    return this.entries.get(url)?.clone();
  }
  async put(key: FakeRequest, response: Response) {
    this.entries.set(key.url, response);
  }
  async delete(key: FakeRequest | string) {
    return this.entries.delete(typeof key === "string" ? new URL(key, ORIGIN).href : key.url);
  }
  async keys() {
    return [...this.entries.keys()].map((url) => request(url));
  }
  async addAll(paths: string[]) {
    for (const path of paths) {
      const response = await network(request(path));
      this.entries.set(new URL(path, ORIGIN).href, response);
    }
  }
}

class FakeCacheStorage {
  stores = new Map<string, FakeCache>();
  async open(name: string) {
    const store = this.stores.get(name) ?? new FakeCache();
    this.stores.set(name, store);
    return store;
  }
  async keys() {
    return [...this.stores.keys()];
  }
  async delete(name: string) {
    return this.stores.delete(name);
  }
  async match(key: FakeRequest | string) {
    for (const store of this.stores.values()) {
      const found = await store.match(key);
      if (found) return found;
    }
    return undefined;
  }
}

let network: (request: FakeRequest) => Promise<Response>;
let cacheStorage: FakeCacheStorage;
let listeners: Record<string, (event: unknown) => void>;
let self: Record<string, unknown> & {
  __medos: {
    CACHES: Record<"static" | "pages" | "decks" | "media", string>;
    LIMITS: Record<string, number>;
    OFFLINE_URL: string;
    routeFor: (request: FakeRequest) => string | null;
  };
};

function load() {
  listeners = {};
  cacheStorage = new FakeCacheStorage();
  self = {
    location: new URL(ORIGIN),
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners[type] = listener;
    },
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined) },
  } as unknown as typeof self;
  vm.runInNewContext(source, {
    self,
    caches: cacheStorage,
    fetch: (input: FakeRequest) => network(input),
    Response,
    URL,
    JSON,
    Promise,
    Object,
    Math,
    Boolean,
  });
}

async function lifecycle(type: "install" | "activate") {
  let work: Promise<unknown> = Promise.resolve();
  listeners[type]?.({ waitUntil: (promise: Promise<unknown>) => (work = promise) });
  await work;
}

/** Dispatches a fetch; undefined when the worker leaves the request to the browser. */
async function dispatch(input: FakeRequest): Promise<Response | undefined> {
  let answered: Promise<Response> | undefined;
  listeners.fetch?.({
    request: input,
    respondWith: (promise: Promise<Response>) => (answered = promise),
  });
  return answered;
}

const offlineNetwork = async () => {
  throw new TypeError("Failed to fetch");
};

const DECK = "/api/study-decks/pharmacology";
const MEDIA = `/api/resources/0b8d3c63-5c3a-4b44-9a35-9c1b3e3f7a10/media/${"a".repeat(64)}`;

beforeEach(() => {
  network = vi.fn(async (input: FakeRequest) =>
    networkResponse(`network ${new URL(input.url).pathname}`),
  );
  load();
});

describe("routing", () => {
  it("handles only same-origin GETs, and never authentication or other APIs", () => {
    const { routeFor } = self.__medos;
    expect(routeFor(request("/_next/static/chunks/app.js"))).toBe("static");
    expect(routeFor(request("/brand/clinical-heart/icon-192.png"))).toBe("static");
    expect(routeFor(request("/offline.html"))).toBe("static");
    expect(routeFor(request(DECK))).toBe("decks");
    expect(routeFor(request(MEDIA))).toBe("media");
    expect(routeFor(page("/courses/pharmacology/exam"))).toBe("pages");

    expect(routeFor(request(DECK, { method: "POST" }))).toBeNull();
    expect(routeFor(request("/today", { method: "POST", mode: "navigate" }))).toBeNull();
    expect(routeFor(request("/api/auth/get-session"))).toBeNull();
    expect(routeFor(page("/api/auth/callback/google"))).toBeNull();
    expect(routeFor(request("/api/export?format=json"))).toBeNull();
    expect(routeFor(page("/api/export?format=json"))).toBeNull();
    expect(routeFor(request("/api/resources/x/file"))).toBeNull();
    expect(routeFor(request("/api/resources/x/media/not-a-hash"))).toBeNull();
    expect(routeFor(request("/api/study-decks/a/b"))).toBeNull();
    expect(routeFor(request("/_next/image?url=x"))).toBeNull();
    expect(routeFor(request("/today?_rsc=abc"))).toBeNull(); // client navigation data
    expect(routeFor(request("https://other.example/_next/static/x.js"))).toBeNull();
  });

  it("leaves unhandled requests to the browser", async () => {
    expect(await dispatch(request("/api/export"))).toBeUndefined();
    expect(await dispatch(request(DECK, { method: "POST" }))).toBeUndefined();
    expect(network).not.toHaveBeenCalled();
  });
});

describe("installing and updating", () => {
  it("stores the offline page and icons, then takes over at once", async () => {
    await lifecycle("install");
    const store = await cacheStorage.open(self.__medos.CACHES.static);
    expect([...store.entries.keys()]).toEqual([
      `${ORIGIN}/offline.html`,
      `${ORIGIN}/brand/clinical-heart/favicon.svg`,
      `${ORIGIN}/brand/clinical-heart/icon-192.png`,
    ]);
    expect(self.skipWaiting).toHaveBeenCalled();
  });

  it("deletes the caches of older versions only", async () => {
    await cacheStorage.open("medos-pages-v0");
    await cacheStorage.open("medos-static-v0");
    await cacheStorage.open(self.__medos.CACHES.decks);
    await cacheStorage.open("someone-elses-cache");
    await lifecycle("activate");
    expect((await cacheStorage.keys()).sort()).toEqual(
      [self.__medos.CACHES.decks, "someone-elses-cache"].sort(),
    );
    expect((self.clients as { claim: () => void }).claim).toHaveBeenCalled();
  });
});

describe("build assets and images: cache first", () => {
  it("fetches once, then answers from the cache", async () => {
    const asset = request("/_next/static/chunks/app-123.js");
    expect(await (await dispatch(asset))?.text()).toBe("network /_next/static/chunks/app-123.js");
    network = offlineNetwork;
    expect(await (await dispatch(asset))?.text()).toBe("network /_next/static/chunks/app-123.js");
  });

  it("keeps hash-addressed images for offline use, but not failed ones", async () => {
    network = vi.fn(async () => networkResponse("nope", { status: 404 }));
    expect((await dispatch(request(MEDIA)))?.status).toBe(404);
    network = vi.fn(async () => networkResponse("image"));
    await dispatch(request(MEDIA));
    network = offlineNetwork;
    expect(await (await dispatch(request(MEDIA)))?.text()).toBe("image");
  });

  it("keeps at most the limit, dropping the oldest", async () => {
    const limit = self.__medos.LIMITS.static ?? 0;
    for (let index = 0; index < limit + 2; index += 1) {
      await dispatch(request(`/_next/static/chunks/${index}.js`));
    }
    const store = await cacheStorage.open(self.__medos.CACHES.static);
    expect(store.entries.size).toBe(limit);
    expect(store.entries.has(`${ORIGIN}/_next/static/chunks/0.js`)).toBe(false);
    expect(store.entries.has(`${ORIGIN}/_next/static/chunks/${limit + 1}.js`)).toBe(true);
  });
});

describe("study decks: network first, the last copy offline", () => {
  it("serves the network's deck and falls back to it when offline", async () => {
    network = vi.fn(async () => networkResponse('{"version":1}'));
    expect(await (await dispatch(request(DECK)))?.text()).toBe('{"version":1}');
    network = vi.fn(async () => networkResponse('{"version":1,"new":true}'));
    expect(await (await dispatch(request(DECK)))?.text()).toBe('{"version":1,"new":true}');
    network = offlineNetwork;
    expect(await (await dispatch(request(DECK)))?.text()).toBe('{"version":1,"new":true}');
  });

  it("answers 503 offline when no copy exists", async () => {
    network = offlineNetwork;
    const response = await dispatch(request(DECK));
    expect(response?.status).toBe(503);
    expect(await response?.json()).toEqual({ error: "offline" });
  });

  it("forgets the copy once the server says the user is signed out", async () => {
    await dispatch(request(DECK));
    network = vi.fn(async () => networkResponse("{}", { status: 401 }));
    expect((await dispatch(request(DECK)))?.status).toBe(401);
    network = offlineNetwork;
    expect((await dispatch(request(DECK)))?.status).toBe(503);
  });
});

describe("pages: network first, then the saved page, then the offline page", () => {
  it("keeps visited pages for offline reading", async () => {
    await dispatch(page("/courses/pharmacology/exam"));
    network = offlineNetwork;
    expect(await (await dispatch(page("/courses/pharmacology/exam")))?.text()).toBe(
      "network /courses/pharmacology/exam",
    );
  });

  it("shows the offline page for a page never opened", async () => {
    await lifecycle("install");
    network = offlineNetwork;
    expect(await (await dispatch(page("/statistics")))?.text()).toBe("network /offline.html");
  });

  it("answers plainly offline before the offline page is stored", async () => {
    network = offlineNetwork;
    const response = await dispatch(page("/statistics"));
    expect(response?.status).toBe(503);
  });

  it("never keeps a redirect (a signed-out visit), an error, or the sign-in pages", async () => {
    network = vi.fn(async () => networkResponse("login form", { redirected: true }));
    await dispatch(page("/today"));
    network = vi.fn(async () => networkResponse("boom", { status: 500 }));
    await dispatch(page("/calendar"));
    network = vi.fn(async () => networkResponse("login"));
    await dispatch(page("/login"));
    const store = await cacheStorage.open(self.__medos.CACHES.pages);
    expect(store.entries.size).toBe(0);
  });
});
