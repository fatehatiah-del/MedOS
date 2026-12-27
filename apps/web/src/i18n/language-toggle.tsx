"use client";

import { cn } from "@medos/ui";
import { useEffect } from "react";

import { LOCALES } from "./catalog";
import { localeStore, useLocale, useT } from "./locale";

/** EN | DE switch for the interface language. Study material is never translated. */
export function LanguageToggle({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useT();

  // Reflect a stored choice in <html lang> after hydration.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <div
      role="group"
      aria-label={t("language.label")}
      className={cn(
        "inline-flex shrink-0 items-center rounded-lg border border-border p-0.5 text-[11.5px] font-semibold",
        className,
      )}
    >
      {LOCALES.map((option) => {
        const checked = option === locale;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={checked}
            lang={option}
            title={t(`language.${option}`)}
            aria-label={t(`language.${option}`)}
            onClick={() => localeStore.set(option)}
            className={cn(
              "rounded-md px-1.5 py-0.5 transition-colors duration-150",
              checked
                ? "bg-surface text-fg shadow-xs ring-1 ring-border"
                : "text-fg-subtle hover:text-fg",
            )}
          >
            {t(`language.short.${option}`)}
          </button>
        );
      })}
    </div>
  );
}
