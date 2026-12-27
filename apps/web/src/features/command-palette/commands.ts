import { type NavCourse, PRIMARY_NAV, SETTINGS_NAV, courseHref } from "@/config/navigation";
import { CATALOG, LOCALES, type MessageKey, NAV_LABEL_KEYS } from "@/i18n/catalog";
import type { Translate } from "@/i18n/locale";

/*
 * The command palette's commands and how a query picks among them. Pure, so
 * the ranking and the route coverage are tested without a browser.
 *
 * Every signed-in page that has its own address is a command: the main
 * navigation, Settings, the pages reached from inside another page (image
 * occlusion, clinical search, the deck-file check) and each course. A query
 * matches a command's label in both interface languages and its address, so
 * "Rechner" finds Calculators in English too. With a query, one more command
 * searches the study material for it.
 */

export const PALETTE_SHORTCUT = "Ctrl+K";

export type CommandGroup = "pages" | "courses" | "search";

export interface PaletteCommand {
  id: string;
  group: CommandGroup;
  href: string;
  /** In the current interface language. */
  label: string;
  /** Folded text the query is matched against: labels in every language, and the address. */
  terms: string[];
}

/** Pages reached from inside another page, with their own address. */
export const EXTRA_PAGES: readonly { href: string; labelKey: MessageKey }[] = [
  { href: "/flashcards/image-occlusion", labelKey: "page.imageOcclusion" },
  { href: "/search/clinical", labelKey: "page.clinicalSearch" },
  { href: "/import-check", labelKey: "page.importCheck" },
];

/** Lower case, accents removed, ß as ss, so "Prüfung" matches "prufung". */
export function foldQuery(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .toLowerCase()
    .trim();
}

const labelsIn = (key: MessageKey) => LOCALES.map((locale) => foldQuery(CATALOG[locale][key]));

const pathTerm = (href: string) => foldQuery(href.replace(/^\//, "").replace(/[/-]/g, " "));

/** Every page and course as a command, labelled in the current language. */
export function buildCommands(t: Translate, courses: readonly NavCourse[]): PaletteCommand[] {
  const pages = [...PRIMARY_NAV, SETTINGS_NAV].map(({ href, label }): PaletteCommand => {
    const key = NAV_LABEL_KEYS[href];
    return {
      id: `page:${href}`,
      group: "pages",
      href,
      label: key ? t(key) : label,
      terms: [...(key ? labelsIn(key) : [foldQuery(label)]), pathTerm(href)],
    };
  });
  const extras = EXTRA_PAGES.map(({ href, labelKey }): PaletteCommand => ({
    id: `page:${href}`,
    group: "pages",
    href,
    label: t(labelKey),
    terms: [...labelsIn(labelKey), pathTerm(href)],
  }));
  const courseCommands = courses.map((course): PaletteCommand => ({
    id: `course:${course.slug}`,
    group: "courses",
    href: courseHref(course.slug),
    label: course.shortName,
    terms: [foldQuery(course.shortName), pathTerm(course.slug)],
  }));
  return [...pages, ...extras, ...courseCommands];
}

/** `/search?q=…` for a query. */
export const searchHref = (query: string): string =>
  `/search?q=${encodeURIComponent(query.trim())}`;

/**
 * How well a command matches the folded query, higher is better, or 0 for no
 * match: a term that starts with the query, then a word in a term that does,
 * then the query anywhere in a term.
 */
export function matchScore(command: PaletteCommand, folded: string): number {
  let best = 0;
  for (const term of command.terms) {
    if (term.startsWith(folded)) return 3;
    if (term.split(/\s+/).some((word) => word.startsWith(folded))) best = Math.max(best, 2);
    else if (term.includes(folded)) best = Math.max(best, 1);
  }
  return best;
}

/**
 * The commands to show for a query: all of them without one; otherwise the
 * matching pages and courses, best first (ties keep the navigation order),
 * then a command that searches the study material for the query.
 */
export function filterCommands(
  commands: readonly PaletteCommand[],
  query: string,
  searchLabel: (query: string) => string,
): PaletteCommand[] {
  // Addresses are matched with "/" and "-" read as spaces, as their terms are.
  const folded = foldQuery(query).replace(/[/-]+/g, " ").trim();
  if (!folded) return [...commands];
  const matches = commands
    .map((command, index) => ({ command, index, score: matchScore(command, folded) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ command }) => command);
  const trimmed = query.trim();
  return [
    ...matches,
    {
      id: "search",
      group: "search",
      href: searchHref(trimmed),
      label: searchLabel(trimmed),
      terms: [],
    },
  ];
}

export interface ShortcutKey {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

/**
 * Whether a key press toggles the palette: Ctrl+K, or ⌘K on a Mac. It works
 * while typing too, as the search shortcut did. Alt and Shift combinations
 * are left alone (AltGr is Ctrl+Alt on Windows keyboards).
 */
export function isPaletteShortcut(input: ShortcutKey): boolean {
  if (!(input.ctrlKey || input.metaKey) || input.altKey || input.shiftKey) return false;
  return input.key.toLowerCase() === "k";
}

/** The next option index for an arrow key, wrapping at both ends. */
export function moveActive(active: number, count: number, step: 1 | -1): number {
  if (count === 0) return 0;
  return (active + step + count) % count;
}
