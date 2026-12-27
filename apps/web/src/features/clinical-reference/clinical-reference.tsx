"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Kbd,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@medos/ui";
import { Languages, Trash2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { GLOSSARY, type GlossaryTerm } from "./glossary";
import { LAB_GROUPS, LAB_VALUES } from "./lab-values";
import {
  MAX_OWN_TERMS,
  MAX_TERM_LENGTH,
  OWN_TERMS_KEY,
  REFERENCE_SHORTCUT,
  isTypingTarget,
  parseOwnTerms,
  referenceCommand,
  searchGlossary,
  searchLabs,
  serialiseOwnTerms,
  validateTerm,
} from "./logic";
import { SOURCES } from "./sources";

/*
 * A quick clinical reference for study sessions: high-yield normal lab
 * values in both unit systems, and a German ↔ English ward glossary. It opens
 * from the top bar or with Alt+L on any page, searches as you type, and
 * closes with Escape. Every shipped value names its source; terms the user
 * adds are kept on this device only and marked as their own.
 */

export const REFERENCE_DIALOG_ID = "clinical-reference";

function readOwnTerms(): GlossaryTerm[] {
  try {
    return parseOwnTerms(window.localStorage.getItem(OWN_TERMS_KEY));
  } catch {
    return [];
  }
}

function writeOwnTerms(terms: readonly GlossaryTerm[]): boolean {
  try {
    window.localStorage.setItem(OWN_TERMS_KEY, serialiseOwnTerms(terms));
    return true;
  } catch {
    return false;
  }
}

export function ClinicalReference() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"labs" | "glossary">("labs");
  const [query, setQuery] = useState("");
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const inDrawer = content.current?.contains(event.target as Node) ?? false;
      const command = referenceCommand(
        {
          key: event.key,
          code: event.code,
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          inField: isTypingTarget(event.target) && !inDrawer,
        },
        open,
      );
      // Escape is left to the dialog, which also returns focus.
      if (command !== "toggle") return;
      event.preventDefault();
      setOpen((value) => !value);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-controls={open ? REFERENCE_DIALOG_ID : undefined}
        aria-keyshortcuts="Alt+L"
        title={`Labs and glossary (${REFERENCE_SHORTCUT})`}
        className="flex h-9 items-center gap-2 rounded-lg border border-border px-2.5 text-[13px] text-fg-muted transition-colors duration-150 hover:border-border-strong hover:text-fg"
      >
        <Languages aria-hidden="true" className="size-4 shrink-0" />
        <span className="hidden md:inline">Reference</span>
      </button>
      <DialogContent
        id={REFERENCE_DIALOG_ID}
        ref={content}
        placement="right"
        closeLabel="Close reference"
        className="flex w-[min(32rem,calc(100vw-1.5rem))] flex-col gap-4 p-5"
      >
        <div>
          <DialogTitle>Clinical reference</DialogTitle>
          <DialogDescription>
            Lab values and German ↔ English terms. <Kbd>Alt</Kbd> <Kbd>L</Kbd> opens and closes
            this, <Kbd>Esc</Kbd> closes it.
          </DialogDescription>
        </div>
        <Input
          type="search"
          value={query}
          aria-label={tab === "labs" ? "Search lab values" : "Search the glossary"}
          placeholder={
            tab === "labs" ? "e.g. potassium, Hb, TSH" : "e.g. Übelkeit, ward, Notaufnahme"
          }
          onChange={(event) => setQuery(event.target.value)}
        />
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as typeof tab)}
          className="min-h-0 flex-1"
        >
          <TabsList aria-label="Reference">
            <TabsTrigger value="labs">Lab values</TabsTrigger>
            <TabsTrigger value="glossary">Glossary DE ↔ EN</TabsTrigger>
          </TabsList>
          <TabsContent value="labs">
            <LabValuesPanel query={query} />
          </TabsContent>
          <TabsContent value="glossary">
            <GlossaryPanel query={query} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function LabValuesPanel({ query }: { query: string }) {
  const found = useMemo(() => searchLabs(LAB_VALUES, query), [query]);
  const source = SOURCES["nbme-lab-values"];
  const grouped = query.trim()
    ? [{ group: null, rows: found }]
    : LAB_GROUPS.map((group) => ({ group, rows: found.filter((row) => row.group === group) }));
  return (
    <div className="space-y-4">
      <p aria-live="polite" className="text-[12px] text-fg-subtle">
        {found.length === 0
          ? "No lab value matches. The list holds only what the source sheet prints."
          : `${found.length} ${found.length === 1 ? "value" : "values"}`}
      </p>
      {grouped.map(({ group, rows }) =>
        rows.length === 0 ? null : (
          <section key={group ?? "results"} aria-label={group ?? "Matching lab values"}>
            {group ? (
              <h3 className="mb-1.5 text-[12px] font-medium tracking-wide text-fg-muted uppercase">
                {group}
              </h3>
            ) : null}
            <table className="w-full text-[13px]">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Analyte</th>
                  <th scope="col">Reference range</th>
                  <th scope="col">SI reference interval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row.id} className="align-top">
                    <th scope="row" className="py-1.5 pr-3 text-left font-normal text-fg">
                      {row.analyte}
                      {row.qualifier ? (
                        <span className="block text-[12px] text-fg-subtle">{row.qualifier}</span>
                      ) : null}
                      {group === null ? (
                        <span className="block text-[11.5px] text-fg-subtle">{row.group}</span>
                      ) : null}
                    </th>
                    <td className="py-1.5 pr-3 text-fg tabular-nums">{row.conventional}</td>
                    <td className="py-1.5 text-fg-muted tabular-nums">{row.si}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ),
      )}
      <p className="border-t border-border pt-3 text-[11.5px] leading-relaxed text-fg-subtle">
        Source: {source.publisher}, &ldquo;{source.title}&rdquo; ({source.edition}), checked{" "}
        {source.checkedOn}. Exam reference ranges: the reporting laboratory&apos;s own ranges apply
        on the ward.{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className="underline">
          Open the sheet
        </a>
      </p>
    </div>
  );
}

