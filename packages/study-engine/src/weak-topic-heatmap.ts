import {
  MASTERY_RULES,
  ORGAN_SYSTEMS,
  type SystemLabel,
  UNCLASSIFIED,
  organSystemOf,
  percentOf,
} from "./analytics";
import { QUEUE_RULES, type QueueItemInput } from "./smart-queue";

/*
 * The weak-topic heatmap: one row per course, one column per organ system,
 * each cell a band from the user's own evidence in that course and system.
 *
 * Evidence (the smart queue's own inputs, so the heatmap and Smart Study
 * agree):
 * - MCQ answers by topic. A topic is placed by its name with the shared
 *   organ-system keyword rules (organSystemOf). Answers without a topic are
 *   left out, as in the mastery view, so nothing is counted twice.
 * - Flashcards by lecture: learnt cards whose recall now is below the target
 *   (FSRS), lapses and overdue cards. A lecture is placed by its title.
 *
 * Bands follow stated thresholds (HEATMAP_RULES); a cell is never a score.
 * A cell is weak when either kind of evidence is weak; secure only when every
 * kind with enough data is secure.
 */

export const HEATMAP_SYSTEMS: readonly SystemLabel[] = [...ORGAN_SYSTEMS, UNCLASSIFIED];

export const HEATMAP_RULES = {
  /** MCQ: as the mastery bands. */
  minAnswers: MASTERY_RULES.minAnswers,
  weakBelow: MASTERY_RULES.weakBelow,
  secureFrom: MASTERY_RULES.secureFrom,
  secureAnswers: MASTERY_RULES.secureAnswers,
  /** Flashcards: at least this many learnt cards to say anything. */
  minCards: 5,
  /** Weak when at least this share (%) of learnt cards is below target recall: the queue's "fading" rule. */
  fadingWeakFrom: Math.round(QUEUE_RULES.fadingShare * 100),
  /** Secure when under this share (%) is below target. */
  fadingSecureBelow: 10,
} as const;

export type HeatBand = "none" | "too-few" | "weak" | "developing" | "secure";

export interface HeatCell {
  courseId: string;
  system: SystemLabel;
  band: HeatBand;
  mcq: {
    answered: number;
    correct: number;
    /** Wrong answers. */
    misses: number;
    /** Whole percent correct; null without answers. */
    accuracy: number | null;
    band: HeatBand;
  };
  cards: {
    learnt: number;
    /** Learnt cards whose recall now is below the target. */
    belowTarget: number;
    overdue: number;
    lapses: number;
    /** Whole percent of learnt cards below target; null without learnt cards. */
    fadingShare: number | null;
    band: HeatBand;
  };
  /** MCQ topics in the cell, most misses first. */
  topics: string[];
}

export interface HeatRow {
  courseId: string;
  /** One per entry of `systems`, in the same order. */
  cells: HeatCell[];
}

export interface WeakTopicHeatmap {
  /** The columns: organ systems with evidence in any course, in taxonomy order. */
  systems: SystemLabel[];
  /** Courses with any evidence, in the order given. */
  rows: HeatRow[];
  /** Cells in the weak band. */
  weakCells: number;
}

/** The organ system of a smart-queue item: a topic by its name, a lecture by its title. */
export function systemOfQueueItem(item: { label: string }): SystemLabel {
  return organSystemOf(item.label);
}

export function mcqBand(answered: number, correct: number): HeatBand {
  if (answered <= 0) return "none";
  if (answered < HEATMAP_RULES.minAnswers) return "too-few";
  const accuracy = (correct / answered) * 100;
  if (accuracy < HEATMAP_RULES.weakBelow) return "weak";
  if (accuracy >= HEATMAP_RULES.secureFrom && answered >= HEATMAP_RULES.secureAnswers) {
    return "secure";
  }
  return "developing";
}

export function cardBand(learnt: number, belowTarget: number): HeatBand {
  if (learnt <= 0) return "none";
  if (learnt < HEATMAP_RULES.minCards) return "too-few";
  const share = (belowTarget / learnt) * 100;
  if (share >= HEATMAP_RULES.fadingWeakFrom) return "weak";
  if (share < HEATMAP_RULES.fadingSecureBelow) return "secure";
  return "developing";
}

