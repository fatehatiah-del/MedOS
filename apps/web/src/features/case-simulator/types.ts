import type { Bilingual } from "../clinical-reasoning/bilingual";

/*
 * A branching clinical case: a directed graph of decision steps that walks
 * from the presenting complaint to management. Each step offers options worth
 * points; a single-choice option may send the case down a different branch
 * (for example a delay that lets the patient deteriorate) before it rejoins
 * the main path.
 */

/** The stages every path through a case visits, in this order. */
export const SIM_STAGES = [
  "presenting",
  "history",
  "examination",
  "investigations",
  "differential",
  "diagnosis",
  "management",
] as const;
export type SimStage = (typeof SIM_STAGES)[number];

export type SimSpecialty =
  | "endocrinology"
  | "infectious-disease"
  | "emergency"
  | "acute-surgery"
  | "haematology"
  | "toxicology";

export interface SimOption {
  id: string;
  text: Bilingual;
  /** Positive for good choices, zero for neutral ones, negative for unhelpful or harmful ones. */
  points: number;
  /** Choices that could hurt the patient are called out in the feedback and the summary. */
  harmful?: boolean;
  feedback: Bilingual;
  /** Single-choice steps only: the step this option leads to instead of the step's default. */
  next?: string;
}

export interface SimStep {
  id: string;
  stage: SimStage;
  /** New information revealed on reaching this step (findings, results, what happened). */
  info?: Bilingual;
  prompt: Bilingual;
  select: "single" | "multiple";
  /** Multiple-choice steps: how many options the student may pick. */
  maxPicks?: number;
  options: readonly SimOption[];
  /** The step that follows, or null when the case ends here. */
  next: string | null;
  /** The teaching point shown with the feedback. */
  teaching: Bilingual;
}

export interface SimCase {
  id: string;
  specialty: SimSpecialty;
  title: Bilingual;
  /** The presenting complaint, shown throughout the case. */
  stem: Bilingual;
  vitals: Bilingual;
  start: string;
  steps: readonly SimStep[];
  finalDiagnosis: Bilingual;
  keyPoints: readonly Bilingual[];
  /**
   * Seed cases are written by Claude and have not been checked against a
   * source or by a clinician; the UI shows a VERIFY warning while this is
   * "unverified". No citation is attached until someone has checked one.
   */
  review: "unverified" | "verified";
}
