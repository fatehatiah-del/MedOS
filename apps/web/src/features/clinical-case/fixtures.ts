import { CASE_FILE_FORMAT, CASE_FILE_VERSION } from "./case-file";

/*
 * Test fixtures. The text is deliberately placeholder wording, not medical
 * content: MedOS never ships cases of its own.
 */

export function caseFileJson(overrides: Record<string, unknown> = {}) {
  return {
    format: CASE_FILE_FORMAT,
    version: CASE_FILE_VERSION,
    cases: [
      {
        id: "synthetic-station",
        title: "Synthetic station",
        course: "communication-skills",
        source: "Test fixture, not a real case",
        stem: "Stem text for the synthetic station.",
        stages: [
          {
            kind: "history",
            prompt: "History prompt.",
            information: "History information.",
            hints: ["History hint one.", "History hint two."],
            modelAnswer: ["History point A.", "History point B."],
          },
          {
            kind: "examination",
            title: "Focused examination",
            prompt: "Examination prompt.",
            hints: ["Examination hint."],
            modelAnswer: ["Examination point."],
          },
          {
            kind: "management",
            prompt: "Management prompt.",
            modelAnswer: ["Management point."],
          },
        ],
        osce: {
          minutes: 8,
          passPercent: 60,
          rubric: [
            { id: "introduces", criterion: "Criterion one", points: 2, stage: "history" },
            { id: "examines", criterion: "Criterion two", points: 1, stage: "examination" },
            { criterion: "Criterion three", points: 2 },
          ],
        },
        ...overrides,
      },
      {
        id: "practice-only",
        title: "Practice only",
        source: "Test fixture, not a real case",
        stem: "Second stem.",
        stages: [{ kind: "differential", prompt: "Differential prompt.", modelAnswer: ["Point."] }],
      },
    ],
  };
}
