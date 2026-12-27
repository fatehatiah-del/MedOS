"use client";

import { Badge, type BadgeTone, Notice, SegmentedControl, Surface, cn } from "@medos/ui";
import { AlertTriangle, BookOpen, Calculator, Sigma } from "lucide-react";
import { useId, useMemo, useState } from "react";

import { CATEGORY_LABELS, CALCULATORS, calculatorById } from "./registry";
import { CALCULATOR_SOURCES } from "./sources";
import {
  type CalculatorDefinition,
  type CalculatorField,
  type CalculatorResult,
  type FieldValue,
  type FieldValues,
  type Language,
  type Severity,
  CalculatorInputError,
  bi,
  formatNumber,
} from "./types";

/*
 * The clinical calculator workbench: pick a score, fill in the form and read
 * the result as you type. Every result shows its band in English or German,
 * the arithmetic with the numbers substituted, red flags, caveats and the
 * sources the cut-offs come from. Nothing is stored or sent anywhere.
 */

const SEVERITY_TONE: Record<Severity, BadgeTone> = {
  info: "neutral",
  normal: "success",
  low: "success",
  moderate: "warning",
  high: "danger",
  critical: "danger",
};

const UI = {
  language: bi("Language", "Sprache"),
  calculators: bi("Calculators", "Rechner"),
  inputs: bi("Inputs", "Eingaben"),
  result: bi("Result", "Ergebnis"),
  redFlags: bi("Red flags", "Warnhinweise"),
  formula: bi("Formula", "Formel"),
  working: bi("Working", "Rechenweg"),
  notes: bi("Notes", "Hinweise"),
  sources: bi("Sources", "Quellen"),
  reset: bi("Reset", "Zurücksetzen"),
  disclaimer: bi(
    "For learning only. Scores support clinical judgement and do not replace it.",
    "Nur zum Lernen. Scores unterstützen die klinische Beurteilung, ersetzen sie aber nicht.",
  ),
};

type Outcome = { ok: true; result: CalculatorResult } | { ok: false; message: string };

function evaluate(
  calculator: CalculatorDefinition,
  values: FieldValues,
  language: Language,
): Outcome {
  try {
    return { ok: true, result: calculator.compute(values) };
  } catch (error) {
    if (error instanceof CalculatorInputError)
      return { ok: false, message: error.bilingual[language] };
    throw error;
  }
}

