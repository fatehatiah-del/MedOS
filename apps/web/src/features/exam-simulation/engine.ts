import type { DeckQuestion, StudyDeck } from "./deck";

/*
 * The timed exam simulation, as pure functions: which questions an exam asks,
 * how answers, flags and navigation change its state, when time runs out, and
 * how a submitted exam is marked and broken down by domain.
 *
 * Marking follows the server's rules for MCQ sessions: a question whose
 * source states no answer is not scored; an unanswered question with a stated
 * answer counts as not correct.
 */

/** Seconds per question unless the user chooses otherwise (as the lecture Exam mode). */
export const SECONDS_PER_QUESTION = 90;
/** The longest exam that can be set, in minutes. */
export const MAX_MINUTES = 600;
/** A domain is weak below this share of correct answers... */
export const WEAK_THRESHOLD = 0.7;
/** ...once it has at least this many scored questions. */
export const WEAK_MIN_SCORED = 2;

export type DomainKind = "lecture" | "topic";

export interface SimulationConfig {
  /** At most this many questions; null for every question that matches. */
  count: number | null;
  /** Null for untimed. */
  timeLimitSeconds: number | null;
  /** Only questions of these lectures; null or empty for all. */
  lectureIds?: readonly string[] | null;
  /** Only questions of these topics; null or empty for all. */
  topics?: readonly string[] | null;
  /** These questions are asked first (a drill puts missed questions first). */
  prioritise?: readonly string[];
  shuffle: boolean;
  /** "Exam simulation" or "Weak-topic drill". */
  label: string;
}

export interface SimulationState {
  id: string;
  courseSlug: string;
  /** The deck the exam was built from, to notice a newer import. */
  deckGeneratedAt: string;
  label: string;
  questionIds: string[];
  answers: Record<string, number>;
  flagged: string[];
  /** Time spent on each question, in milliseconds. */
  timeMs: Record<string, number>;
  index: number;
  /** Epoch milliseconds. */
  startedAt: number;
  /** Epoch milliseconds; null for untimed. */
  deadline: number | null;
  status: "in-progress" | "submitted";
  submittedAt: number | null;
}

export type SimulationAction =
  | { type: "answer"; id: string; optionIndex: number }
  | { type: "toggle-flag"; id: string }
  | { type: "go"; index: number; now: number; spentMs: number }
  | { type: "submit"; now: number; spentMs: number };

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }
  return result;
}

const nonEmpty = (values: readonly string[] | null | undefined) =>
  values && values.length > 0 ? new Set(values) : null;

/** The questions of a deck that match a configuration, before ordering and count. */
export function matchingQuestions(deck: StudyDeck, config: SimulationConfig): DeckQuestion[] {
  const lectures = nonEmpty(config.lectureIds);
  const topics = nonEmpty(config.topics);
  return deck.questions.filter(
    (entry) =>
      (!lectures || lectures.has(entry.lectureId)) &&
      (!topics || (entry.question.topic !== null && topics.has(entry.question.topic))),
  );
}

/** The ids of the questions an exam asks, in order. Empty when none match. */
export function selectSimulationQuestions(
  deck: StudyDeck,
  config: SimulationConfig,
  random: () => number = Math.random,
): string[] {
  const pool = matchingQuestions(deck, config);
  const first = new Set(config.prioritise ?? []);
  const ordered = (items: DeckQuestion[]) => (config.shuffle ? shuffled(items, random) : items);
  const questions = [
    ...ordered(pool.filter((entry) => first.has(entry.id))),
    ...ordered(pool.filter((entry) => !first.has(entry.id))),
  ];
  const limit = config.count !== null && config.count > 0 ? config.count : questions.length;
  return questions.slice(0, limit).map((entry) => entry.id);
}

/** The default time limit for a number of questions, in seconds. */
export function defaultTimeLimit(questionCount: number): number {
  return Math.min(questionCount * SECONDS_PER_QUESTION, MAX_MINUTES * 60);
}