/** The cell's band from its two kinds of evidence. */
export function combineBands(a: HeatBand, b: HeatBand): HeatBand {
  const bands = [a, b];
  if (bands.includes("weak")) return "weak";
  const measured = bands.filter((band) => band === "developing" || band === "secure");
  if (measured.includes("developing")) return "developing";
  if (measured.length > 0) return "secure";
  return bands.includes("too-few") ? "too-few" : "none";
}

interface Tally {
  answered: number;
  correct: number;
  learnt: number;
  belowTarget: number;
  overdue: number;
  lapses: number;
  topics: Map<string, number>;
}

const emptyTally = (): Tally => ({
  answered: 0,
  correct: 0,
  learnt: 0,
  belowTarget: 0,
  overdue: 0,
  lapses: 0,
  topics: new Map(),
});

/** The heatmap for the given courses (in display order) from the smart queue's inputs. */
export function weakTopicHeatmap(
  items: readonly QueueItemInput[],
  courseIds: readonly string[],
): WeakTopicHeatmap {
  const wanted = new Set(courseIds);
  const tallies = new Map<string, Map<SystemLabel, Tally>>();
  for (const item of items) {
    if (!wanted.has(item.courseId)) continue;
    const useMcq = item.kind === "topic" && item.mcq !== null && item.mcq.answered > 0;
    const useCards = item.kind === "lecture" && item.cards !== null;
    if (!useMcq && !useCards) continue;
    const system = systemOfQueueItem(item);
    const bySystem = tallies.get(item.courseId) ?? new Map<SystemLabel, Tally>();
    const tally = bySystem.get(system) ?? emptyTally();
    if (useMcq) {
      const answered = item.mcq!.answered;
      const correct = Math.min(item.mcq!.correct, answered);
      tally.answered += answered;
      tally.correct += correct;
      tally.topics.set(item.label, (tally.topics.get(item.label) ?? 0) + answered - correct);
    }
    if (useCards) {
      tally.learnt += item.cards!.learnt;
      tally.belowTarget += Math.min(item.cards!.belowTarget, item.cards!.learnt);
      tally.overdue += item.cards!.overdue;
      tally.lapses += item.cards!.lapses;
    }
    bySystem.set(system, tally);
    tallies.set(item.courseId, bySystem);
  }

  const hasEvidence = (tally: Tally | undefined) =>
    tally !== undefined && (tally.answered > 0 || tally.learnt > 0 || tally.lapses > 0);
  const systems = HEATMAP_SYSTEMS.filter((system) =>
    [...tallies.values()].some((bySystem) => hasEvidence(bySystem.get(system))),
  );

  let weakCells = 0;
  const rows: HeatRow[] = [];
  for (const courseId of courseIds) {
    const bySystem = tallies.get(courseId);
    if (!bySystem || ![...bySystem.values()].some(hasEvidence)) continue;
    const cells = systems.map((system): HeatCell => {
      const tally = bySystem.get(system) ?? emptyTally();
      const mcq = mcqBand(tally.answered, tally.correct);
      const cards = cardBand(tally.learnt, tally.belowTarget);
      const band = combineBands(mcq, cards);
      if (band === "weak") weakCells += 1;
      return {
        courseId,
        system,
        band,
        mcq: {
          answered: tally.answered,
          correct: tally.correct,
          misses: tally.answered - tally.correct,
          accuracy: percentOf(tally.correct, tally.answered),
          band: mcq,
        },
        cards: {
          learnt: tally.learnt,
          belowTarget: tally.belowTarget,
          overdue: tally.overdue,
          lapses: tally.lapses,
          fadingShare: percentOf(tally.belowTarget, tally.learnt),
          band: cards,
        },
        topics: [...tally.topics]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([topic]) => topic),
      };
    });
    rows.push({ courseId, cells });
  }
  return { systems, rows, weakCells };
}