export function CalculatorWorkbench({ initialId }: { initialId?: string }) {
  const first = (initialId && calculatorById(initialId)) || CALCULATORS[0];
  if (!first) throw new Error("No calculators are registered.");
  const [selectedId, setSelectedId] = useState(first.id);
  const [language, setLanguage] = useState<Language>("en");
  const [valuesById, setValuesById] = useState<Record<string, FieldValues>>({});

  const calculator = calculatorById(selectedId) ?? first;
  const values = valuesById[calculator.id] ?? calculator.defaults;
  const outcome = useMemo(
    () => evaluate(calculator, values, language),
    [calculator, values, language],
  );

  const setValue = (id: string, value: FieldValue) =>
    setValuesById((current) => ({
      ...current,
      [calculator.id]: { ...(current[calculator.id] ?? calculator.defaults), [id]: value },
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-fg-muted">{UI.disclaimer[language]}</p>
        <SegmentedControl<Language>
          legend={UI.language[language]}
          options={[
            { value: "en", label: "English" },
            { value: "de", label: "Deutsch" },
          ]}
          value={language}
          onValueChange={setLanguage}
        />
      </div>

      <div className="grid gap-6 @4xl:grid-cols-[220px_minmax(0,1fr)_minmax(0,1fr)]">
        <nav aria-label={UI.calculators[language]} className="space-y-4">
          {Object.entries(CATEGORY_LABELS).map(([category, label]) => {
            const items = CALCULATORS.filter((item) => item.category === category);
            if (items.length === 0) return null;
            return (
              <div key={category} className="space-y-1">
                <p className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
                  {label[language]}
                </p>
                <ul className="space-y-0.5">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        aria-current={item.id === calculator.id ? "true" : undefined}
                        className={cn(
                          "w-full rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                          item.id === calculator.id
                            ? "bg-accent-soft font-medium text-accent"
                            : "text-fg-muted hover:bg-subtle hover:text-fg",
                        )}
                      >
                        {item.name[language]}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <Surface className="space-y-5 p-5">
          <header className="space-y-1">
            <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
              <Calculator aria-hidden="true" className="size-4 text-fg-subtle" />
              {calculator.name[language]}
            </h2>
            <p className="text-sm text-fg-muted">{calculator.purpose[language]}</p>
          </header>
          <form
            aria-label={`${UI.inputs[language]}: ${calculator.name[language]}`}
            className="space-y-3"
            onSubmit={(event) => event.preventDefault()}
          >
            {calculator.fields.map((field) => (
              <FieldControl
                key={field.id}
                field={field}
                value={values[field.id]}
                language={language}
                onChange={(value) => setValue(field.id, value)}
              />
            ))}
            <button
              type="button"
              onClick={() =>
                setValuesById((current) => {
                  const next = { ...current };
                  delete next[calculator.id];
                  return next;
                })
              }
              className="text-sm font-medium text-accent hover:underline"
            >
              {UI.reset[language]}
            </button>
          </form>
        </Surface>

        <div className="space-y-4" aria-live="polite">
          {outcome.ok ? (
            <ResultPanel calculator={calculator} result={outcome.result} language={language} />
          ) : (
            <Notice tone="warning" icon={<AlertTriangle />}>
              {outcome.message}
            </Notice>
          )}
        </div>
      </div>
    </div>
  );
}

function FieldControl({
  field,
  value,
  language,
  onChange,
}: {
  field: CalculatorField;
  value: FieldValue | undefined;
  language: Language;
  onChange: (value: FieldValue) => void;
}) {
  const id = useId();
  const label = field.label[language];
  if (field.kind === "boolean") {
    return (
      <label
        htmlFor={id}
        className="flex cursor-pointer items-start gap-3 rounded-lg px-1 py-1 text-sm text-fg"
      >
        <input
          id={id}
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
        />
        <span className="min-w-0 flex-1">{label}</span>
        {field.points !== undefined ? (
          <span className="shrink-0 text-xs text-fg-subtle tabular-nums">
            {field.points > 0 ? "+" : "−"}
            {formatNumber(Math.abs(field.points))}
          </span>
        ) : null}
      </label>
    );
  }
  if (field.kind === "number") {
    return (
      <div className="space-y-1.5">
        <label htmlFor={id} className="block text-[13px] font-medium text-fg">
          {label}
          {field.unit ? <span className="font-normal text-fg-subtle"> ({field.unit})</span> : null}
        </label>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={field.min}
          max={field.max}
          step={field.step}
          value={typeof value === "number" || typeof value === "string" ? String(value) : ""}
          onChange={(event) => onChange(event.target.value)}
          className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-fg tabular-nums shadow-xs focus-visible:border-accent focus-visible:outline-none"
        />
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-fg">
        {label}
      </label>
      <select
        id={id}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-sm text-fg shadow-xs focus-visible:border-accent focus-visible:outline-none"
      >
        {field.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label[language]}
          </option>
        ))}
      </select>
    </div>
  );
}

function ResultPanel({
  calculator,
  result,
  language,
}: {
  calculator: CalculatorDefinition;
  result: CalculatorResult;
  language: Language;
}) {
  return (
    <>
      <Surface className="space-y-3 p-5">
        <p className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
          {UI.result[language]}
        </p>
        <p className="text-2xl font-semibold text-fg tabular-nums" data-testid="calculator-value">
          {result.display[language]}
        </p>
        <div className="space-y-1">
          <Badge tone={SEVERITY_TONE[result.band.severity]} data-testid="calculator-band">
            {result.band.label[language]}
          </Badge>
          <p className="text-sm text-fg-muted">{result.band.detail[language]}</p>
        </div>
      </Surface>

      {result.redFlags.length > 0 ? (
        <div
          role="alert"
          className="space-y-1 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3"
        >
          <p className="flex items-center gap-2 text-sm font-medium text-danger">
            <AlertTriangle aria-hidden="true" className="size-4" />
            {UI.redFlags[language]}
          </p>
          <ul className="list-disc space-y-0.5 pl-6 text-sm text-fg">
            {result.redFlags.map((flag) => (
              <li key={flag.en}>{flag[language]}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <Surface className="space-y-4 p-5 text-sm">
        <section className="space-y-1">
          <h3 className="flex items-center gap-2 font-medium text-fg">
            <Sigma aria-hidden="true" className="size-4 text-fg-subtle" />
            {UI.formula[language]}
          </h3>
          <ul className="space-y-0.5 font-mono text-xs text-fg-muted">
            {calculator.formula.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        <section className="space-y-1">
          <h3 className="font-medium text-fg">{UI.working[language]}</h3>
          <ol
            className="space-y-0.5 font-mono text-xs text-fg-muted"
            data-testid="calculator-steps"
          >
            {result.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        {result.notes.length > 0 ? (
          <section className="space-y-1">
            <h3 className="font-medium text-fg">{UI.notes[language]}</h3>
            <ul className="list-disc space-y-0.5 pl-5 text-fg-muted">
              {result.notes.map((note) => (
                <li key={note.en}>{note[language]}</li>
              ))}
            </ul>
          </section>
        ) : null}
        <section className="space-y-1">
          <h3 className="flex items-center gap-2 font-medium text-fg">
            <BookOpen aria-hidden="true" className="size-4 text-fg-subtle" />
            {UI.sources[language]}
          </h3>
          <ul className="space-y-1.5 text-xs text-fg-muted">
            {calculator.sources.map((id) => {
              const source = CALCULATOR_SOURCES[id];
              return (
                <li key={id}>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent hover:underline"
                  >
                    {source.citation}
                  </a>
                  <span className="block text-fg-subtle">
                    {source.usedFor} Checked {source.checkedOn}.
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </Surface>
    </>
  );
}