/** A new exam, or null when no question matches. */
export function createSimulation(
  deck: StudyDeck,
  config: SimulationConfig,
  now: number,
  random: () => number = Math.random,
): SimulationState | null {
  const questionIds = selectSimulationQuestions(deck, config, random);
  if (questionIds.length === 0) return null;
  const limit =
    config.timeLimitSeconds !== null && config.timeLimitSeconds > 0
      ? Math.min(config.timeLimitSeconds, MAX_MINUTES * 60)
      : null;
  return {
    id: `${now.toString(36)}-${Math.floor(random() * 1e9).toString(36)}`,
    courseSlug: deck.course.slug,
    deckGeneratedAt: deck.generatedAt,
    label: config.label,
    questionIds,
    answers: {},
    flagged: [],
    timeMs: {},
    index: 0,
    startedAt: now,
    deadline: limit === null ? null : now + limit * 1000,
    status: "in-progress",
    submittedAt: null,
  };
}

/** Seconds left, or null for an untimed exam. Never negative. */
export function remainingSeconds(state: Pick<SimulationState, "deadline">, now: number) {
  if (state.deadline === null) return null;
  return Math.max(0, (state.deadline - now) / 1000);
}

export function isExpired(state: Pick<SimulationState, "deadline">, now: number): boolean {
  return state.deadline !== null && now >= state.deadline;
}

function addTime(state: SimulationState, spentMs: number): Record<string, number> {
  const id = state.questionIds[state.index];
  if (!id || !Number.isFinite(spentMs) || spentMs <= 0) return state.timeMs;
  return { ...state.timeMs, [id]: (state.timeMs[id] ?? 0) + Math.round(spentMs) };
}

export function simulationReducer(
  state: SimulationState,
  action: SimulationAction,
): SimulationState {
  if (state.status === "submitted") return state;
  switch (action.type) {
    case "answer": {
      if (!state.questionIds.includes(action.id) || action.optionIndex < 0) return state;
      return { ...state, answers: { ...state.answers, [action.id]: action.optionIndex } };
    }
    case "toggle-flag": {
      if (!state.questionIds.includes(action.id)) return state;
      const flagged = state.flagged.includes(action.id)
        ? state.flagged.filter((id) => id !== action.id)
        : [...state.flagged, action.id];
      return { ...state, flagged };
    }
    case "go": {
      if (action.index < 0 || action.index >= state.questionIds.length) return state;
      if (action.index === state.index) return state;
      return { ...state, timeMs: addTime(state, action.spentMs), index: action.index };
    }
    case "submit":
      return {
        ...state,
        timeMs: addTime(state, action.spentMs),
        status: "submitted",
        submittedAt: state.deadline !== null ? Math.min(action.now, state.deadline) : action.now,
      };
  }
}

export interface DomainScore {
  kind: DomainKind;
  /** The lecture id or the topic. */
  key: string;
  label: string;
  correct: number;
  /** Questions with a stated answer. */
  scored: number;
  total: number;
}

export interface ResultItem {
  id: string;
  selected: number | null;
  /** Null when the source states no answer. */
  correct: boolean | null;
  flagged: boolean;
  timeMs: number;
}

export interface SimulationResult {
  total: number;
  answered: number;
  correct: number;
  scored: number;
  /** 0–100, of scored questions. */
  percent: number;
  elapsedSeconds: number;
  byLecture: DomainScore[];
  byTopic: DomainScore[];
  items: ResultItem[];
  /** Scored and not correct (wrong or unanswered). */
  missed: string[];
  flagged: string[];
}

export const NO_TOPIC = "No topic given";

function tally(
  groups: Map<string, DomainScore>,
  kind: DomainKind,
  key: string,
  label: string,
  item: ResultItem,
) {
  const group = groups.get(key) ?? { kind, key, label, correct: 0, scored: 0, total: 0 };
  group.total += 1;
  if (item.correct !== null) group.scored += 1;
  if (item.correct === true) group.correct += 1;
  groups.set(key, group);
}

