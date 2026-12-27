"use client";

import { Badge, type BadgeTone, Button, Notice, Progress, Surface, cn } from "@medos/ui";
import { Download, Pause, Play, RotateCcw, Save, Square, Trash2 } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { type Language, bi } from "./bilingual";
import { scoreStation } from "./osce-grading";
import {
  type HistoryStore,
  type OsceSession,
  addSession,
  buildExport,
  exportFileName,
  localHistoryStore,
} from "./osce-history";
import { DOMAIN_LABELS, OSCE_STATIONS, PHASE_LABELS, stationById } from "./osce-stations";
import {
  INITIAL_TIMER,
  OSCE_PHASES,
  type OscePhase,
  STATION_MS,
  elapsedMs,
  formatClock,
  phaseAt,
  timerReducer,
} from "./osce-timer";

/*
 * The 8-minute OSCE station: a phase clock (2 min history, 4 min examination,
 * 2 min management), a weighted examiner checklist that a peer or the student
 * ticks, a live score by domain, and a history of saved attempts in this
 * browser with JSON export.
 */

const UI = {
  station: bi("Station", "Station"),
  provenance: bi(
    "Sample station and mark sheet written by Claude for practice. Your university's mark sheet takes priority.",
    "Beispielstation und Bewertungsbogen, von Claude zum Üben geschrieben. Der Bewertungsbogen deiner Universität hat Vorrang.",
  ),
  translation: bi(
    "",
    "Die deutsche Fassung ist eine Übersetzung von Claude und wurde nicht muttersprachlich geprüft.",
  ),
  brief: bi("Candidate brief", "Aufgabenstellung"),
  timer: bi("Station timer", "Stationstimer"),
  remaining: bi("left in station", "verbleibend"),
  phaseLeft: bi("left in this phase", "verbleibend in dieser Phase"),
  start: bi("Start", "Start"),
  pause: bi("Pause", "Pause"),
  resume: bi("Resume", "Fortsetzen"),
  finish: bi("End station", "Station beenden"),
  reset: bi("Reset", "Zurücksetzen"),
  ready: bi("Ready", "Bereit"),
  paused: bi("Paused", "Pausiert"),
  timeUp: bi("Time is up", "Die Zeit ist um"),
  ended: bi("Station ended", "Station beendet"),
  phaseNow: bi("Now", "Jetzt"),
  checklist: bi("Examiner checklist", "Prüfer-Checkliste"),
  weight: bi("weight", "Gewichtung"),
  score: bi("Score", "Punktzahl"),
  points: bi("points", "Punkte"),
  byDomain: bi("By domain", "Nach Bereich"),
  save: bi("Save session", "Durchgang speichern"),
  saved: bi("Session saved in this browser.", "Durchgang in diesem Browser gespeichert."),
  saveFailed: bi(
    "This browser did not allow the session to be stored. Export it now if you want to keep it.",
    "Dieser Browser hat das Speichern nicht erlaubt. Exportiere den Durchgang jetzt, wenn du ihn behalten möchtest.",
  ),
  history: bi("Saved sessions", "Gespeicherte Durchgänge"),
  historyHint: bi(
    "Kept in this browser only (last 50).",
    "Nur in diesem Browser gespeichert (die letzten 50).",
  ),
  noHistory: bi("No saved sessions yet.", "Noch keine gespeicherten Durchgänge."),
  export: bi("Export JSON", "JSON exportieren"),
  clear: bi("Clear history", "Verlauf löschen"),
  confirmClear: bi("Confirm: delete all saved sessions", "Bestätigen: alle Durchgänge löschen"),
  timeUsed: bi("time used", "benötigte Zeit"),
  changeStation: bi(
    "Reset the timer to change station.",
    "Setze den Timer zurück, um die Station zu wechseln.",
  ),
};

const PHASE_STYLE: Record<OscePhase, { bar: string; text: string }> = {
  history: { bar: "bg-accent", text: "text-accent" },
  examination: { bar: "bg-teal", text: "text-teal" },
  management: { bar: "bg-violet", text: "text-violet" },
};

