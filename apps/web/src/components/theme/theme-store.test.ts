import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sidebarStore, useSidebarState } from "@/components/shell/sidebar-store";

import { SIDEBAR_STORAGE_KEY, THEME_STORAGE_KEY } from "./theme-config";
import { applyTheme, themeStore, useThemePreference } from "./theme-store";

/* The two per-device preferences and what they write onto <html>. */

let systemDark = false;

beforeEach(() => {
  systemDark = false;
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.sidebar;
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: systemDark && query.includes("dark"), media: query })),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("theme", () => {
  it("resolves the system preference when applying it", () => {
    applyTheme("system");
    expect(document.documentElement.dataset.theme).toBe("light");
    systemDark = true;
    applyTheme("system");
    expect(document.documentElement.dataset.theme).toBe("dark");
    applyTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("defaults to the system, stores a choice and applies it", () => {
    expect(themeStore.get()).toBe("system");
    expect(themeStore.getServerSnapshot()).toBe("system");
    themeStore.set("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(themeStore.get()).toBe("dark");
  });

  it("ignores a stored value that is not a theme", () => {
    themeStore.set("dark");
    localStorage.setItem(THEME_STORAGE_KEY, "neon");
    // The last choice made in this session still stands.
    expect(themeStore.get()).toBe("dark");
  });

  it("re-renders components when the preference changes", () => {
    const { result } = renderHook(() => useThemePreference());
    act(() => themeStore.set("light"));
    expect(result.current).toBe("light");
  });
});

describe("sidebar", () => {
  it("marks <html> only while collapsed", () => {
    sidebarStore.set("collapsed");
    expect(document.documentElement.dataset.sidebar).toBe("collapsed");
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("collapsed");
    sidebarStore.set("expanded");
    expect(document.documentElement.dataset.sidebar).toBeUndefined();
  });

  it("follows a change made in another tab", () => {
    const { result } = renderHook(() => useSidebarState());
    act(() => {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, "collapsed");
      window.dispatchEvent(new StorageEvent("storage", { key: SIDEBAR_STORAGE_KEY }));
    });
    expect(result.current).toBe("collapsed");
    expect(document.documentElement.dataset.sidebar).toBe("collapsed");
  });
});
