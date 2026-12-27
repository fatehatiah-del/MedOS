import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/*
 * Guards on what the browser downloads. Follows the static, non-type imports
 * of client modules the way the bundler does for packages marked
 * `"sideEffects": false`: a name imported from a barrel only pulls in the
 * module that defines it. Dynamic `import()` is not followed, because those
 * chunks load on demand, and neither are "use server" modules, which reach
 * the browser only as references.
 *
 * Measured on the production build (first-load JS, gzip): moving the
 * Markdown renderer behind `import()` took 42 kB off every signed-in page;
 * keeping zod out of the MCQ and Question Bank runners took a further 90 kB
 * off those pages; loading the statistics chart on demand took a further
 * 99 kB off /statistics.
 */

const SRC = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(SRC, "../../..");

const WORKSPACE: Record<string, string> = {
  "@medos/parsers/model": "packages/parsers/src/model/index.ts",
  "@medos/parsers": "packages/parsers/src/index.ts",
  "@medos/ui": "packages/ui/src/index.ts",
  "@medos/shared": "packages/shared/src/index.ts",
  "@medos/ai": "packages/ai/src/index.ts",
  "@medos/fsrs": "packages/fsrs/src/index.ts",
  "@medos/database": "packages/database/src/index.ts",
  "@medos/database/limits": "packages/database/src/limits.ts",
  "@medos/study-engine": "packages/study-engine/src/index.ts",
  "@medos/export": "packages/export/src/index.ts",
};

const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];

/** A local file for a specifier, or null for an external package. */
function resolveLocal(specifier: string, from: string): string | null {
  let base: string | null = null;
  if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
  else if (specifier.startsWith("@/")) base = join(SRC, specifier.slice(2));
  else if (WORKSPACE[specifier]) base = join(ROOT, WORKSPACE[specifier]);
  if (!base) return null;
  for (const extension of EXTENSIONS) {
    const file = base + extension;
    if (existsSync(file) && !file.endsWith("/")) {
      try {
        readFileSync(file);
        return file;
      } catch {
        // A directory: try the next candidate.
      }
    }
  }
  throw new Error(`Cannot resolve ${specifier} from ${from}`);
}

/** The bare package name of an external specifier ("react-markdown", "@scope/pkg"). */
const packageName = (specifier: string) =>
  specifier.startsWith("@")
    ? specifier.split("/").slice(0, 2).join("/")
    : (specifier.split("/")[0] ?? specifier);

interface ImportEntry {
  specifier: string;
  /** Value names imported; "*" for a side-effect or namespace import. */
  names: string[];
}

const stripComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

function valueImports(source: string): ImportEntry[] {
  const entries: ImportEntry[] = [];
  const clean = stripComments(source);
  for (const match of clean.matchAll(/^import\s+(type\s+)?([\s\S]*?)\s*from\s*"([^"]+)";/gm)) {
    const [, typeOnly, clause = "", specifier = ""] = match;
    if (typeOnly) continue;
    const names: string[] = [];
    const named = /\{([\s\S]*)\}/.exec(clause);
    if (named?.[1]) {
      for (const part of named[1].split(",")) {
        const item = part.trim();
        if (!item || item.startsWith("type ")) continue;
        names.push(item.split(/\s+as\s+/)[0]!.trim());
      }
    }
    const outside = clause
      .replace(/\{[\s\S]*\}/, "")
      .replace(/,/g, " ")
      .trim();
    if (outside) names.push(outside.startsWith("*") ? "*" : "default");
    if (names.length > 0) entries.push({ specifier, names });
  }
  for (const match of clean.matchAll(/^import\s+"([^"]+)";/gm)) {
    entries.push({ specifier: match[1]!, names: ["*"] });
  }
  return entries;
}

/** The module that defines `name`, following `export *` and `export { … } from`. */
function definingModule(file: string, name: string, seen = new Set<string>()): string | null {
  if (seen.has(file)) return null;
  seen.add(file);
  const source = stripComments(readFileSync(file, "utf8"));
  const declared = new RegExp(
    `^export\\s+(?:async\\s+)?(?:function\\*?|const|let|class|enum)\\s+${name}\\b`,
    "m",
  );
  if (declared.test(source)) return file;
  for (const match of source.matchAll(/^export\s*\{([^}]*)\}\s*from\s*"([^"]+)";/gm)) {
    const names = match[1]!.split(",").map((part) => part.trim().split(/\s+as\s+/));
    const hit = names.find((parts) => (parts[1] ?? parts[0]) === name);
    if (hit) {
      const target = resolveLocal(match[2]!, file);
      return target ? definingModule(target, hit[0]!, seen) : null;
    }
  }
  for (const match of source.matchAll(/^export\s*\*\s*from\s*"([^"]+)";/gm)) {
    const target = resolveLocal(match[1]!, file);
    const found = target ? definingModule(target, name, seen) : null;
    if (found) return found;
  }
  return null;
}

/** Every external package reachable from `entry` through static value imports. */
function reachablePackages(entry: string): Set<string> {
  const packages = new Set<string>();
  const visited = new Set<string>();
  const visit = (file: string) => {
    if (visited.has(file)) return;
    visited.add(file);
    const source = readFileSync(file, "utf8");
    if (/^\s*["']use server["']/.test(source)) return;
    for (const { specifier, names } of valueImports(source)) {
      const target = resolveLocal(specifier, file);
      if (!target) {
        packages.add(packageName(specifier));
        continue;
      }
      if (names.includes("*") || names.includes("default")) {
        visit(target);
        continue;
      }
      for (const name of names) visit(definingModule(target, name) ?? target);
    }
  };
  visit(entry);
  return packages;
}

const src = (path: string) => join(SRC, path);

describe("client bundles", () => {
  it.each([
    "features/mcq/learn-runner.tsx",
    "features/mcq/exam-runner.tsx",
    "features/question-bank/recall-runner.tsx",
    "features/flashcards/review-runner.tsx",
  ])("%s does not ship zod to the browser", (file) => {
    const packages = reachablePackages(src(file));
    expect(packages.has("react")).toBe(true);
    expect(packages.has("zod")).toBe(false);
  });

  it("keeps the Markdown renderer out of the top bar, which every page loads", () => {
    const packages = reachablePackages(src("components/shell/top-bar.tsx"));
    expect(packages.has("lucide-react")).toBe(true);
    expect(packages.has("react-markdown")).toBe(false);
    expect(packages.has("remark-gfm")).toBe(false);
  });

  it("loads the statistics chart library on demand", () => {
    const packages = reachablePackages(src("features/statistics/weekly-chart.tsx"));
    expect(packages.has("recharts")).toBe(false);
    expect(reachablePackages(src("features/statistics/weekly-bars.tsx")).has("recharts")).toBe(
      true,
    );
  });

  it("detects zod when a client module does reach it", () => {
    // The guard itself: the content model's schemas do import zod.
    expect(reachablePackages(join(ROOT, "packages/parsers/src/model/inline.ts")).has("zod")).toBe(
      true,
    );
  });
});