function GlossaryPanel({ query }: { query: string }) {
  const [own, setOwn] = useState<GlossaryTerm[]>(() =>
    typeof window === "undefined" ? [] : readOwnTerms(),
  );
  const [de, setDe] = useState("");
  const [en, setEn] = useState("");
  const [error, setError] = useState<string | null>(null);
  const deId = useId();
  const enId = useId();
  const all = useMemo(() => [...own, ...GLOSSARY], [own]);
  const found = useMemo(() => searchGlossary(all, query), [all, query]);
  const source = SOURCES["uol-vocabulary-de-en"];

  const save = (next: GlossaryTerm[]) => {
    if (!writeOwnTerms(next)) {
      setError("This browser would not save the term. Check that site storage is allowed.");
      return false;
    }
    setOwn(next);
    return true;
  };

  return (
    <div className="space-y-4">
      <p aria-live="polite" className="text-[12px] text-fg-subtle">
        {found.length === 0
          ? "No term matches. You can add your own below."
          : `${found.length} ${found.length === 1 ? "term" : "terms"}`}
      </p>
      <ul className="divide-y divide-border text-[13px]">
        {found.map((term) => (
          <li key={term.id} className="flex items-baseline justify-between gap-3 py-1.5">
            <span lang="de" className="min-w-0 flex-1 text-fg">
              {term.de}
            </span>
            <span lang="en" className="min-w-0 flex-1 text-fg-muted">
              {term.en}
            </span>
            {term.source === null ? (
              <span className="flex shrink-0 items-center gap-1.5 text-[11.5px] text-fg-subtle">
                Yours
                <button
                  type="button"
                  aria-label={`Remove your term ${term.de}`}
                  onClick={() => save(own.filter((item) => item.id !== term.id))}
                  className="rounded p-0.5 hover:bg-hover hover:text-fg"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                </button>
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      <form
        className="space-y-2 border-t border-border pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (own.length >= MAX_OWN_TERMS) {
            setError(`You can keep up to ${MAX_OWN_TERMS} terms of your own.`);
            return;
          }
          const result = validateTerm({ de, en }, all);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          const id = `own-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
          if (save([{ id, ...result.term, source: null }, ...own])) {
            setDe("");
            setEn("");
            setError(null);
          }
        }}
      >
        <p className="text-[12.5px] font-medium text-fg">Add your own term</p>
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <div>
            <label htmlFor={deId} className="text-[12px] text-fg-muted">
              German
            </label>
            <Input
              id={deId}
              lang="de"
              value={de}
              maxLength={MAX_TERM_LENGTH}
              onChange={(e) => setDe(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor={enId} className="text-[12px] text-fg-muted">
              English
            </label>
            <Input
              id={enId}
              lang="en"
              value={en}
              maxLength={MAX_TERM_LENGTH}
              onChange={(e) => setEn(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm" variant="secondary">
            Add
          </Button>
        </div>
        {error ? (
          <p role="alert" className="text-[12.5px] text-danger">
            {error}
          </p>
        ) : null}
        <p className="text-[11.5px] text-fg-subtle">
          Your terms stay in this browser and are marked as yours.
        </p>
      </form>

      <p className="border-t border-border pt-3 text-[11.5px] leading-relaxed text-fg-subtle">
        Source of the shipped terms: {source.publisher}, &ldquo;{source.title}&rdquo; (
        {source.edition}), checked {source.checkedOn}.{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className="underline">
          Open the list
        </a>
      </p>
    </div>
  );
}
