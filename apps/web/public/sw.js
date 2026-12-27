/*
 * MedOS service worker: offline-first study.
 *
 * What it keeps, and how:
 * - Build assets (/_next/static, hashed and immutable), brand icons and the
 *   offline page: cache first.
 * - Study decks (/api/study-decks/<course>), the questions of the exam
 *   simulation: network first, falling back to the last copy when offline.
 * - Question and figure images (/api/resources/<id>/media/<sha256>), addressed
 *   by their hash so they never change: cache first.
 * - Pages the user opens: network first, falling back to the last copy of
 *   that page, then to /offline.html.
 *
 * What it never touches: anything that is not a same-origin GET (form posts,
 * Server Functions, uploads), the authentication endpoints, any other API,
 * and responses that are redirects or errors (a signed-out page is never
 * kept). Private copies (pages, decks, images) are deleted when the user
 * signs out (src/features/offline/clear-offline-data.ts).
 *
 * Plain JavaScript with no build step, so the file is exactly what runs. Its
 * behaviour is tested in src/pwa/service-worker.test.ts.
 */

const VERSION = "v1";
const CACHES = {
  static: `medos-static-${VERSION}`,
  pages: `medos-pages-${VERSION}`,
  decks: `medos-decks-${VERSION}`,
  media: `medos-media-${VERSION}`,
};
/** Entries kept per cache; the oldest go first. */
const LIMITS = { static: 400, pages: 80, decks: 20, media: 400 };
const OFFLINE_URL = "/offline.html";
const PRECACHE = [
  OFFLINE_URL,
  "/brand/clinical-heart/favicon.svg",
  "/brand/clinical-heart/icon-192.png",
];

const DECK_PATH = /^\/api\/study-decks\/[^/]+$/;
const MEDIA_PATH = /^\/api\/resources\/[^/]+\/media\/[0-9a-f]{64}$/;
const NO_PAGE_CACHE = ["/login", "/signup"];

/** Which strategy a request gets, or null to leave it to the network. */
function routeFor(request) {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return null;
  const path = url.pathname;
  if (path === "/api/auth" || path.startsWith("/api/auth/")) return null;
  if (path.startsWith("/_next/static/") || path.startsWith("/brand/") || path === OFFLINE_URL) {
    return "static";
  }
  if (DECK_PATH.test(path)) return "decks";
  if (MEDIA_PATH.test(path)) return "media";
  if (path === "/api" || path.startsWith("/api/") || path.startsWith("/_next/")) return null;
  if (request.mode === "navigate") return "pages";
  return null;
}

/** Only complete, same-origin, non-redirected successes are kept. */
function keepable(response) {
  return (
    Boolean(response) &&
    response.status === 200 &&
    response.type === "basic" &&
    !response.redirected
  );
}

async function trim(name, limit) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (const request of keys.slice(0, Math.max(0, keys.length - limit))) {
    await cache.delete(request);
  }
}

async function put(kind, request, response) {
  const cache = await caches.open(CACHES[kind]);
  // Re-adding moves the entry to the end, so trimming drops the least recently stored.
  await cache.delete(request);
  await cache.put(request, response);
  await trim(CACHES[kind], LIMITS[kind]);
}

async function cacheFirst(kind, request) {
  const cache = await caches.open(CACHES[kind]);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (keepable(response)) await put(kind, request, response.clone());
  return response;
}

function offlineJson() {
  return new Response(JSON.stringify({ error: "offline" }), {
    status: 503,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function networkFirst(kind, request) {
  const cache = await caches.open(CACHES[kind]);
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (kind === "pages") {
      const offline = await caches.match(OFFLINE_URL);
      if (offline) return offline;
      return new Response("You are offline.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    if (kind === "decks") return offlineJson();
    throw error;
  }
  const path = new URL(request.url).pathname;
  if (keepable(response) && !(kind === "pages" && NO_PAGE_CACHE.includes(path))) {
    await put(kind, request, response.clone());
  } else if (response.status === 401 || response.status === 403 || response.status === 404) {
    // Signed out, or no longer the user's: the offline copy must not outlive it.
    await cache.delete(request);
  }
  return response;
}

function handle(request) {
  const kind = routeFor(request);
  if (kind === null) return null;
  return kind === "static" || kind === "media"
    ? cacheFirst(kind, request)
    : networkFirst(kind, request);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHES.static)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const current = new Set(Object.values(CACHES));
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("medos-") && !current.has(name))
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const response = handle(event.request);
  if (response) event.respondWith(response);
});

// Exposed for the tests, which load this file into a sandbox.
self.__medos = { CACHES, LIMITS, OFFLINE_URL, PRECACHE, routeFor };
