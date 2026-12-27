import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  test: {
    // `npm run test:coverage`. Measures the TypeScript sources of every
    // workspace; tests, fixtures, generated files and the Next.js route
    // files that only re-export framework glue are left out.
    coverage: {
      provider: "v8",
      include: ["apps/*/src/**/*.{ts,tsx}", "packages/*/src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.d.ts",
        "**/testing/**",
        "**/test-support.ts",
        "**/testing.ts",
      ],
      reporter: ["text-summary", "json-summary", "html"],
      reportsDirectory: "coverage",
      // A ratchet, set just under the measured totals: CI fails if coverage
      // drops. Raise these as React component tests are added.
      thresholds: { statements: 56, branches: 50, functions: 52, lines: 57 },
    },
    projects: [
      {
        test: {
          name: "shared",
          environment: "node",
          include: ["packages/shared/src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "ai",
          environment: "node",
          include: ["packages/ai/src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "storage",
          environment: "node",
          include: ["packages/storage/src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "export",
          environment: "node",
          include: ["packages/export/src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "study-engine",
          environment: "node",
          include: ["packages/study-engine/src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "fsrs",
          environment: "node",
          include: ["packages/fsrs/src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "parsers",
          environment: "node",
          include: ["packages/parsers/src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "database",
          environment: "node",
          include: ["packages/database/src/**/*.test.ts"],
          // Each file starts an embedded PostgreSQL instance and applies the migrations.
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      {
        test: {
          name: "sync",
          environment: "node",
          include: ["apps/sync/src/**/*.test.ts"],
          // Integration tests start an embedded PostgreSQL instance.
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      {
        plugins: [react()],
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["packages/ui/src/**/*.test.{ts,tsx}"],
          setupFiles: [fromRoot("./vitest.setup.ts")],
        },
      },
      {
        plugins: [react()],
        resolve: {
          alias: { "@": fromRoot("./apps/web/src") },
        },
        test: {
          name: "web",
          environment: "jsdom",
          include: ["apps/web/src/**/*.test.{ts,tsx}"],
          setupFiles: [fromRoot("./vitest.setup.ts")],
          // The authentication and privacy tests start an embedded PostgreSQL instance.
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