function percentTone(percent: number): BadgeTone {
  if (percent >= 70) return "success";
  if (percent >= 50) return "warning";
  return "danger";
}

function newId(now: number): string {
  return globalThis.crypto?.randomUUID?.() ?? `osce-${now}-${Math.random().toString(36).slice(2)}`;
}

const subscribeNothing = () => () => {};

function downloadJson(fileName: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export interface OsceTrainerProps {
  language: Language;
  /** Injected for tests; defaults to Date.now. */
  clock?: () => number;
  /** Injected for tests; defaults to this browser's localStorage. */
  store?: HistoryStore;
}

export function OsceTrainer({ language, clock = Date.now, store }: OsceTrainerProps) {
  const selectId = useId();
  const firstStation = OSCE_STATIONS[0];
  if (!firstStation) throw new Error("No OSCE stations are registered.");

  const historyStore = useMemo(
    () => store ?? localHistoryStore(typeof window === "undefined" ? null : window.localStorage),
    [store],
  );
  const [stationId, setStationId] = useState(firstStation.id);
  const [timer, dispatch] = useReducer(timerReducer, INITIAL_TIMER);
  const [now, setNow] = useState(() => clock());
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [history, setHistory] = useState<OsceSession[]>(() => historyStore.read());
  // Stored history exists only in the browser: show it after hydration so the markup matches.
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const shownHistory = hydrated ? history : [];
  const [saveState, setSaveState] = useState<"idle" | "saved" | "failed">("idle");
  const [confirmClear, setConfirmClear] = useState(false);
  /** Saving again after more ticks updates the same history entry. */
  const savedId = useRef<string | null>(null);

  const station = stationById(stationId) ?? firstStation;
  const score = useMemo(() => scoreStation(station, checked), [station, checked]);
  const elapsed = elapsedMs(timer, now);
  const status = phaseAt(elapsed);
  const running = timer.status === "running";

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      const current = clock();
      setNow(current);
      dispatch({ type: "tick", now: current });
    }, 250);
    return () => window.clearInterval(interval);
  }, [running, clock]);

  // Announced by screen readers when it changes: once per phase, and when the station ends.
  const announcement =
    timer.status === "idle"
      ? ""
      : timer.status === "finished"
        ? elapsed >= STATION_MS
          ? UI.timeUp[language]
          : UI.ended[language]
        : `${PHASE_LABELS[status.phase][language]}: ${OSCE_PHASES[status.index]?.minutes ?? 0} min`;

  const act = (type: "start" | "pause" | "resume" | "finish") => {
    const current = clock();
    setNow(current);
    dispatch({ type, now: current });
  };

  const reset = () => {
    dispatch({ type: "reset" });
    setNow(clock());
    setChecked(new Set());
    setSaveState("idle");
    savedId.current = null;
  };

  const toggle = (itemId: string) => {
    setSaveState("idle");
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  const save = () => {
    const current = clock();
    if (timer.status === "running" || timer.status === "paused") act("finish");
    savedId.current ??= newId(current);
    const session: OsceSession = {
      id: savedId.current,
      stationId: station.id,
      completedAt: new Date(current).toISOString(),
      elapsedMs: elapsedMs(timer, current),
      checkedItemIds: station.items.filter((item) => checked.has(item.id)).map((item) => item.id),
      earned: score.earned,
      possible: score.possible,
      percent: score.percent,
      byDomain: score.byDomain,
    };
    const next = addSession(history, session);
    setHistory(next);
    setSaveState(historyStore.write(next) ? "saved" : "failed");
  };

  const clearHistory = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setHistory([]);
    historyStore.write([]);
    setConfirmClear(false);
  };

  const exportHistory = () => {
    const date = new Date(clock());
    downloadJson(exportFileName(date), buildExport(history, date));
  };

  const statusLabel =
    timer.status === "idle"
      ? UI.ready[language]
      : timer.status === "paused"
        ? UI.paused[language]
        : timer.status === "finished"
          ? elapsed >= STATION_MS
            ? UI.timeUp[language]
            : UI.ended[language]
          : `${UI.phaseNow[language]}: ${PHASE_LABELS[status.phase][language]}`;

  return (
    <div className="space-y-6">
      <Notice>
        {UI.provenance[language]}
        {language === "de" && <> {UI.translation.de}</>}
      </Notice>

      <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Surface className="space-y-5 p-5">
          <div className="space-y-1">
            <label htmlFor={selectId} className="text-xs font-medium text-fg-muted">
              {UI.station[language]}
            </label>
            <select
              id={selectId}
              value={station.id}
              disabled={timer.status !== "idle"}
              title={timer.status !== "idle" ? UI.changeStation[language] : undefined}
              onChange={(event) => {
                setStationId(event.target.value);
                setChecked(new Set());
                setSaveState("idle");
                savedId.current = null;
              }}
              className="h-9 w-full rounded-lg border border-border bg-surface px-2 text-sm text-fg disabled:opacity-60"
            >
              {OSCE_STATIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.title[language]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-fg">{UI.brief[language]}</h3>
            <p className="text-sm leading-relaxed text-fg-muted">{station.brief[language]}</p>
          </div>

          <section aria-label={UI.timer[language]} className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p
                  className="font-mono text-5xl font-semibold text-fg tabular-nums"
                  data-testid="osce-clock"
                >
                  {formatClock(status.totalRemainingMs)}
                </p>
                <p className="text-xs text-fg-subtle">{UI.remaining[language]}</p>
              </div>
              <div className="text-right">
                <p
                  className={cn(
                    "text-sm font-semibold",
                    timer.status === "running" ? PHASE_STYLE[status.phase].text : "text-fg-muted",
                  )}
                  data-testid="osce-status"
                >
                  {statusLabel}
                </p>
                {timer.status !== "finished" && timer.status !== "idle" && (
                  <p className="text-xs text-fg-subtle">
                    {formatClock(status.phaseRemainingMs)} {UI.phaseLeft[language]}
                  </p>
                )}
              </div>
            </div>

            <div className="flex gap-1" aria-hidden="true">
              {OSCE_PHASES.map((phase, index) => {
                const phaseMs = phase.minutes * 60_000;
                const fill =
                  index < status.index || status.finished
                    ? 100
                    : index === status.index
                      ? (status.phaseElapsedMs / phaseMs) * 100
                      : 0;
                return (
                  <div
                    key={phase.id}
                    className="space-y-1"
                    style={{ flexGrow: phase.minutes, flexBasis: 0 }}
                  >
                    <div className="h-2.5 overflow-hidden rounded-full bg-subtle">
                      <div
                        className={cn("h-full transition-[width]", PHASE_STYLE[phase.id].bar)}
                        style={{ width: `${fill}%` }}
                      />
                    </div>
                    <p
                      className={cn(
                        "text-[11px]",
                        index === status.index && timer.status === "running"
                          ? cn("font-semibold", PHASE_STYLE[phase.id].text)
                          : "text-fg-subtle",
                      )}
                    >
                      {PHASE_LABELS[phase.id][language]} · {phase.minutes} min
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="sr-only" aria-live="polite" data-testid="osce-announcement">
              {announcement}
            </p>

            <div className="flex flex-wrap gap-2">
              {timer.status === "idle" && (
                <Button variant="primary" onClick={() => act("start")}>
                  <Play aria-hidden="true" /> {UI.start[language]}
                </Button>
              )}
              {timer.status === "running" && (
                <Button onClick={() => act("pause")}>
                  <Pause aria-hidden="true" /> {UI.pause[language]}
                </Button>
              )}
              {timer.status === "paused" && (
                <Button variant="primary" onClick={() => act("resume")}>
                  <Play aria-hidden="true" /> {UI.resume[language]}
                </Button>
              )}
              {(timer.status === "running" || timer.status === "paused") && (
                <Button onClick={() => act("finish")}>
                  <Square aria-hidden="true" /> {UI.finish[language]}
                </Button>
              )}
              {timer.status !== "idle" && (
                <Button variant="ghost" onClick={reset}>
                  <RotateCcw aria-hidden="true" /> {UI.reset[language]}
                </Button>
              )}
            </div>
          </section>
        </Surface>

        <Surface className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-fg">{UI.score[language]}</h3>
            <Badge tone={percentTone(score.percent)} className="text-sm" data-testid="osce-score">
              {score.percent}%
            </Badge>
          </div>
          <p className="text-sm text-fg-muted">
            {score.earned} / {score.possible} {UI.points[language]}
          </p>
          <div className="space-y-3">
            <h4 className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
              {UI.byDomain[language]}
            </h4>
            {score.byDomain.map((part) => (
              <div key={part.key} className="space-y-1">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="text-fg-muted">{DOMAIN_LABELS[part.key][language]}</span>
                  <span className="text-fg-subtle tabular-nums">
                    {part.percent}% ({part.earned}/{part.possible})
                  </span>
                </div>
                <Progress
                  value={part.earned}
                  max={part.possible}
                  label={DOMAIN_LABELS[part.key][language]}
                  valueText={`${part.percent}%`}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={save} disabled={timer.status === "idle"}>
              <Save aria-hidden="true" /> {UI.save[language]}
            </Button>
            {saveState === "saved" && (
              <p className="text-sm text-success" role="status">
                {UI.saved[language]}
              </p>
            )}
          </div>
          {saveState === "failed" && <Notice tone="warning">{UI.saveFailed[language]}</Notice>}
        </Surface>
      </div>

      <Surface className="space-y-5 p-5">
        <h3 className="font-semibold text-fg">{UI.checklist[language]}</h3>
        {OSCE_PHASES.map((phase) => {
          const items = station.items.filter((item) => item.phase === phase.id);
          const current = timer.status === "running" && status.phase === phase.id;
          return (
            <fieldset
              key={phase.id}
              className={cn(
                "space-y-2 rounded-lg border p-3",
                current ? "border-border-strong bg-subtle" : "border-border",
              )}
            >
              <legend className={cn("px-1 text-sm font-semibold", PHASE_STYLE[phase.id].text)}>
                {PHASE_LABELS[phase.id][language]} · {phase.minutes} min
              </legend>
              {items.map((item) => (
                <label key={item.id} className="flex items-start gap-2.5 text-sm text-fg">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-[var(--color-accent)]"
                    checked={checked.has(item.id)}
                    onChange={() => toggle(item.id)}
                  />
                  <span className="flex-1">{item.label[language]}</span>
                  <Badge tone="outline" title={UI.weight[language]}>
                    ×{item.weight}
                  </Badge>
                  <span className="hidden w-36 text-right text-xs text-fg-subtle @2xl:inline">
                    {DOMAIN_LABELS[item.domain][language]}
                  </span>
                </label>
              ))}
            </fieldset>
          );
        })}
      </Surface>

      <Surface className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-fg">{UI.history[language]}</h3>
            <p className="text-xs text-fg-subtle">{UI.historyHint[language]}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={exportHistory} disabled={shownHistory.length === 0}>
              <Download aria-hidden="true" /> {UI.export[language]}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={clearHistory}
              disabled={shownHistory.length === 0}
              onBlur={() => setConfirmClear(false)}
            >
              <Trash2 aria-hidden="true" />{" "}
              {confirmClear ? UI.confirmClear[language] : UI.clear[language]}
            </Button>
          </div>
        </div>
        {shownHistory.length === 0 ? (
          <p className="text-sm text-fg-muted">{UI.noHistory[language]}</p>
        ) : (
          <ul className="divide-y divide-border text-sm" data-testid="osce-history">
            {shownHistory.map((session) => (
              <li
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="text-fg">
                  {stationById(session.stationId)?.title[language] ?? session.stationId}
                </span>
                <span className="text-fg-muted">
                  {new Date(session.completedAt).toLocaleString(
                    language === "de" ? "de-DE" : "en-GB",
                  )}{" "}
                  · {formatClock(session.elapsedMs)} {UI.timeUsed[language]}
                </span>
                <Badge tone={percentTone(session.percent)}>{session.percent}%</Badge>
              </li>
            ))}
          </ul>
        )}
      </Surface>
    </div>
  );
}
