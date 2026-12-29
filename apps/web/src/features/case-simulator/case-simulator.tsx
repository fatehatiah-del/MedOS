"use client";

import { Badge, type BadgeTone, Button, Notice, Surface, cn } from "@medos/ui";
import { AlertTriangle, CheckCircle2, CircleDot, XCircle } from "lucide-react";
import { useId, useMemo, useReducer, useState, useSyncExternalStore } from "react";

import { type Bilingual, type Language, bi } from "../clinical-reasoning/bilingual";
import { VerifyText } from "../clinical-reasoning/verify-text";
import { SIM_CASES, SIM_SPECIALTY_LABELS } from "./cases";
import { type StepResult, pickLimit, simReducer, startSim, stepById, summarizeSim } from "./engine";
import { readSimResults, recordSimResult, serverSimResults, subscribeSimResults } from "./storage";
import { SIM_STAGES, type SimCase, type SimStage, type SimStep } from "./types";

/*
 * The branching case simulator: one decision per step, from the presenting
 * complaint to management. Each step is scored and explained before the case
 * moves on, and some choices send the case down a branch where the patient
 * deteriorates. The latest and best score per case are kept on this device.
 */

export const STAGE_LABELS: Readonly<Record<SimStage, Bilingual>> = {
  presenting: bi("Presenting complaint", "Vorstellungsgrund"),
  history: bi("History", "Anamnese"),
  examination: bi("Examination", "Untersuchung"),
  investigations: bi("Labs and imaging", "Labor und Bildgebung"),
  differential: bi("Differential", "Differenzialdiagnose"),
  diagnosis: bi("Diagnosis", "Diagnose"),
  management: bi("Management", "Therapie"),
};

const UI = {
  cases: bi("Cases", "Fälle"),
  stages: bi("Case stages", "Fallabschnitte"),
  provenance: bi(
    "Practice case written by Claude for MedOS, not taken from your lectures. It has not been checked against a source or by a clinician: verify the clinical content before you rely on it.",
    "Übungsfall, von Claude für MedOS geschrieben, nicht aus deinen Vorlesungen. Er wurde weder anhand einer Quelle noch ärztlich geprüft: die klinischen Inhalte vor der Verwendung überprüfen.",
  ),
  translation: bi(
    "",
    "Die deutsche Fassung ist eine Übersetzung von Claude und wurde nicht muttersprachlich geprüft.",
  ),
  unverified: bi("Unverified clinical content", "Klinischer Inhalt ungeprüft"),
  chooseOne: bi("Choose one answer.", "Wähle eine Antwort."),
  chooseUpTo: bi("Choose up to {n}.", "Wähle bis zu {n}."),
  check: bi("Check answer", "Antwort prüfen"),
  continue: bi("Continue", "Weiter"),
  results: bi("See results", "Ergebnis ansehen"),
  points: bi("points", "Punkte"),
  verdict: {
    best: bi("Best answer", "Beste Antwort"),
    partial: bi("Partly right", "Teilweise richtig"),
    miss: bi("Missed", "Verfehlt"),
  },
  harmful: bi("Could harm the patient", "Könnte dem Patienten schaden"),
  yourPick: bi("Your choice", "Deine Wahl"),
  scoring: bi("Scoring option", "Punkte bringende Option"),
  teaching: bi("Teaching point", "Lernpunkt"),
  summary: bi("Case complete", "Fall abgeschlossen"),
  score: bi("Score", "Punktzahl"),
  harmfulCount: bi("Harmful choices", "Schädliche Entscheidungen"),
  branched: bi(
    "Your choices took the case off the main path at least once.",
    "Deine Entscheidungen haben den Fall mindestens einmal vom Hauptpfad abgebracht.",
  ),
  byStage: bi("By stage", "Nach Abschnitt"),
  diagnosis: bi("Final diagnosis", "Enddiagnose"),
  keyPoints: bi("Key points", "Kernaussagen"),
  restart: bi("Restart case", "Fall neu starten"),
  next: bi("Next case", "Nächster Fall"),
  best: bi("Best score", "Bestes Ergebnis"),
};