export function accuracy(domain: Pick<DomainScore, "correct" | "scored">): number | null {
  return domain.scored > 0 ? domain.correct / domain.scored : null;
}

/** Marks a submitted (or in-progress) exam against the deck's answer key. */
export function scoreSimulation(state: SimulationState, deck: StudyDeck): SimulationResult {
  const byId = new Map(deck.questions.map((entry) => [entry.id, entry]));
  const lectures = new Map(deck.lectures.map((lecture) => [lecture.id, lecture]));
  const byLecture = new Map<string, DomainScore>();
  const byTopic = new Map<string, DomainScore>();
  const flagged = new Set(state.flagged);
  const items: ResultItem[] = [];

  for (const id of state.questionIds) {
    const entry = byId.get(id);
    if (!entry) continue;
    const answer = deck.answers[id]?.correctIndex ?? null;
    const selected = state.answers[id] ?? null;
    const item: ResultItem = {
      id,
      selected,
      correct: answer === null ? null : selected === answer,
      flagged: flagged.has(id),
      timeMs: state.timeMs[id] ?? 0,
    };
    items.push(item);
    const lecture = lectures.get(entry.lectureId);
    tally(byLecture, "lecture", entry.lectureId, lecture?.label ?? "Lecture", item);
    const topic = entry.question.topic ?? NO_TOPIC;
    tally(byTopic, "topic", topic, topic, item);
  }

  const scored = items.filter((item) => item.correct !== null);
  const correct = scored.filter((item) => item.correct === true).length;
  const end = state.submittedAt ?? state.startedAt;
  return {
    total: items.length,
    answered: items.filter((item) => item.selected !== null).length,
    correct,
    scored: scored.length,
    percent: scored.length > 0 ? Math.round((correct / scored.length) * 100) : 0,
    elapsedSeconds: Math.max(0, Math.round((end - state.startedAt) / 1000)),
    byLecture: [...byLecture.values()],
    byTopic: [...byTopic.values()],
    items,
    missed: scored.filter((item) => item.correct !== true).map((item) => item.id),
    flagged: items.filter((item) => item.flagged).map((item) => item.id),
  };
}

/**
 * Domains below the weak threshold, weakest first. Domains with too few
 * scored questions to judge, and the catch-all "no topic" group, are left out.
 */
export function weakDomains(
  domains: readonly DomainScore[],
  { threshold = WEAK_THRESHOLD, minScored = WEAK_MIN_SCORED } = {},
): DomainScore[] {
  return domains
    .filter((domain) => domain.key !== NO_TOPIC && domain.scored >= minScored)
    .filter((domain) => (accuracy(domain) ?? 1) < threshold)
    .sort(
      (x, y) =>
        (accuracy(x) ?? 1) - (accuracy(y) ?? 1) ||
        y.scored - x.scored ||
        x.label.localeCompare(y.label),
    );
}

/**
 * A drill on weak domains: every question of those topics (or lectures, when
 * no topic is weak), the ones missed in this exam first, shuffled, untimed
 * unless a limit is given. Null when there is nothing weak to drill.
 */
export function drillConfig(
  result: SimulationResult,
  { count = 20, timed = false }: { count?: number; timed?: boolean } = {},
): SimulationConfig | null {
  const topics = weakDomains(result.byTopic).map((domain) => domain.key);
  const lectures = topics.length > 0 ? [] : weakDomains(result.byLecture).map((d) => d.key);
  if (topics.length === 0 && lectures.length === 0) return null;
  return {
    count,
    timeLimitSeconds: timed ? defaultTimeLimit(count) : null,
    topics: topics.length > 0 ? topics : null,
    lectureIds: lectures.length > 0 ? lectures : null,
    prioritise: result.missed,
    shuffle: true,
    label: "Weak-topic drill",
  };
}

/** Clock text: "1:05:09", "4:07". */
export function clock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}
