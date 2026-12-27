import type { Vignette } from "./ddx-types";

/*
 * Marking for one vignette. Three parts, weighted as in an exam viva:
 * red flags 35 %, ranked differentials 40 %, first-line workup 25 %.
 */

export const DDX_WEIGHTS = { redFlags: 0.35, differentials: 0.4, workup: 0.25 } as const;

/** Points for a pick in the same position as the key, and for a pick elsewhere in the key. */
export const RANK_POINTS = { exact: 2, inKey: 1 } as const;

export interface DdxAnswer {
  redFlagIds: readonly string[];
  /** Up to three diagnosis ids, most likely first; empty strings are unfilled slots. */
  ranked: readonly string[];
  workupId: string | null;
}

export interface RedFlagResult {
  hits: string[];
  missed: string[];
  falseAlarms: string[];
  /** (hits − false alarms) / red flags, never below 0. */
  score: number;
}

export interface RankedPick {
  diagnosisId: string;
  position: number;
  verdict: "exact" | "in-key" | "not-in-key";
  points: number;
}

export interface DifferentialResult {
  picks: RankedPick[];
  points: number;
  maxPoints: number;
  score: number;
  /** Must-not-miss diagnoses from the key that the student left out. */
  missedMustNotMiss: string[];
}

export interface WorkupResult {
  chosenId: string | null;
  correctId: string;
  correct: boolean;
  score: number;
}

export interface DdxResult {
  redFlags: RedFlagResult;
  differentials: DifferentialResult;
  workup: WorkupResult;
  /** Weighted overall, 0–100, rounded to a whole percent. */
  percent: number;
}

export class DdxAnswerError extends Error {}

function unique(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

export function gradeRedFlags(vignette: Vignette, selectedIds: readonly string[]): RedFlagResult {
  const known = new Set(vignette.findings.map((finding) => finding.id));
  const selected = unique(selectedIds);
  for (const id of selected) {
    if (!known.has(id)) throw new DdxAnswerError(`Unknown finding "${id}" for ${vignette.id}.`);
  }
  const flags = vignette.findings.filter((finding) => finding.redFlag).map((finding) => finding.id);
  const hits = flags.filter((id) => selected.includes(id));
  const missed = flags.filter((id) => !selected.includes(id));
  const falseAlarms = selected.filter((id) => !flags.includes(id));
  const score =
    flags.length === 0 ? 1 : Math.max(0, (hits.length - falseAlarms.length) / flags.length);
  return { hits, missed, falseAlarms, score };
}

export function gradeDifferentials(
  vignette: Vignette,
  ranked: readonly string[],
): DifferentialResult {
  const known = new Set(vignette.diagnoses.map((diagnosis) => diagnosis.id));
  const filled = ranked.slice(0, 3).filter((id) => id !== "");
  if (new Set(filled).size !== filled.length) {
    throw new DdxAnswerError("Each differential can be ranked only once.");
  }
  const picks: RankedPick[] = [];
  ranked.slice(0, 3).forEach((diagnosisId, position) => {
    if (diagnosisId === "") return;
    if (!known.has(diagnosisId)) {
      throw new DdxAnswerError(`Unknown diagnosis "${diagnosisId}" for ${vignette.id}.`);
    }
    const keyPosition = vignette.topThree.indexOf(diagnosisId);
    const verdict = keyPosition === position ? "exact" : keyPosition >= 0 ? "in-key" : "not-in-key";
    const points =
      verdict === "exact" ? RANK_POINTS.exact : verdict === "in-key" ? RANK_POINTS.inKey : 0;
    picks.push({ diagnosisId, position, verdict, points });
  });
  const points = picks.reduce((sum, pick) => sum + pick.points, 0);
  const maxPoints = RANK_POINTS.exact * 3;
  const mustNotMiss = new Set(
    vignette.diagnoses
      .filter((diagnosis) => diagnosis.mustNotMiss)
      .map((diagnosis) => diagnosis.id),
  );
  const missedMustNotMiss = vignette.topThree.filter(
    (id) => mustNotMiss.has(id) && !filled.includes(id),
  );
  return { picks, points, maxPoints, score: points / maxPoints, missedMustNotMiss };
}

export function gradeWorkup(vignette: Vignette, workupId: string | null): WorkupResult {
  if (workupId !== null && !vignette.workup.some((option) => option.id === workupId)) {
    throw new DdxAnswerError(`Unknown workup "${workupId}" for ${vignette.id}.`);
  }
  const correct = workupId === vignette.firstLineWorkupId;
  return {
    chosenId: workupId,
    correctId: vignette.firstLineWorkupId,
    correct,
    score: correct ? 1 : 0,
  };
}

export function gradeVignette(vignette: Vignette, answer: DdxAnswer): DdxResult {
  const redFlags = gradeRedFlags(vignette, answer.redFlagIds);
  const differentials = gradeDifferentials(vignette, answer.ranked);
  const workup = gradeWorkup(vignette, answer.workupId);
  const weighted =
    redFlags.score * DDX_WEIGHTS.redFlags +
    differentials.score * DDX_WEIGHTS.differentials +
    workup.score * DDX_WEIGHTS.workup;
  return { redFlags, differentials, workup, percent: Math.round(weighted * 100) };
}

/** An answer can be marked once three differentials are ranked and a workup is chosen. */
export function isAnswerComplete(answer: DdxAnswer): boolean {
  const filled = answer.ranked.slice(0, 3).filter((id) => id !== "");
  return filled.length === 3 && new Set(filled).size === 3 && answer.workupId !== null;
}
