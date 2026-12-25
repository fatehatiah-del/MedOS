/*
 * Clinical case and OSCE station files. A case file is written by the user
 * (from a course handout, a tutor's station sheet, their own notes) and
 * imported as JSON. MedOS ships no cases of its own and never writes medical
 * content: every stem, finding, hint and model answer comes from the file,
 * and every case must say where it came from.
 *
 * Validation is hand-written (no zod) because it runs in the browser.
 */

export const CASE_FILE_FORMAT = "medos-clinical-cases";
export const CASE_FILE_VERSION = 1;

/** The stages a case can walk through, in their usual clinical order. */
export const STAGE_KINDS = [
  "history",
  "examination",
  "diagnostics",
  "differential",
  "management",
] as const;
export type StageKind = (typeof STAGE_KINDS)[number];

export const STAGE_LABELS: Record<StageKind, string> = {
  history: "History",
  examination: "Examination",
  diagnostics: "Diagnostics",
  differential: "Differential diagnosis",
  management: "Management",
};

export interface CaseStage {
  kind: StageKind;
  title: string;
  /** What the student is asked to do at this stage. */
  prompt: string;
  /** Information given to the student on entering the stage, if any. */
  information: string | null;
  /** Revealed one at a time, on request. */
  hints: string[];
  /** The points a good answer covers, shown after the student answers. */
  modelAnswer: string[];
}

export interface RubricItem {
  id: string;
  criterion: string;
  points: number;
  /** The stage the item belongs to, if it belongs to one. */
  stage: StageKind | null;
}

export interface OsceStation {
  minutes: number;
  /** Only when the source gives one; MedOS never invents a pass mark. */
  passPercent: number | null;
  rubric: RubricItem[];
}

export interface ClinicalCase {
  id: string;
  title: string;
  /** Course slug, when the file names one. */
  course: string | null;
  /** Where the case came from. Required: imported content keeps its provenance. */
  source: string;
  stem: string;
  stages: CaseStage[];
  osce: OsceStation | null;
}

export type CaseFileResult = { ok: true; cases: ClinicalCase[] } | { ok: false; errors: string[] };

export const LIMITS = {
  cases: 200,
  stages: 12,
  hints: 10,
  points: 30,
  rubric: 60,
  text: 4000,
  short: 200,
  minutes: 120,
  fileBytes: 2_000_000,
} as const;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Collects errors with a path, so the user can find the problem in their file. */
class Reader {
  readonly errors: string[] = [];

  error(path: string, message: string): void {
    if (this.errors.length < 20) this.errors.push(`${path}: ${message}`);
  }

  text(value: unknown, path: string, max: number = LIMITS.text): string {
    if (typeof value !== "string" || value.trim().length === 0) {
      this.error(path, "write some text");
      return "";
    }
    const text = value.replace(/\r\n/g, "\n").trim();
    if (text.length > max) this.error(path, `keep it under ${max} characters`);
    return text;
  }

  optionalText(value: unknown, path: string): string | null {
    if (value === undefined || value === null) return null;
    return this.text(value, path);
  }

  textList(value: unknown, path: string, max: number, required: boolean): string[] {
    if (value === undefined && !required) return [];
    if (!Array.isArray(value) || (required && value.length === 0)) {
      this.error(path, required ? "list at least one point" : "use a list of texts");
      return [];
    }
    if (value.length > max) this.error(path, `use at most ${max} entries`);
    return value.slice(0, max).map((entry, index) => this.text(entry, `${path}[${index}]`));
  }

  number(value: unknown, path: string, min: number, max: number, integer: boolean): number {
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < min ||
      value > max ||
      (integer && !Number.isInteger(value))
    ) {
      this.error(path, `use ${integer ? "a whole number" : "a number"} from ${min} to ${max}`);
      return min;
    }
    return value;
  }
}

function readStage(reader: Reader, value: unknown, path: string): CaseStage {
  if (!isObject(value)) {
    reader.error(path, "describe the stage as an object");
    return {
      kind: "history",
      title: "",
      prompt: "",
      information: null,
      hints: [],
      modelAnswer: [],
    };
  }
  const kind = STAGE_KINDS.includes(value.kind as StageKind) ? (value.kind as StageKind) : null;
  if (!kind) reader.error(`${path}.kind`, `use one of ${STAGE_KINDS.join(", ")}`);
  const stageKind = kind ?? "history";
  return {
    kind: stageKind,
    title:
      value.title === undefined
        ? STAGE_LABELS[stageKind]
        : reader.text(value.title, `${path}.title`, LIMITS.short),
    prompt: reader.text(value.prompt, `${path}.prompt`),
    information: reader.optionalText(value.information, `${path}.information`),
    hints: reader.textList(value.hints, `${path}.hints`, LIMITS.hints, false),
    modelAnswer: reader.textList(value.modelAnswer, `${path}.modelAnswer`, LIMITS.points, true),
  };
}

