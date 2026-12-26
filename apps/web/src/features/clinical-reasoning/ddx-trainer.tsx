"use client";

import { Badge, type BadgeTone, Button, Notice, Surface, cn } from "@medos/ui";
import { AlertTriangle, CheckCircle2, CircleSlash, XCircle } from "lucide-react";
import { useId, useState } from "react";

import { type Bilingual, type Language, bi } from "./bilingual";
import {
  type DdxAnswer,
  type DdxResult,
  DDX_WEIGHTS,
  gradeVignette,
  isAnswerComplete,
} from "./ddx-logic";
import type { Vignette } from "./ddx-types";
import { SPECIALTY_LABELS, SPECIALTY_ORDER, VIGNETTES } from "./ddx-vignettes";
import { REASONING_SOURCES } from "./sources";
import { VerifyText } from "./verify-text";

/*
 * The differential diagnosis trainer: read a vignette, tick the red flags,
 * rank three differentials, pick the first-line workup, then compare with the
 * key. Answers stay in memory for this visit only.
 */

const UI = {
  cases: bi("Cases", "Fälle"),
  provenance: bi(
    "Practice case written by Claude for MedOS, not taken from your lectures. Figures marked VERIFY need checking against the guideline you are taught.",
    "Übungsfall, von Claude für MedOS geschrieben, nicht aus deinen Vorlesungen. Mit VERIFY markierte Werte bitte mit der Leitlinie abgleichen, nach der du unterrichtet wirst.",
  ),
  translation: bi(
    "",
    "Die deutsche Fassung ist eine Übersetzung von Claude und wurde nicht muttersprachlich geprüft.",
  ),
  findings: bi("Observations", "Befunde"),
  step1: bi("1. Tick every must-not-miss red flag", "1. Alle Warnzeichen (Red Flags) ankreuzen"),
  step2: bi(
    "2. Rank your top three differentials",
    "2. Die drei wichtigsten Differenzialdiagnosen ordnen",
  ),
  step3: bi("3. Choose the first-line workup", "3. Die Diagnostik der ersten Wahl auswählen"),
  rank: [
    bi("Most likely", "Am wahrscheinlichsten"),
    bi("Second", "Zweitens"),
    bi("Third", "Drittens"),
  ],
  choose: bi("Choose a diagnosis", "Diagnose wählen"),
  check: bi("Check my reasoning", "Überlegung prüfen"),
  incomplete: bi(
    "Rank three different diagnoses and choose a workup to check your answer.",
    "Ordne drei verschiedene Diagnosen und wähle eine Diagnostik, um die Antwort zu prüfen.",
  ),
  retry: bi("Try again", "Nochmal versuchen"),
  next: bi("Next case", "Nächster Fall"),
  feedback: bi("Feedback", "Rückmeldung"),
  overall: bi("Overall", "Gesamt"),
  redFlags: bi("Red flags", "Warnzeichen"),
  differentials: bi("Differentials", "Differenzialdiagnosen"),
  workup: bi("Workup", "Diagnostik"),
  hit: bi("Spotted", "Erkannt"),
  missed: bi("Missed", "Übersehen"),
  falseAlarm: bi("Not a red flag", "Kein Warnzeichen"),
  key: bi("Key", "Lösung"),
  exact: bi("Right position", "Richtige Position"),
  inKey: bi("In the top three, other position", "In den Top drei, andere Position"),
  notInKey: bi("Not in the top three", "Nicht in den Top drei"),
  mustNotMiss: bi("Must-not-miss diagnosis left out:", "Nicht zu übersehende Diagnose fehlt:"),
  yourChoice: bi("Your choice", "Deine Wahl"),
  bestChoice: bi("First-line choice", "Erste Wahl"),
  summary: bi("Why", "Warum"),
  pearls: bi("Clinical pearls", "Klinische Merksätze"),
  sources: bi("Sources", "Quellen"),
  accessed: bi("read", "gelesen"),
  score: bi("Last score", "Letztes Ergebnis"),
};

const EMPTY_ANSWER: DdxAnswer = { redFlagIds: [], ranked: ["", "", ""], workupId: null };

function percentTone(percent: number): BadgeTone {
  if (percent >= 80) return "success";
  if (percent >= 50) return "warning";
  return "danger";
}

function nameOf(
  options: readonly { id: string; name: Bilingual }[],
  id: string,
  language: Language,
) {
  return options.find((option) => option.id === id)?.name[language] ?? id;
}

