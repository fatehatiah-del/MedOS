// @vitest-environment node
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { isPublicPath } from "@/server/auth/routes";

import manifest from "./manifest";

/* The web app manifest: installable, and pointing only at files that exist and are public. */

const publicDir = fileURLToPath(new URL("../../public", import.meta.url));

describe("the web app manifest", () => {
  const value = manifest();

  it("describes an installable, full-screen app that opens on Today", () => {
    expect(value).toMatchObject({
      name: "Med OS",
      short_name: "Med OS",
      start_url: "/today",
      scope: "/",
      display: "standalone",
    });
  });

  it("lists icons of the sizes browsers require, which exist and are public", () => {
    const sizes = value.icons?.map((icon) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    for (const icon of value.icons ?? []) {
      expect(existsSync(`${publicDir}${icon.src}`), icon.src).toBe(true);
      expect(isPublicPath(icon.src), icon.src).toBe(true);
    }
  });

  it("ships the service worker and offline page it relies on", () => {
    expect(existsSync(`${publicDir}/sw.js`)).toBe(true);
    expect(existsSync(`${publicDir}/offline.html`)).toBe(true);
  });
});
