"use client";

import {
  CLINICAL_SYSTEMS,
  DIFFICULTIES,
  ITEM_LANGUAGES,
  MASTERY_STATES,
  STUDY_ITEM_KINDS,
  type SearchFacets,
  buildStudyIndex,
  searchStudyItems,
  searchTerms,
} from "@medos/study-engine";
import { Badge, Button, Input } from "@medos/ui";
import Link from "next/link";
import { useDeferredValue, useId, useMemo, useState } from "react";

import {
  type ClinicalSearchItem,
  DIFFICULTY_LABELS,
  KIND_LABELS,
  LANGUAGE_LABELS,
  MASTERY_LABELS,
  SYSTEM_LABELS,
  excerpt,
} from "./logic";

const RESULT_LIMIT = 60;

type ListFacet = Exclude<keyof SearchFacets, "bookmarked">;

interface FacetGroupProps {
  legend: string;
  values: readonly string[];
  labels: Readonly<Record<string, string>>;
  counts: Readonly<Record<string, number | undefined>>;
  chosen: readonly string[];
  onToggle: (value: string) => void;
}

function FacetGroup({ legend, values, labels, counts, chosen, onToggle }: FacetGroupProps) {
  const id = useId();
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1 text-[13px] font-medium text-fg">{legend}</legend>
      {values.map((value) => {
        const count = counts[value] ?? 0;
        const checked = chosen.includes(value);
        if (count === 0 && !checked) return null;
        return (
          <label key={value} htmlFor={`${id}-${value}`} className="flex items-center gap-2 text-sm">
            <input
              id={`${id}-${value}`}
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(value)}
              className="size-4 accent-[var(--color-accent)]"
            />
            <span className="flex-1 text-fg-muted">{labels[value] ?? value}</span>
            <span className="text-xs text-fg-subtle tabular-nums">{count}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

/**
 * Instant clinical search: every word must appear; facets narrow within a
 * group by any chosen value and across groups by all of them. Counts show
 * how many items each value would add to the current result.
 */
export function ClinicalSearch({
  items,
  courses,
}: {
  items: readonly ClinicalSearchItem[];
  courses: readonly { id: string; name: string }[];
}) {
  const inputId = useId();
  const index = useMemo(() => buildStudyIndex(items), [items]);
  const [query, setQuery] = useState("");
  const [facets, setFacets] = useState<SearchFacets>({});
  const deferredQuery = useDeferredValue(query);
  const deferredFacets = useDeferredValue(facets);
  const outcome = useMemo(
    () => searchStudyItems(index, deferredQuery, deferredFacets, { limit: RESULT_LIMIT }),
    [index, deferredQuery, deferredFacets],
  );
  const terms = useMemo(() => searchTerms(deferredQuery), [deferredQuery]);
  const courseLabels = useMemo(
    () => Object.fromEntries(courses.map((course) => [course.id, course.name])),
    [courses],
  );

  const toggle = (facet: ListFacet) => (value: string) =>
    setFacets((current) => {
      const chosen = (current[facet] ?? []) as readonly string[];
      const next = chosen.includes(value)
        ? chosen.filter((entry) => entry !== value)
        : [...chosen, value];
      return { ...current, [facet]: next };
    });
  const chosen = (facet: ListFacet) => (facets[facet] ?? []) as readonly string[];
  const filtered =
    Boolean(facets.bookmarked) ||
    (Object.keys(facets) as (keyof SearchFacets)[]).some(
      (key) => key !== "bookmarked" && chosen(key as ListFacet).length > 0,
    );

  return (
    <div className="grid gap-8 @3xl:grid-cols-[240px_minmax(0,1fr)]">
      <aside aria-label="Filters" className="space-y-5">
        <FacetGroup
          legend="Course"
          values={courses.map((course) => course.id)}
          labels={courseLabels}
          counts={outcome.counts.courseIds}
          chosen={chosen("courseIds")}
          onToggle={toggle("courseIds")}
        />
        <FacetGroup
          legend="Organ system"
          values={[...CLINICAL_SYSTEMS.map((system) => system.id), "unclassified"]}
          labels={SYSTEM_LABELS}
          counts={outcome.counts.organSystems}
          chosen={chosen("organSystems")}
          onToggle={toggle("organSystems")}
        />
        <FacetGroup
          legend="Type"
          values={STUDY_ITEM_KINDS}
          labels={KIND_LABELS}
          counts={outcome.counts.kinds}
          chosen={chosen("kinds")}
          onToggle={toggle("kinds")}
        />
        <FacetGroup
          legend="Mastery"
          values={MASTERY_STATES}
          labels={MASTERY_LABELS}
          counts={outcome.counts.mastery}
          chosen={chosen("mastery")}
          onToggle={toggle("mastery")}
        />
        <FacetGroup
          legend="Difficulty"
          values={DIFFICULTIES}
          labels={DIFFICULTY_LABELS}
          counts={outcome.counts.difficulties}
          chosen={chosen("difficulties")}
          onToggle={toggle("difficulties")}
        />
        <FacetGroup
          legend="Language"
          values={ITEM_LANGUAGES}
          labels={LANGUAGE_LABELS}
          counts={outcome.counts.languages}
          chosen={chosen("languages")}
          onToggle={toggle("languages")}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(facets.bookmarked)}
            onChange={(event) =>
              setFacets((current) => ({ ...current, bookmarked: event.target.checked }))
            }
            className="size-4 accent-[var(--color-accent)]"
          />
          <span className="flex-1 text-fg-muted">Bookmarked only</span>
          <span className="text-xs text-fg-subtle tabular-nums">{outcome.counts.bookmarked}</span>
        </label>
        {filtered ? (
          <Button size="sm" variant="ghost" onClick={() => setFacets({})}>
            Clear filters
          </Button>
        ) : null}
      </aside>

      <div className="min-w-0 space-y-4">
        <div>
          <label htmlFor={inputId} className="sr-only">
            Search study items
          </label>
          <Input
            id={inputId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search in English or German, e.g. heart failure, Niere, beta blocker"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <p role="status" aria-live="polite" className="text-[13px] text-fg-subtle">
          {outcome.total === 0
            ? "No study items match."
            : outcome.total > outcome.results.length
              ? `Showing ${outcome.results.length} of ${outcome.total} items`
              : `${outcome.total} ${outcome.total === 1 ? "item" : "items"}`}
        </p>
        <ol className="space-y-2.5">
          {outcome.results.map(({ item }) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="block rounded-xl border border-border bg-surface p-4 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="outline">{KIND_LABELS[item.kind]}</Badge>
                  {item.mastery ? <Badge>{MASTERY_LABELS[item.mastery]}</Badge> : null}
                  {item.bookmarked ? <Badge tone="accent">Bookmarked</Badge> : null}
                  <span className="text-[12px] text-fg-subtle">{item.context}</span>
                </div>
                <p className="mt-2 line-clamp-2 text-[15px] font-medium text-fg">{item.title}</p>
                {item.text ? (
                  <p className="mt-1 line-clamp-2 text-sm text-fg-muted">
                    {excerpt(item.text, terms)}
                  </p>
                ) : null}
                {item.organSystems.length > 0 ? (
                  <p className="mt-2 text-[12px] text-fg-subtle">
                    {item.organSystems.map((system) => SYSTEM_LABELS[system]).join(" · ")}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
