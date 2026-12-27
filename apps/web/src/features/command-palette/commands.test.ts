// @vitest-environment node
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

import { PRIMARY_NAV, SETTINGS_NAV } from "@/config/navigation";
import { type MessageKey, type MessageParams, translate } from "@/i18n/catalog";

import {
  buildCommands,
  filterCommands,
  foldQuery,
  isPaletteShortcut,
  matchScore,
  moveActive,
  searchHref,
} from "./commands";

const tEn = (key: MessageKey, params?: MessageParams) => translate("en", key, params);
const tDe = (key: MessageKey, params?: MessageParams) => translate("de", key, params);
const courses = [
  { slug: "pharmacology", shortName: "Pharm I", colorToken: null },
  { slug: "public-health", shortName: "Public Health", colorToken: null },
];
const commands = buildCommands(tEn, courses);
const searchLabel = (query: string) => tEn("palette.searchFor", { query });
const hrefsFor = (query: string) => filterCommands(commands, query, searchLabel).map((c) => c.href);

/** Every signed-in page with its own address: app/(app)/**\/page.tsx without dynamic segments. */
function staticAppRoutes(): string[] {
  const root = join(__dirname, "..", "..", "app", "(app)");
  const routes: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith("[")) walk(join(dir, entry.name));
      if (entry.isFile() && entry.name === "page.tsx") {
        routes.push(`/${relative(root, dir).split(sep).join("/")}`);
      }
    }
  };
  walk(root);
  return routes.sort();
}

describe("buildCommands", () => {
  it("covers every signed-in page that has its own address", () => {
    const routes = staticAppRoutes();
    expect(routes.length).toBeGreaterThan(15);
    const hrefs = new Set(commands.map((command) => command.href));
    for (const route of routes) expect(hrefs.has(route), route).toBe(true);
  });

  it("includes the study tools by name", () => {
    const hrefs = commands.map((command) => command.href);
    for (const href of [
      "/smart-study",
      "/readiness",
      "/calculators",
      "/exam-countdown",
      "/clinical-reasoning",
      "/pattern-practice",
      "/cases",
    ]) {
      expect(hrefs, href).toContain(href);
    }
  });

  it("lists the navigation in order, then the inner pages, then the courses", () => {
    expect(commands.slice(0, PRIMARY_NAV.length + 1).map((c) => c.href)).toEqual(
      [...PRIMARY_NAV, SETTINGS_NAV].map((item) => item.href),
    );
    expect(commands.slice(-2).map((c) => [c.group, c.href, c.label])).toEqual([
      ["courses", "/courses/pharmacology", "Pharm I"],
      ["courses", "/courses/public-health", "Public Health"],
    ]);
    expect(new Set(commands.map((c) => c.id)).size).toBe(commands.length);
  });

  it("labels commands in the interface language", () => {
    const german = buildCommands(tDe, []);
    const label = (href: string) => german.find((c) => c.href === href)?.label;
    expect(label("/smart-study")).toBe("Smartes Lernen");
    expect(label("/calculators")).toBe(tDe("nav.calculators"));
    expect(label("/flashcards/image-occlusion")).toBe("Bildverdeckung");
    expect(commands.find((c) => c.href === "/import-check")?.label).toBe("Check a Deck File");
  });
});

describe("filterCommands", () => {
  it("shows every command without a query", () => {
    expect(filterCommands(commands, "  ", searchLabel)).toEqual(commands);
  });

  it("ranks label starts first, then word starts, keeping navigation order on ties", () => {
    const found = hrefsFor("clin");
    expect(found.slice(0, 3)).toEqual(["/clinical-reasoning", "/cases", "/search/clinical"]);
    expect(found.at(-1)).toBe("/search?q=clin");
  });

  it("matches labels in both languages, without accents, and addresses", () => {
    expect(hrefsFor("Rechner")[0]).toBe("/calculators");
    expect(hrefsFor("prufung")[0]).toBe("/exam-countdown");
    expect(hrefsFor("Prüfungs")[0]).toBe("/exam-countdown");
    expect(hrefsFor("pattern-practice")[0]).toBe("/pattern-practice");
    expect(hrefsFor("public")[0]).toBe("/courses/public-health");
  });

  it("ends with a search of the study material for the query", () => {
    const shown = filterCommands(commands, " beta blockers ", searchLabel);
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({
      group: "search",
      href: "/search?q=beta%20blockers",
      label: "Search study material for “beta blockers”",
    });
    expect(searchHref("a&b?c")).toBe("/search?q=a%26b%3Fc");
  });

  it("scores no match as zero", () => {
    expect(matchScore(commands[0]!, foldQuery("zzz"))).toBe(0);
  });
});

describe("isPaletteShortcut", () => {
  it("takes Ctrl+K and ⌘K, in either case", () => {
    expect(isPaletteShortcut({ key: "k", ctrlKey: true })).toBe(true);
    expect(isPaletteShortcut({ key: "K", metaKey: true })).toBe(true);
  });

  it("leaves other combinations alone", () => {
    expect(isPaletteShortcut({ key: "k" })).toBe(false);
    expect(isPaletteShortcut({ key: "k", ctrlKey: true, altKey: true })).toBe(false);
    expect(isPaletteShortcut({ key: "K", ctrlKey: true, shiftKey: true })).toBe(false);
    expect(isPaletteShortcut({ key: "z", ctrlKey: true })).toBe(false);
  });
});

describe("moveActive", () => {
  it("wraps at both ends", () => {
    expect(moveActive(0, 3, -1)).toBe(2);
    expect(moveActive(2, 3, 1)).toBe(0);
    expect(moveActive(1, 3, 1)).toBe(2);
    expect(moveActive(0, 0, 1)).toBe(0);
  });
});
