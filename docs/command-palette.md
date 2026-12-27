# Command palette

**Ctrl+K** (⌘K on a Mac), or the search box in the top bar, opens the command palette on any
signed-in page. It replaces the old shortcut that only opened `/search`; search is still one key
away.

- Type to narrow the commands: every main page, Settings, the pages reached from inside another page
  (Image Occlusion, Clinical Search, Check a Deck File) and each of your courses.
- Labels follow the interface language (English or German), and a query matches the label in both
  languages and the page's address, without accents: "Rechner", "prufung" and "pattern-practice"
  all work in either language.
- With a query, the last command searches your study material for it (`/search?q=…`).
- ↑ ↓ move (wrapping), Ctrl+Home and Ctrl+End jump to the ends, Enter opens, Esc closes and returns
  focus. Ctrl+K again closes it. It works while typing in a field too, as the search shortcut did.
  Alt and Shift combinations are left alone, so AltGr letters and the Alt+L reference drawer are
  unaffected.

Ranking: a label (or address) that starts with the query first, then one with a word that starts
with it, then one that contains it; ties keep the navigation order.

The input is an ARIA combobox over a listbox, with the selected option announced through
`aria-activedescendant` and the number of commands in a polite live region.

The German strings are Claude's own working translation and have not been reviewed by a native
speaker (see `apps/web/src/i18n/catalog.ts`).

## Code

- `apps/web/src/features/command-palette/commands.ts`: the commands, ranking and shortcut (pure).
- `apps/web/src/features/command-palette/command-palette.tsx`: the dialog and its trigger.
- Strings: `palette.*` and `page.*` in `apps/web/src/i18n/catalog.ts`.
- A test walks `app/(app)` and fails if a signed-in page with its own address has no command.