export function DdxTrainer({ language }: { language: Language }) {
  const first = VIGNETTES[0];
  if (!first) throw new Error("No vignettes are registered.");
  const [selectedId, setSelectedId] = useState(first.id);
  const [answers, setAnswers] = useState<Record<string, DdxAnswer>>({});
  const [results, setResults] = useState<Record<string, DdxResult>>({});

  const vignette = VIGNETTES.find((item) => item.id === selectedId) ?? first;
  const answer = answers[vignette.id] ?? EMPTY_ANSWER;
  const result = results[vignette.id];

  const update = (next: Partial<DdxAnswer>) =>
    setAnswers((current) => ({ ...current, [vignette.id]: { ...answer, ...next } }));

  const submit = () => {
    if (!isAnswerComplete(answer)) return;
    setResults((current) => ({ ...current, [vignette.id]: gradeVignette(vignette, answer) }));
  };

  const retry = () => {
    setAnswers((current) => ({ ...current, [vignette.id]: EMPTY_ANSWER }));
    setResults((current) => {
      const next = { ...current };
      delete next[vignette.id];
      return next;
    });
  };

  const goNext = () => {
    const index = VIGNETTES.findIndex((item) => item.id === vignette.id);
    const next = VIGNETTES[(index + 1) % VIGNETTES.length];
    if (next) setSelectedId(next.id);
  };

  return (
    <div className="grid gap-6 @4xl:grid-cols-[240px_minmax(0,1fr)]">
      <nav aria-label={UI.cases[language]} className="space-y-4">
        {SPECIALTY_ORDER.map((specialty) => (
          <div key={specialty} className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
              {SPECIALTY_LABELS[specialty][language]}
            </p>
            <ul className="space-y-0.5">
              {VIGNETTES.filter((item) => item.specialty === specialty).map((item) => {
                const score = results[item.id]?.percent;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      aria-current={item.id === vignette.id ? "true" : undefined}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                        item.id === vignette.id
                          ? "bg-accent-soft font-medium text-accent"
                          : "text-fg-muted hover:bg-subtle hover:text-fg",
                      )}
                    >
                      <span>{item.title[language]}</span>
                      {score !== undefined && (
                        <Badge tone={percentTone(score)} title={UI.score[language]}>
                          {score}%
                        </Badge>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="min-w-0 space-y-6">
        <VignetteCase
          key={vignette.id}
          vignette={vignette}
          answer={answer}
          result={result}
          language={language}
          onChange={update}
          onSubmit={submit}
          onRetry={retry}
          onNext={goNext}
        />
      </div>
    </div>
  );
}

interface VignetteCaseProps {
  vignette: Vignette;
  answer: DdxAnswer;
  result: DdxResult | undefined;
  language: Language;
  onChange: (next: Partial<DdxAnswer>) => void;
  onSubmit: () => void;
  onRetry: () => void;
  onNext: () => void;
}

function VignetteCase({
  vignette,
  answer,
  result,
  language,
  onChange,
  onSubmit,
  onRetry,
  onNext,
}: VignetteCaseProps) {
  const id = useId();
  const locked = result !== undefined;
  const complete = isAnswerComplete(answer);
  const sortedDiagnoses = [...vignette.diagnoses].sort((a, b) =>
    a.name[language].localeCompare(b.name[language], language),
  );

  const toggleFlag = (findingId: string, checked: boolean) =>
    onChange({
      redFlagIds: checked
        ? [...answer.redFlagIds, findingId]
        : answer.redFlagIds.filter((item) => item !== findingId),
    });

  const setRank = (position: number, diagnosisId: string) => {
    const ranked = [...answer.ranked];
    ranked[position] = diagnosisId;
    onChange({ ranked });
  };

  return (
    <>
      <Surface className="space-y-5 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">{SPECIALTY_LABELS[vignette.specialty][language]}</Badge>
          <h2 className="text-lg font-semibold text-fg">{vignette.title[language]}</h2>
        </div>
        <Notice>
          {UI.provenance[language]}
          {language === "de" && <> {UI.translation.de}</>}
        </Notice>
        <p className="leading-relaxed text-fg">{vignette.stem[language]}</p>
        <p className="rounded-lg bg-subtle px-3 py-2 text-sm text-fg-muted">
          {vignette.vitals[language]}
        </p>

        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <fieldset className="space-y-2" disabled={locked}>
            <legend className="mb-2 font-medium text-fg">{UI.step1[language]}</legend>
            {vignette.findings.map((finding) => (
              <label key={finding.id} className="flex items-start gap-2.5 text-sm text-fg">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-[var(--color-accent)]"
                  checked={answer.redFlagIds.includes(finding.id)}
                  onChange={(event) => toggleFlag(finding.id, event.target.checked)}
                />
                <span>{finding.text[language]}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="space-y-2" disabled={locked}>
            <legend className="mb-2 font-medium text-fg">{UI.step2[language]}</legend>
            <div className="grid gap-3 @2xl:grid-cols-3">
              {UI.rank.map((label, position) => {
                const selectId = `${id}-rank-${position}`;
                return (
                  <div key={position} className="space-y-1">
                    <label htmlFor={selectId} className="text-xs font-medium text-fg-muted">
                      {position + 1}. {label[language]}
                    </label>
                    <select
                      id={selectId}
                      value={answer.ranked[position] ?? ""}
                      onChange={(event) => setRank(position, event.target.value)}
                      className="h-9 w-full rounded-lg border border-border bg-surface px-2 text-sm text-fg"
                    >
                      <option value="">{UI.choose[language]}</option>
                      {sortedDiagnoses.map((diagnosis) => (
                        <option
                          key={diagnosis.id}
                          value={diagnosis.id}
                          disabled={
                            answer.ranked.includes(diagnosis.id) &&
                            answer.ranked[position] !== diagnosis.id
                          }
                        >
                          {diagnosis.name[language]}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-2" disabled={locked}>
            <legend className="mb-2 font-medium text-fg">{UI.step3[language]}</legend>
            {vignette.workup.map((option) => (
              <label key={option.id} className="flex items-start gap-2.5 text-sm text-fg">
                <input
                  type="radio"
                  name={`${id}-workup`}
                  className="mt-0.5 size-4 accent-[var(--color-accent)]"
                  checked={answer.workupId === option.id}
                  onChange={() => onChange({ workupId: option.id })}
                />
                <span>
                  <VerifyText text={option.name[language]} language={language} />
                </span>
              </label>
            ))}
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            {locked ? (
              <>
                <Button type="button" variant="secondary" onClick={onRetry}>
                  {UI.retry[language]}
                </Button>
                <Button type="button" variant="primary" onClick={onNext}>
                  {UI.next[language]}
                </Button>
              </>
            ) : (
              <>
                <Button type="submit" variant="primary" disabled={!complete}>
                  {UI.check[language]}
                </Button>
                {!complete && <p className="text-sm text-fg-muted">{UI.incomplete[language]}</p>}
              </>
            )}
          </div>
        </form>
      </Surface>

      {result && <Feedback vignette={vignette} result={result} language={language} />}
    </>
  );
}

function DomainLine({ label, score, weight }: { label: string; score: number; weight: number }) {
  const percent = Math.round(score * 100);
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-fg-muted">
        {label} <span className="text-fg-subtle">({Math.round(weight * 100)}%)</span>
      </span>
      <Badge tone={percentTone(percent)}>{percent}%</Badge>
    </div>
  );
}

function Feedback({
  vignette,
  result,
  language,
}: {
  vignette: Vignette;
  result: DdxResult;
  language: Language;
}) {
  const verdictLabel = {
    exact: UI.exact[language],
    "in-key": UI.inKey[language],
    "not-in-key": UI.notInKey[language],
  };
  const chosen = vignette.workup.find((option) => option.id === result.workup.chosenId);
  const best = vignette.workup.find((option) => option.id === result.workup.correctId);

  return (
    <Surface className="space-y-6 p-5" aria-live="polite">
      <section aria-label={UI.feedback[language]} className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold text-fg">{UI.feedback[language]}</h3>
          <Badge tone={percentTone(result.percent)} className="text-sm">
            {UI.overall[language]}: {result.percent}%
          </Badge>
        </div>
        <DomainLine
          label={UI.redFlags[language]}
          score={result.redFlags.score}
          weight={DDX_WEIGHTS.redFlags}
        />
        <DomainLine
          label={UI.differentials[language]}
          score={result.differentials.score}
          weight={DDX_WEIGHTS.differentials}
        />
        <DomainLine
          label={UI.workup[language]}
          score={result.workup.score}
          weight={DDX_WEIGHTS.workup}
        />
      </section>

      <section className="space-y-2">
        <h4 className="text-sm font-semibold text-fg">{UI.redFlags[language]}</h4>
        <ul className="space-y-2">
          {vignette.findings.map((finding) => {
            const status = result.redFlags.hits.includes(finding.id)
              ? "hit"
              : result.redFlags.missed.includes(finding.id)
                ? "missed"
                : result.redFlags.falseAlarms.includes(finding.id)
                  ? "falseAlarm"
                  : null;
            return (
              <li key={finding.id} className="flex gap-2 text-sm">
                <span aria-hidden="true" className="mt-0.5 shrink-0 [&_svg]:size-4">
                  {status === "hit" && <CheckCircle2 className="text-success" />}
                  {status === "missed" && <XCircle className="text-danger" />}
                  {status === "falseAlarm" && <CircleSlash className="text-warning" />}
                  {status === null && <span className="inline-block size-4" />}
                </span>
                <span>
                  <span className="font-medium text-fg">{finding.text[language]}</span>
                  {status && (
                    <span className="ml-1.5 text-xs text-fg-subtle">({UI[status][language]})</span>
                  )}
                  <span className="block text-fg-muted">
                    <VerifyText text={finding.why[language]} language={language} />
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-2">
        <h4 className="text-sm font-semibold text-fg">{UI.differentials[language]}</h4>
        <ol className="space-y-1 text-sm">
          {result.differentials.picks.map((pick) => (
            <li key={pick.diagnosisId} className="flex flex-wrap items-center gap-2">
              <span className="text-fg">
                {pick.position + 1}. {nameOf(vignette.diagnoses, pick.diagnosisId, language)}
              </span>
              <Badge
                tone={
                  pick.verdict === "exact"
                    ? "success"
                    : pick.verdict === "in-key"
                      ? "warning"
                      : "danger"
                }
              >
                {verdictLabel[pick.verdict]}
              </Badge>
            </li>
          ))}
        </ol>
        <p className="text-sm text-fg-muted">
          {UI.key[language]}:{" "}
          {vignette.topThree
            .map(
              (diagnosisId, index) =>
                `${index + 1}. ${nameOf(vignette.diagnoses, diagnosisId, language)}`,
            )
            .join(" · ")}
        </p>
        {result.differentials.missedMustNotMiss.length > 0 && (
          <Notice tone="danger" icon={<AlertTriangle />}>
            {UI.mustNotMiss[language]}{" "}
            {result.differentials.missedMustNotMiss
              .map((diagnosisId) => nameOf(vignette.diagnoses, diagnosisId, language))
              .join(", ")}
          </Notice>
        )}
      </section>

      <section className="space-y-2 text-sm">
        <h4 className="font-semibold text-fg">{UI.workup[language]}</h4>
        {chosen && !result.workup.correct && (
          <p className="text-fg-muted">
            <span className="font-medium text-danger">{UI.yourChoice[language]}:</span>{" "}
            <VerifyText text={chosen.name[language]} language={language} /> –{" "}
            <VerifyText text={chosen.rationale[language]} language={language} />
          </p>
        )}
        {best && (
          <p className="text-fg-muted">
            <span className="font-medium text-success">{UI.bestChoice[language]}:</span>{" "}
            <VerifyText text={best.name[language]} language={language} /> –{" "}
            <VerifyText text={best.rationale[language]} language={language} />
          </p>
        )}
      </section>

      <section className="space-y-2 text-sm">
        <h4 className="font-semibold text-fg">{UI.summary[language]}</h4>
        <p className="text-fg-muted">
          <VerifyText text={vignette.explanation[language]} language={language} />
        </p>
      </section>

      <section className="space-y-2 text-sm">
        <h4 className="font-semibold text-fg">{UI.pearls[language]}</h4>
        <ul className="list-disc space-y-1 pl-5 text-fg-muted">
          {vignette.pearls.map((pearl, index) => (
            <li key={index}>
              <VerifyText text={pearl[language]} language={language} />
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2 text-sm">
        <h4 className="font-semibold text-fg">{UI.sources[language]}</h4>
        <ul className="space-y-1 text-fg-muted">
          {vignette.sourceIds.map((sourceId) => {
            const source = REASONING_SOURCES[sourceId];
            return (
              <li key={sourceId}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent underline-offset-2 hover:underline"
                >
                  {source.title}
                </a>
                . {source.publisher}
                {source.version ? `, ${source.version}` : ""} ({UI.accessed[language]}{" "}
                {source.accessed})
              </li>
            );
          })}
        </ul>
      </section>
    </Surface>
  );
}