function readOsce(
  reader: Reader,
  value: unknown,
  path: string,
  stages: readonly CaseStage[],
): OsceStation | null {
  if (value === undefined || value === null) return null;
  if (!isObject(value)) {
    reader.error(path, "describe the station as an object");
    return null;
  }
  const minutes = reader.number(value.minutes, `${path}.minutes`, 1, LIMITS.minutes, false);
  const passPercent =
    value.passPercent === undefined || value.passPercent === null
      ? null
      : reader.number(value.passPercent, `${path}.passPercent`, 0, 100, false);
  const rubricValue = value.rubric;
  if (!Array.isArray(rubricValue) || rubricValue.length === 0) {
    reader.error(`${path}.rubric`, "list at least one marking criterion");
    return { minutes, passPercent, rubric: [] };
  }
  if (rubricValue.length > LIMITS.rubric) {
    reader.error(`${path}.rubric`, `use at most ${LIMITS.rubric} criteria`);
  }
  const kinds = new Set(stages.map((stage) => stage.kind));
  const ids = new Set<string>();
  const rubric = rubricValue.slice(0, LIMITS.rubric).map((entry, index): RubricItem => {
    const itemPath = `${path}.rubric[${index}]`;
    if (!isObject(entry)) {
      reader.error(itemPath, "describe the criterion as an object");
      return { id: `item-${index + 1}`, criterion: "", points: 1, stage: null };
    }
    let id = `item-${index + 1}`;
    if (entry.id !== undefined) {
      if (typeof entry.id === "string" && SLUG.test(entry.id)) id = entry.id;
      else reader.error(`${itemPath}.id`, "use lowercase letters, digits and hyphens");
    }
    if (ids.has(id)) reader.error(`${itemPath}.id`, `"${id}" is used twice`);
    ids.add(id);
    let stage: StageKind | null = null;
    if (entry.stage !== undefined && entry.stage !== null) {
      if (kinds.has(entry.stage as StageKind)) stage = entry.stage as StageKind;
      else reader.error(`${itemPath}.stage`, "name a stage this case has");
    }
    return {
      id,
      criterion: reader.text(entry.criterion, `${itemPath}.criterion`, LIMITS.short * 2),
      points:
        entry.points === undefined
          ? 1
          : reader.number(entry.points, `${itemPath}.points`, 1, 20, true),
      stage,
    };
  });
  return { minutes, passPercent, rubric };
}

function readCase(reader: Reader, value: unknown, path: string): ClinicalCase | null {
  if (!isObject(value)) {
    reader.error(path, "describe the case as an object");
    return null;
  }
  const before = reader.errors.length;
  let id = "";
  if (typeof value.id === "string" && SLUG.test(value.id) && value.id.length <= 80) id = value.id;
  else reader.error(`${path}.id`, "use lowercase letters, digits and hyphens (up to 80)");
  let course: string | null = null;
  if (value.course !== undefined && value.course !== null) {
    if (typeof value.course === "string" && SLUG.test(value.course)) course = value.course;
    else reader.error(`${path}.course`, "use the course's slug, such as pharmacology");
  }
  const stagesValue = value.stages;
  let stages: CaseStage[] = [];
  if (!Array.isArray(stagesValue) || stagesValue.length === 0) {
    reader.error(`${path}.stages`, "list at least one stage");
  } else {
    if (stagesValue.length > LIMITS.stages)
      reader.error(`${path}.stages`, `use at most ${LIMITS.stages} stages`);
    stages = stagesValue
      .slice(0, LIMITS.stages)
      .map((stage, index) => readStage(reader, stage, `${path}.stages[${index}]`));
  }
  const parsed: ClinicalCase = {
    id,
    title: reader.text(value.title, `${path}.title`, LIMITS.short),
    course,
    source: reader.text(value.source, `${path}.source`, LIMITS.short * 2),
    stem: reader.text(value.stem, `${path}.stem`),
    stages,
    osce: readOsce(reader, value.osce, `${path}.osce`, stages),
  };
  return reader.errors.length === before ? parsed : null;
}

/** Validates a parsed case file. Nothing is accepted unless the whole file is valid. */
export function parseCaseFile(value: unknown): CaseFileResult {
  const reader = new Reader();
  if (!isObject(value)) return { ok: false, errors: ["The file is not a MedOS case file."] };
  if (value.format !== CASE_FILE_FORMAT) {
    return { ok: false, errors: [`Set "format" to "${CASE_FILE_FORMAT}".`] };
  }
  if (value.version !== CASE_FILE_VERSION) {
    return { ok: false, errors: [`This MedOS reads case files of version ${CASE_FILE_VERSION}.`] };
  }
  if (!Array.isArray(value.cases) || value.cases.length === 0) {
    return { ok: false, errors: ['List at least one case under "cases".'] };
  }
  if (value.cases.length > LIMITS.cases) {
    return { ok: false, errors: [`A file holds at most ${LIMITS.cases} cases.`] };
  }
  const cases: ClinicalCase[] = [];
  const ids = new Set<string>();
  value.cases.forEach((entry, index) => {
    const parsed = readCase(reader, entry, `cases[${index}]`);
    if (!parsed) return;
    if (ids.has(parsed.id)) reader.error(`cases[${index}].id`, `"${parsed.id}" is used twice`);
    ids.add(parsed.id);
    cases.push(parsed);
  });
  return reader.errors.length > 0 ? { ok: false, errors: reader.errors } : { ok: true, cases };
}

/** Reads the text of an uploaded file as a case file. */
export function parseCaseFileText(text: string): CaseFileResult {
  if (text.length > LIMITS.fileBytes) {
    return { ok: false, errors: ["The file is too large (over 2 MB)."] };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["The file is not valid JSON."] };
  }
  return parseCaseFile(json);
}

/** Total rubric points of a station. */
export function rubricTotal(station: OsceStation): number {
  return station.rubric.reduce((sum, item) => sum + item.points, 0);
}
