// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { config, proxy } from "./proxy";
import { SECURITY_HEADERS, contentSecurityPolicy, createNonce } from "./server/security-headers";

/*
 * The first line of the private boundary (cookie check only; every handler
 * still verifies the session) and the per-request Content Security Policy.
 */

const SESSION = "medos.session_token=signed.value";
const request = (path: string, cookie?: string) =>
  new NextRequest(`http://medos.test${path}`, { headers: cookie ? { cookie } : {} });
const nonceOf = (policy: string | null) => policy?.match(/'nonce-([^']+)'/)?.[1];

describe("proxy", () => {
  it("sends a visitor without a session to the login page, keeping where they were going", () => {
    const response = proxy(request("/courses/pharmacology?tab=mcq"));
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/courses/pharmacology?tab=mcq");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'self'");
  });

  it("answers 401 JSON, never a redirect, for private API routes without a session", async () => {
    const response = proxy(request("/api/export?format=json"));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ error: "Authentication required." });
  });

  it("lets public pages, auth endpoints and the calendar feed through without a session", () => {
    for (const path of [
      "/",
      "/login",
      "/signup",
      "/welcome/today.webp",
      "/api/auth/get-session",
      "/api/calendar/0123456789abcdef0123456789abcdef.ics",
    ]) {
      const response = proxy(request(path));
      expect(response.headers.get("location"), path).toBeNull();
      expect(response.status, path).toBe(200);
    }
  });

  it("does not treat a look-alike calendar address as public", () => {
    expect(proxy(request("/api/calendar/not-a-token")).status).toBe(401);
  });

  it("lets a request with a session cookie through, also over https", () => {
    for (const url of ["/today", "/api/export"]) {
      const response = proxy(request(url, SESSION));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    }
    const secure = new NextRequest("https://medos.test/today", {
      headers: { cookie: "__Secure-medos.session_token=signed.value" },
    });
    const response = proxy(secure);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain("upgrade-insecure-requests");
  });

  it("gives every response a fresh nonce and passes the same nonce on to rendering", () => {
    const first = proxy(request("/today", SESSION));
    const second = proxy(request("/today", SESSION));
    const nonce = nonceOf(first.headers.get("content-security-policy"));
    expect(nonce).toBeTruthy();
    expect(nonce).not.toBe(nonceOf(second.headers.get("content-security-policy")));
    // NextResponse.next() forwards overridden request headers as x-middleware-request-*.
    expect(first.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
  });

  it("skips only build assets and the crawler file", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/_next/static/chunk.js")).toBe(false);
    expect(matcher.test("/robots.txt")).toBe(false);
    expect(matcher.test("/favicon.ico")).toBe(false);
    expect(matcher.test("/today")).toBe(true);
    expect(matcher.test("/api/export")).toBe(true);
  });
});

describe("security headers", () => {
  it("forbid framing, sniffing and indexing on every response", () => {
    const headers = Object.fromEntries(SECURITY_HEADERS.map(({ key, value }) => [key, value]));
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Robots-Tag"]).toBe("noindex, nofollow");
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Permissions-Policy"]).toContain("microphone=(self)");
  });

  it("allow eval only in development and upgrade requests only over https", () => {
    const production = contentSecurityPolicy("abc");
    expect(production).toContain(
      "script-src 'self' 'nonce-abc' 'strict-dynamic' 'wasm-unsafe-eval';",
    );
    expect(production).not.toContain("'unsafe-eval'");
    expect(production).not.toContain("upgrade-insecure-requests");
    expect(production).toContain("frame-ancestors 'none'");
    expect(production).toContain("object-src 'none'");

    expect(contentSecurityPolicy("abc", { development: true })).toContain(" 'unsafe-eval'");
    expect(contentSecurityPolicy("abc", { https: true })).toMatch(/; upgrade-insecure-requests$/);
  });

  it("make unguessable, header-safe nonces", () => {
    const nonces = new Set(Array.from({ length: 50 }, createNonce));
    expect(nonces.size).toBe(50);
    for (const nonce of nonces) expect(nonce).toMatch(/^[A-Za-z0-9+/=]{40,}$/);
  });
});
