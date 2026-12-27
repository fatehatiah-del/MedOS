"use client";

import {
  Badge,
  Button,
  Notice,
  SegmentedControl,
  Surface,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@medos/ui";
import { Check, Languages, X } from "lucide-react";
import { useId, useMemo, useState, useSyncExternalStore } from "react";

import { createPreferenceStore } from "@/lib/preference-store";

import { READING_CHECKLIST } from "./checklist";
import { EcgDrawing } from "./ecg-drawing";
import { historyStore } from "./history-store";
import {
  CATEGORY_LABELS,
  ECG_PATTERNS,
  type EcgPattern,
  type Localized,
  type PatternCategory,
  type Statement,
  patternById,
} from "./patterns";
import {
  type QuizAnswer,
  type QuizQuestion,
  answerQuestion,
  buildQuiz,
  itemAccuracy,
  percent,
  quizResult,
} from "./quiz";
import { SOURCES } from "./sources";

type Language = "en" | "de";

const languageStore = createPreferenceStore<Language>({
  key: "medos.pattern-practice.language",
  values: ["en", "de"],
  fallback: "en",
});

const QUIZ_LENGTH = 10;

const UI = {
  library: { en: "Library", de: "Bibliothek" },
  quiz: { en: "Quiz", de: "Quiz" },
  checklist: { en: "Systematic reading", de: "Systematische Befundung" },
  features: { en: "Key features", de: "Wichtige Merkmale" },
  drawing: { en: "About this drawing", de: "Zu dieser Zeichnung" },
  start: { en: "Start a 10-question quiz", de: "Quiz mit 10 Fragen starten" },
  question: { en: "Question", de: "Frage" },
  identify: { en: "Which pattern is this?", de: "Welches Muster ist das?" },
  next: { en: "Next", de: "Weiter" },
  finish: { en: "See result", de: "Ergebnis anzeigen" },
  correct: { en: "Correct", de: "Richtig" },
  incorrect: { en: "Not quite: this is", de: "Nicht ganz: Das ist" },
  history: { en: "Score history", de: "Ergebnisverlauf" },
  noHistory: {
    en: "No quizzes yet. Results are kept in this browser only.",
    de: "Noch keine Quizze. Ergebnisse werden nur in diesem Browser gespeichert.",
  },
  weakest: { en: "Patterns to review", de: "Muster zum Wiederholen" },
  clear: { en: "Clear history", de: "Verlauf löschen" },
  again: { en: "New quiz", de: "Neues Quiz" },
  source: { en: "Source", de: "Quelle" },
} satisfies Record<string, Localized>;

function useLanguage() {
  const language = useSyncExternalStore(
    languageStore.subscribe,
    languageStore.get,
    languageStore.getServerSnapshot,
  );
  return [language, languageStore.set] as const;
}

function StatementList({
  statements,
  language,
}: {
  statements: readonly Statement[];
  language: Language;
}) {
  return (
    <ul className="space-y-2.5">
      {statements.map((statement) => {
        const source = statement.source ? SOURCES[statement.source] : null;
        return (
          <li key={statement.text.en} className="text-[14px] leading-relaxed text-fg">
            {statement.text[language]}{" "}
            {statement.verify ? (
              <Badge tone="warning" title="Not confirmed against a checked source">
                [VERIFY]
              </Badge>
            ) : null}
            {source ? (
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer noopener"
                className="text-[12.5px] whitespace-nowrap text-fg-subtle underline underline-offset-2 hover:text-fg"
                title={`${source.title} — ${source.authors}, ${source.publisher} (read ${source.checked})`}
              >
                {UI.source[language]}: {source.title}
              </a>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The reading checklist, with ticks to work through one ECG at a time (not saved). */
function ReadingChecklist({ language }: { language: Language }) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const baseId = useId();
  return (
    <ol className="space-y-3">
      {READING_CHECKLIST.map((step, index) => {
        const id = `${baseId}-${step.id}`;
        return (
          <li key={step.id} className="space-y-1.5">
            <label
              htmlFor={id}
              className="flex items-center gap-2 text-[14px] font-semibold text-fg"
            >
              <input
                id={id}
                type="checkbox"
                checked={ticked.has(step.id)}
                onChange={(event) =>
                  setTicked((current) => {
                    const next = new Set(current);
                    if (event.target.checked) next.add(step.id);
                    else next.delete(step.id);
                    return next;
                  })
                }
                className="size-4 accent-[var(--accent)]"
              />
              {index + 1}. {step.title[language]}
            </label>
            <div className="pl-6 text-fg-muted">
              <StatementList statements={step.points} language={language} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function PatternDetails({ pattern, language }: { pattern: EcgPattern; language: Language }) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-[18px] font-semibold text-fg">{pattern.name[language]}</h2>
        <p className="text-[14.5px] text-fg-muted">{pattern.summary[language]}</p>
      </div>
      <div className="space-y-2">
        <h3 className="text-[13px] font-semibold tracking-wide text-fg-subtle uppercase">
          {UI.features[language]}
        </h3>
        <StatementList statements={pattern.features} language={language} />
      </div>
      {pattern.drawing ? (
        <p className="text-[13px] text-fg-subtle">
          <span className="font-medium">{UI.drawing[language]}:</span> {pattern.drawing[language]}
        </p>
      ) : null}
    </div>
  );
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as PatternCategory[];

function Library({ language }: { language: Language }) {
  const [selectedId, setSelectedId] = useState(ECG_PATTERNS[0]!.id);
  const pattern = patternById(selectedId) ?? ECG_PATTERNS[0]!;
  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <nav aria-label={language === "de" ? "EKG-Muster" : "ECG patterns"} className="space-y-4">
        {CATEGORIES.map((category) => (
          <div key={category} className="space-y-1.5">
            <p className="text-[12px] font-semibold tracking-wide text-fg-subtle uppercase">
              {CATEGORY_LABELS[category][language]}
            </p>
            <ul className="space-y-0.5">
              {ECG_PATTERNS.filter((p) => p.category === category).map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-current={p.id === selectedId ? "true" : undefined}
                    onClick={() => setSelectedId(p.id)}
                    className="w-full rounded-md px-2 py-1 text-left text-[13.5px] text-fg-muted hover:bg-hover hover:text-fg aria-[current=true]:bg-accent-soft aria-[current=true]:font-medium aria-[current=true]:text-accent"
                  >
                    {p.name[language]}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="min-w-0 space-y-5">
        <EcgDrawing pattern={pattern} label={pattern.name[language]} />
        <PatternDetails pattern={pattern} language={language} />
      </div>
    </div>
  );
}

interface QuizState {
  questions: QuizQuestion[];
  index: number;
  answers: QuizAnswer[];
  saved: boolean;
}

const QUIZ_ITEMS = ECG_PATTERNS.map(({ id, category }) => ({ id, category }));

function Quiz({ language }: { language: Language }) {
  const [state, setState] = useState<QuizState | null>(null);
  const history = useSyncExternalStore(
    historyStore.subscribe,
    historyStore.get,
    historyStore.getServerSnapshot,
  );
  const accuracy = useMemo(() => itemAccuracy(history).slice(0, 5), [history]);

  const start = () =>
    setState({
      questions: buildQuiz(QUIZ_ITEMS, QUIZ_LENGTH, Date.now() >>> 0),
      index: 0,
      answers: [],
      saved: false,
    });

  const choose = (chosenId: string) =>
    setState((current) => {
      if (!current || current.answers.length > current.index) return current;
      const answer = answerQuestion(current.questions[current.index]!, chosenId);
      return { ...current, answers: [...current.answers, answer] };
    });

  const advance = () =>
    setState((current) => {
      if (!current) return current;
      const index = current.index + 1;
      if (index >= current.questions.length && !current.saved) {
        historyStore.add(quizResult("ecg", current.answers, new Date()));
        return { ...current, index, saved: true };
      }
      return { ...current, index };
    });

  const question =
    state && state.index < state.questions.length ? state.questions[state.index]! : null;
  const answered = state && question ? state.answers[state.index] : undefined;
  const shown = question ? patternById(question.answerId)! : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-5">
        {!state ? (
          <Button variant="primary" onClick={start}>
            {UI.start[language]}
          </Button>
        ) : question && shown ? (
          <div className="space-y-4">
            <p className="text-[13px] font-medium text-fg-subtle" aria-live="polite">
              {UI.question[language]} {state.index + 1} / {state.questions.length}
            </p>
            <EcgDrawing pattern={shown} label={UI.identify[language]} />
            <fieldset className="space-y-2">
              <legend className="mb-2 text-[15px] font-semibold text-fg">
                {UI.identify[language]}
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {question.options.map((optionId) => {
                  const option = patternById(optionId)!;
                  const isAnswer = optionId === question.answerId;
                  const isChosen = answered?.chosenId === optionId;
                  return (
                    <Button
                      key={optionId}
                      onClick={() => choose(optionId)}
                      disabled={answered !== undefined}
                      aria-pressed={isChosen}
                      className={
                        answered && isAnswer
                          ? "h-auto min-h-9 justify-start border-success text-left whitespace-normal"
                          : answered && isChosen
                            ? "h-auto min-h-9 justify-start border-danger text-left whitespace-normal"
                            : "h-auto min-h-9 justify-start text-left whitespace-normal"
                      }
                    >
                      {answered && isAnswer ? <Check aria-hidden="true" /> : null}
                      {answered && isChosen && !isAnswer ? <X aria-hidden="true" /> : null}
                      {option.name[language]}
                    </Button>
                  );
                })}
              </div>
            </fieldset>
            {answered ? (
              <div className="space-y-4" role="status">
                <p
                  className={
                    answered.correct ? "font-semibold text-success" : "font-semibold text-danger"
                  }
                >
                  {answered.correct
                    ? UI.correct[language]
                    : `${UI.incorrect[language]} ${shown.name[language]}.`}
                </p>
                <PatternDetails pattern={shown} language={language} />
                <Button variant="primary" onClick={advance}>
                  {state.index + 1 === state.questions.length
                    ? UI.finish[language]
                    : UI.next[language]}
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <Surface padding="md" className="space-y-3">
            <p className="text-[22px] font-semibold text-fg">
              {state.answers.filter((a) => a.correct).length} / {state.answers.length} (
              {percent(state.answers.filter((a) => a.correct).length, state.answers.length)} %)
            </p>
            <Button variant="primary" onClick={start}>
              {UI.again[language]}
            </Button>
          </Surface>
        )}
      </div>
      <aside className="space-y-4">
        <h2 className="text-[15px] font-semibold text-fg">{UI.history[language]}</h2>
        {history.length === 0 ? (
          <p className="text-[13.5px] text-fg-muted">{UI.noHistory[language]}</p>
        ) : (
          <>
            <ul className="space-y-1 text-[13.5px] text-fg-muted">
              {history.slice(0, 8).map((result) => (
                <li key={result.finishedAt} className="flex justify-between gap-3">
                  <span>
                    {new Date(result.finishedAt).toLocaleString(
                      language === "de" ? "de-DE" : "en-GB",
                      {
                        dateStyle: "short",
                        timeStyle: "short",
                      },
                    )}
                  </span>
                  <span className="font-medium text-fg tabular-nums">
                    {result.correct}/{result.total} ({percent(result.correct, result.total)} %)
                  </span>
                </li>
              ))}
            </ul>
            <div className="space-y-1.5">
              <h3 className="text-[13px] font-semibold text-fg-subtle">{UI.weakest[language]}</h3>
              <ul className="space-y-1 text-[13.5px] text-fg-muted">
                {accuracy.map((entry) => (
                  <li key={entry.itemId} className="flex justify-between gap-3">
                    <span>{patternById(entry.itemId)?.name[language] ?? entry.itemId}</span>
                    <span className="tabular-nums">
                      {entry.correct}/{entry.seen}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <Button size="sm" variant="ghost" onClick={historyStore.clear}>
              {UI.clear[language]}
            </Button>
          </>
        )}
      </aside>
    </div>
  );
}

export function PatternPractice() {
  const [language, setLanguage] = useLanguage();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <SegmentedControl<Language>
          legend="Language / Sprache"
          value={language}
          onValueChange={setLanguage}
          options={[
            { value: "en", label: "English", icon: <Languages /> },
            { value: "de", label: "Deutsch" },
          ]}
        />
      </div>
      <Notice title={language === "de" ? "Herkunft:" : "Provenance:"}>
        {language === "de"
          ? "Diese EKG-Zeichnungen und Erklärungen hat Claude für MedOS aus den verlinkten Quellen erstellt; sie stammen nicht aus deinen Vorlesungen. Die Zeichnungen sind Lehrschemata, keine Aufzeichnungen. Der deutsche Text ist Claudes eigene Übersetzung und wurde weder von Muttersprachlern noch ärztlich geprüft. Mit [VERIFY] markierte Aussagen sind durch keine geprüfte Quelle belegt."
          : "These ECG drawings and explanations were written by Claude for MedOS from the linked sources; they do not come from your lectures. The drawings are teaching schematics, not recordings. The German text is Claude's own translation and has not been checked by a native speaker or a clinician. Statements marked [VERIFY] are not backed by a checked source."}
      </Notice>
      <Tabs defaultValue="library">
        <TabsList>
          <TabsTrigger value="library">{UI.library[language]}</TabsTrigger>
          <TabsTrigger value="quiz">{UI.quiz[language]}</TabsTrigger>
          <TabsTrigger value="checklist">{UI.checklist[language]}</TabsTrigger>
        </TabsList>
        <TabsContent value="library">
          <Library language={language} />
        </TabsContent>
        <TabsContent value="quiz">
          <Quiz language={language} />
        </TabsContent>
        <TabsContent value="checklist">
          <Surface padding="md">
            <ReadingChecklist language={language} />
          </Surface>
        </TabsContent>
      </Tabs>
    </div>
  );
}
