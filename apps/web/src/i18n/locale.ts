"use client";

import { useCallback, useSyncExternalStore } from "react";

import { createPreferenceStore } from "@/lib/preference-store";

import {
  LOCALES,
  type Locale,
  type MessageKey,
  type MessageParams,
  NAV_LABEL_KEYS,
  translate,
} from "./catalog";

/*
 * The interface language, a per-device preference kept in localStorage like
 * the theme. The server always renders English; the chosen language applies
 * as soon as the page hydrates.
 */

export const LOCALE_STORAGE_KEY = "medos-ui-language";

export const localeStore = createPreferenceStore<Locale>({
  key: LOCALE_STORAGE_KEY,
  values: LOCALES,
  fallback: "en",
  apply: (locale) => {
    document.documentElement.lang = locale;
  },
});

export function useLocale(): Locale {
  return useSyncExternalStore(
    localeStore.subscribe,
    localeStore.get,
    localeStore.getServerSnapshot,
  );
}

export type Translate = (key: MessageKey, params?: MessageParams) => string;

/** A translate function bound to the current interface language. */
export function useT(): Translate {
  const locale = useLocale();
  return useCallback(
    (key: MessageKey, params?: MessageParams) => translate(locale, key, params),
    [locale],
  );
}

/** A navigation label in the current language; destinations without a key keep `fallback`. */
export function navLabel(t: Translate, href: string, fallback: string): string {
  const key = NAV_LABEL_KEYS[href];
  return key ? t(key) : fallback;
}