function percentTone(percent: number): BadgeTone {
  if (percent >= 80) return "success";
  if (percent >= 50) return "warning";
  return "danger";
}

const VERDICT_TONE: Record<StepResult["verdict"], BadgeTone> = {
  best: "success",
  partial: "warning",
  miss: "danger",
};

export function CaseSimulator({ language }: { language: Language }) {
  const first = SIM_CASES[0];
  if (!first) throw new Error("No simulator cases are registered.");
  const [selectedId, setSelectedId] = useState(first.id);
  const results = useSyncExternalStore(subscribeSimResults, readSimResults, serverSimResults);

  const simCase = SIM_CASES.find((item) => item.id === selectedId) ?? first;
  const goNext = () => {
    const index = SIM_CASES.findIndex((item) => item.id === simCase.id);
    const next = SIM_CASES[(index + 1) % SIM_CASES.length];
    if (next) setSelectedId(next.id);
  };

  return (
    <div className="grid gap-6 @4xl:grid-cols-[240px_minmax(0,1fr)]">
      <nav aria-label={UI.cases[language]} className="space-y-1">
        <ul className="space-y-0.5">
          {SIM_CASES.map((item) => {
            const best = results[item.id]?.bestPercent;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  aria-current={item.id === simCase.id ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                    item.id === simCase.id
                      ? "bg-accent-soft font-medium text-accent"
                      : "text-fg-muted hover:bg-subtle hover:text-fg",
                  )}
                >
                  <span className="space-y-0.5">
                    <span className="block">{item.title[language]}</span>
                    <span className="block text-xs text-fg-subtle">
                      {SIM_SPECIALTY_LABELS[item.specialty][language]}
                    </span>
                  </span>
                  {best !== undefined && (
                    <Badge tone={percentTone(best)} title={UI.best[language]}>
                      {best}%
                    </Badge>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="min-w-0">
        <SimulatorRun
          key={simCase.id}
          simCase={simCase}
          language={language}
          onComplete={(percent, harmful) => recordSimResult(simCase.id, percent, harmful)}
          onNext={goNext}
        />
      </div>
    </div>
  );
}

interface SimulatorRunProps {
  simCase: SimCase;
  language: Language;
  onComplete: (percent: number, harmful: number) => void;
  onNext: () => void;
}

function SimulatorRun({ simCase, language, onComplete, onNext }: SimulatorRunProps) {
  const reducer = useMemo(() => simReducer(simCase), [simCase]);
  const [state, dispatch] = useReducer(reducer, simCase, startSim);
  const step = stepById(simCase, state.stepId);
  const summary = state.phase === "done" ? summarizeSim(simCase, state) : null;

  // Continuing past the last step records the result once, from the event, not an effect.
  const handleContinue = () => {
    const next = reducer(state, { type: "continue" });
    dispatch({ type: "continue" });
    if (next.phase === "done") {
      const done = summarizeSim(simCase, next);
      onComplete(done.percent, done.harmfulChoices);
    }
  };

  if (!step) return null;
  const currentStage = summary ? null : step.stage;

  return (
    <Surface className="space-y-5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="accent">{SIM_SPECIALTY_LABELS[simCase.specialty][language]}</Badge>
        <h2 className="text-lg font-semibold text-fg">{simCase.title[language]}</h2>
        {simCase.review === "unverified" && (
          <Badge tone="warning" title={UI.unverified[language]}>
            VERIFY
          </Badge>
        )}
      </div>
      <Notice tone="warning">
        {UI.provenance[language]}
        {language === "de" && <> {UI.translation.de}</>}
      </Notice>

      <ol aria-label={UI.stages[language]} className="flex flex-wrap gap-1.5 text-xs">
        {SIM_STAGES.map((stage) => {
          const index = SIM_STAGES.indexOf(stage);
          const reached = summary !== null || index <= SIM_STAGES.indexOf(step.stage);
          return (
            <li
              key={stage}
              aria-current={stage === currentStage ? "step" : undefined}
              className={cn(
                "rounded-full border px-2.5 py-0.5",
                stage === currentStage
                  ? "border-accent bg-accent-soft font-medium text-accent"
                  : reached
                    ? "border-border text-fg"
                    : "border-border text-fg-subtle",
              )}
            >
              {STAGE_LABELS[stage][language]}
            </li>
          );
        })}
      </ol>

      <p className="leading-relaxed text-fg">{simCase.stem[language]}</p>
      <p className="rounded-lg bg-subtle px-3 py-2 text-sm text-fg-muted">
        {simCase.vitals[language]}
      </p>

      {summary ? (
        <CaseSummary
          simCase={simCase}
          results={state.results}
          summary={summary}
          language={language}
          onRestart={() => dispatch({ type: "restart" })}
          onNext={onNext}
        />
      ) : (
        <StepPanel
          key={step.id}
          step={step}
          selected={state.selected}
          result={state.phase === "feedback" ? state.results.at(-1) : undefined}
          isLast={state.phase === "feedback" && nextIsEnd(simCase, step, state.selected)}
          language={language}
          onToggle={(optionId) => dispatch({ type: "toggle", optionId })}
          onSubmit={() => dispatch({ type: "submit" })}
          onContinue={handleContinue}
        />
      )}
    </Surface>
  );
}

function nextIsEnd(simCase: SimCase, step: SimStep, selected: string[]): boolean {
  const option = step.select === "single" ? step.options.find((o) => o.id === selected[0]) : null;
  const next = option?.next ?? step.next;
  return next === null || !stepById(simCase, next);
}

interface StepPanelProps {
  step: SimStep;
  selected: string[];
  result: StepResult | undefined;
  isLast: boolean;
  language: Language;
  onToggle: (optionId: string) => void;
  onSubmit: () => void;
  onContinue: () => void;
}

function StepPanel({
  step,
  selected,
  result,
  isLast,
  language,
  onToggle,
  onSubmit,
  onContinue,
}: StepPanelProps) {
  const id = useId();
  const locked = result !== undefined;
  const limit = pickLimit(step);
  const atLimit = step.select === "multiple" && selected.length >= limit;
  const instruction =
    step.select === "single"
      ? UI.chooseOne[language]
      : UI.chooseUpTo[language].replace("{n}", String(limit));

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (locked) onContinue();
        else onSubmit();
      }}
    >
      {step.info && (
        <p className="rounded-lg border border-border px-3 py-2 text-sm text-fg">
          <VerifyText text={step.info[language]} language={language} />
        </p>
      )}
      <fieldset className="space-y-2" disabled={locked}>
        <legend className="mb-1 font-medium text-fg">
          {STAGE_LABELS[step.stage][language]}: {step.prompt[language]}
        </legend>
        <p className="text-xs text-fg-muted">{instruction}</p>
        {step.options.map((option) => {
          const checked = selected.includes(option.id);
          return (
            <div key={option.id} className="space-y-1">
              <label className="flex items-start gap-2.5 text-sm text-fg">
                <input
                  type={step.select === "single" ? "radio" : "checkbox"}
                  name={`${id}-options`}
                  className="mt-0.5 size-4 accent-[var(--color-accent)]"
                  checked={checked}
                  disabled={!checked && atLimit}
                  onChange={() => onToggle(option.id)}
                />
                <span>
                  <VerifyText text={option.text[language]} language={language} />
                </span>
              </label>
              {locked && (checked || option.points > 0) && (
                <OptionFeedback
                  checked={checked}
                  points={option.points}
                  harmful={option.harmful === true}
                  feedback={option.feedback[language]}
                  language={language}
                />
              )}
            </div>
          );
        })}
      </fieldset>

      {result && (
        <div className="space-y-2 rounded-lg bg-subtle px-3 py-2" aria-live="polite">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
            <Badge tone={VERDICT_TONE[result.verdict]}>
              {UI.verdict[result.verdict][language]}
            </Badge>
            <span>
              {result.earned}/{result.max} {UI.points[language]}
            </span>
          </p>
          <p className="text-sm text-fg">
            <span className="font-medium">{UI.teaching[language]}: </span>
            <VerifyText text={step.teaching[language]} language={language} />
          </p>
        </div>
      )}

      <Button type="submit" variant="primary" disabled={!locked && selected.length === 0}>
        {locked ? (isLast ? UI.results[language] : UI.continue[language]) : UI.check[language]}
      </Button>
    </form>
  );
}

interface OptionFeedbackProps {
  checked: boolean;
  points: number;
  harmful: boolean;
  feedback: string;
  language: Language;
}

function OptionFeedback({ checked, points, harmful, feedback, language }: OptionFeedbackProps) {
  const Icon = harmful
    ? AlertTriangle
    : points > 0
      ? checked
        ? CheckCircle2
        : CircleDot
      : XCircle;
  return (
    <p
      className={cn(
        "ml-6.5 flex items-start gap-1.5 text-xs",
        harmful ? "text-danger" : points > 0 ? "text-success" : "text-fg-muted",
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>
        <span className="font-medium">
          {checked ? UI.yourPick[language] : UI.scoring[language]}
          {harmful ? ` · ${UI.harmful[language]}` : ""} ({points > 0 ? `+${points}` : points}):{" "}
        </span>
        <VerifyText text={feedback} language={language} />
      </span>
    </p>
  );
}

interface CaseSummaryProps {
  simCase: SimCase;
  results: StepResult[];
  summary: ReturnType<typeof summarizeSim>;
  language: Language;
  onRestart: () => void;
  onNext: () => void;
}

function CaseSummary({ simCase, summary, language, onRestart, onNext }: CaseSummaryProps) {
  return (
    <section className="space-y-4" aria-label={UI.summary[language]}>
      <h3 className="text-base font-semibold text-fg">{UI.summary[language]}</h3>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Badge tone={percentTone(summary.percent)}>
          {UI.score[language]}: {summary.percent}%
        </Badge>
        <span className="text-fg-muted">
          {summary.earned}/{summary.max} {UI.points[language]}
        </span>
        <Badge tone={summary.harmfulChoices > 0 ? "danger" : "success"}>
          {UI.harmfulCount[language]}: {summary.harmfulChoices}
        </Badge>
      </div>
      {summary.branched && <Notice tone="warning">{UI.branched[language]}</Notice>}

      <div className="space-y-1">
        <h4 className="text-sm font-medium text-fg">{UI.byStage[language]}</h4>
        <ul className="grid gap-1 text-sm @2xl:grid-cols-2">
          {summary.byStage.map((row) => (
            <li key={row.stage} className="flex justify-between rounded-md bg-subtle px-2.5 py-1">
              <span>{STAGE_LABELS[row.stage][language]}</span>
              <span className="tabular-nums">
                {row.earned}/{row.max}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm text-fg">
        <span className="font-medium">{UI.diagnosis[language]}: </span>
        {simCase.finalDiagnosis[language]}
      </p>
      <div className="space-y-1">
        <h4 className="text-sm font-medium text-fg">{UI.keyPoints[language]}</h4>
        <ul className="list-disc space-y-1 pl-5 text-sm text-fg">
          {simCase.keyPoints.map((point) => (
            <li key={point.en}>
              <VerifyText text={point[language]} language={language} />
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="secondary" onClick={onRestart}>
          {UI.restart[language]}
        </Button>
        <Button type="button" variant="primary" onClick={onNext}>
          {UI.next[language]}
        </Button>
      </div>
    </section>
  );
}
