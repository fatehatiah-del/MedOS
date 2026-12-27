import type { Bilingual } from "./bilingual";
import type { SourceId } from "./sources";

export type Specialty =
  "cardiology" | "neurology" | "gastroenterology" | "pulmonology" | "nephrology" | "acute-surgery";

export interface Finding {
  id: string;
  text: Bilingual;
  /** A must-not-miss red flag: a finding that points to a dangerous diagnosis or instability. */
  redFlag: boolean;
  /** Why the finding is, or is not, a red flag. */
  why: Bilingual;
}

export interface DiagnosisOption {
  id: string;
  name: Bilingual;
  /** A diagnosis that kills or maims if missed; leaving it out of the top three is called out. */
  mustNotMiss?: boolean;
}

export interface WorkupOption {
  id: string;
  name: Bilingual;
  rationale: Bilingual;
}

export interface Vignette {
  id: string;
  specialty: Specialty;
  title: Bilingual;
  stem: Bilingual;
  vitals: Bilingual;
  findings: readonly Finding[];
  diagnoses: readonly DiagnosisOption[];
  /** The answer key: the three most important differentials, most likely first. */
  topThree: readonly [string, string, string];
  workup: readonly WorkupOption[];
  firstLineWorkupId: string;
  explanation: Bilingual;
  pearls: readonly Bilingual[];
  sourceIds: readonly SourceId[];
}
