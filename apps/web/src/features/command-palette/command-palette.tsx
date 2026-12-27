"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle, Input, Kbd } from "@medos/ui";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, useEffect, useId, useMemo, useState } from "react";

import type { NavCourse } from "@/config/navigation";
import { pluralKey } from "@/i18n/catalog";
import { useT } from "@/i18n/locale";

import {
  type CommandGroup,
  buildCommands,
  filterCommands,
  isPaletteShortcut,
  moveActive,
} from "./commands";

/*
 * The global command palette. Ctrl+K (⌘K) or the top-bar button opens it on
 * any signed-in page; typing narrows the pages and courses, ↑ ↓ move, Enter
 * opens, Esc closes and returns focus. With a query, the last command
 * searches the study material for it, so Ctrl+K still leads to search.
 */

const GROUP_KEYS = {
  pages: "palette.group.pages",
  courses: "palette.group.courses",
  search: "palette.group.search",
} as const satisfies Record<CommandGroup, string>;

export function CommandPalette({ courses }: { courses: readonly NavCourse[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!isPaletteShortcut(event)) return;
      event.preventDefault();
      setOpen((value) => !value);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const commands = useMemo(() => buildCommands(t, courses), [t, courses]);
  const shown = useMemo(
    () => filterCommands(commands, query, (value) => t("palette.searchFor", { query: value })),
    [commands, query, t],
  );
  const current = Math.min(active, Math.max(0, shown.length - 1));
  const optionId = (index: number) => `${listId}-option-${index}`;

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery("");
      setActive(0);
    }
  };

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const onInputKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive(moveActive(current, shown.length, event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Home" && event.ctrlKey) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End" && event.ctrlKey) {
      event.preventDefault();
      setActive(Math.max(0, shown.length - 1));
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      const command = shown[current];
      if (command) {
        event.preventDefault();
        go(command.href);
      }
    }
  };

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-option-${current}`)?.scrollIntoView?.({ block: "nearest" });
  }, [open, current, listId]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t("palette.open")}
        aria-keyshortcuts="Control+K Meta+K"
        className="flex h-9 items-center gap-2.5 rounded-lg border border-border bg-subtle px-3 text-[13px] text-fg-subtle transition-colors duration-150 hover:border-border-strong hover:text-fg-muted sm:w-72"
      >
        <Search aria-hidden="true" className="size-4 shrink-0" />
        <span className="hidden sm:inline">{t("palette.trigger")}</span>
        <span aria-hidden="true" className="ml-auto hidden items-center gap-1 sm:flex">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>
      <DialogContent
        closeLabel={t("palette.close")}
        className="top-[12vh] flex max-h-[76vh] max-w-xl translate-y-0 flex-col gap-3 p-4"
      >
        <div>
          <DialogTitle>{t("palette.title")}</DialogTitle>
          <DialogDescription>{t("palette.description")}</DialogDescription>
        </div>
        <Input
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-label={t("palette.inputLabel")}
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown.length > 0 ? optionId(current) : undefined}
          placeholder={t("palette.placeholder")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onInputKey}
        />
        <p aria-live="polite" className="sr-only">
          {t(pluralKey("palette.count", shown.length), { count: shown.length })}
        </p>
        <ul
          id={listId}
          role="listbox"
          aria-label={t("palette.listLabel")}
          className="-mx-1 min-h-0 flex-1 overflow-y-auto"
        >
          {shown.map((command, index) => {
            const selected = index === current;
            const firstOfGroup = index === 0 || shown[index - 1]!.group !== command.group;
            return (
              <li
                key={command.id}
                id={optionId(index)}
                role="option"
                aria-selected={selected}
                onMouseMove={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => go(command.href)}
                className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-[14px] ${
                  firstOfGroup && index > 0 ? "mt-2" : ""
                } ${selected ? "bg-hover text-fg" : "text-fg-muted"}`}
              >
                <span className="truncate">{command.label}</span>
                {firstOfGroup ? (
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-[11.5px] tracking-wide text-fg-subtle uppercase"
                  >
                    {t(GROUP_KEYS[command.group])}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="text-[12px] text-fg-subtle">{t("palette.keys")}</p>
      </DialogContent>
    </Dialog>
  );
}
