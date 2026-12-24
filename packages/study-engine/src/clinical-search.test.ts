import { describe, expect, it } from "vitest";

import {
  CLINICAL_SYSTEMS,
  type StudyItem,
  buildStudyIndex,
  classifyOrganSystems,
  detectLanguages,
  difficultyOfAnswers,
  difficultyOfCard,
  difficultyOfRecall,
  foldText,
  masteryOfAnswers,
  masteryOfCard,
  masteryOfRecall,
  searchStudyItems,
  searchTerms,
} from "./clinical-search";

describe("organ systems", () => {
  it("places items by word beginnings in English and German", () => {
    expect(classifyOrganSystems("Beta blockers in heart failure")).toEqual(["cardiovascular"]);
    expect(classifyOrganSystems("Therapie der Herzinsuffizienz")).toEqual(["cardiovascular"]);
    expect(classifyOrganSystems("Schilddrüse: Hyperthyreose")).toEqual(["endocrine"]);
    expect(classifyOrganSystems("Community-acquired pneumonia: empirical antibiotics")).toEqual([
      "respiratory",
      "infectious",
    ]);
  });

  it("matches only at the start of a word", () => {
    expect(classifyOrganSystems("adrenal crisis")).toEqual(["endocrine"]); // not renal
    expect(classifyOrganSystems("Prüfungsvorbereitung")).toEqual([]); // not "fung"
  });

  it("returns no system for general text, and every system has a label and keywords", () => {
    expect(classifyOrganSystems("Pharmacokinetics: half-life and clearance")).toEqual([]);
    for (const system of CLINICAL_SYSTEMS) {
      expect(system.label.length).toBeGreaterThan(0);
      expect(system.keywords.length).toBeGreaterThan(3);
      for (const keyword of system.keywords) expect(foldText(keyword)).toBe(keyword);
    }
  });
});

describe("languages", () => {
  it("recognises English, German and mixed text", () => {
    expect(detectLanguages("Which of the following is the drug of choice?")).toEqual(["en"]);
    expect(detectLanguages("Welche Aussage über die Behandlung ist richtig?")).toEqual(["de"]);
    expect(detectLanguages("The Herzinsuffizienz (heart failure) und its Behandlung")).toEqual([
      "en",
      "de",
    ]);
  });

  it("gives no language for text without clues", () => {
    expect(detectLanguages("ACE inhibitors")).toEqual([]);
    expect(detectLanguages("")).toEqual([]);
  });

  it("counts umlauts and German endings for short German text", () => {
    expect(detectLanguages("Nebenwirkungen Übelkeit")).toEqual(["de"]);
  });
});

describe("difficulty and mastery", () => {
  it("bands FSRS difficulty and leaves new cards unrated", () => {
    expect(difficultyOfCard({ state: "new", difficulty: 0 })).toBeNull();
    expect(difficultyOfCard({ state: "review", difficulty: 2.5 })).toBe("easy");
    expect(difficultyOfCard({ state: "review", difficulty: 5 })).toBe("medium");
    expect(difficultyOfCard({ state: "relearning", difficulty: 8.1 })).toBe("hard");
  });

  it("rates questions by the user's own answers and ratings", () => {
    expect(difficultyOfAnswers({ answered: 0, correct: 0 })).toBeNull();
    expect(difficultyOfAnswers({ answered: 5, correct: 4 })).toBe("easy");
    expect(difficultyOfAnswers({ answered: 4, correct: 2 })).toBe("medium");
    expect(difficultyOfAnswers({ answered: 3, correct: 1 })).toBe("hard");
    expect(difficultyOfRecall(null)).toBeNull();
    expect(difficultyOfRecall("easy")).toBe("easy");
    expect(difficultyOfRecall("good")).toBe("medium");
    expect(difficultyOfRecall("again")).toBe("hard");
  });

  it("derives mastery by the stated rules", () => {
    expect(masteryOfCard({ state: "new", stability: 0, retrievability: null })).toBe("new");
    expect(masteryOfCard({ state: "learning", stability: 1, retrievability: 0.99 })).toBe(
      "learning",
    );
    expect(masteryOfCard({ state: "review", stability: 30, retrievability: 0.7 })).toBe("shaky");
    expect(masteryOfCard({ state: "review", stability: 30, retrievability: 0.92 })).toBe(
      "mastered",
    );
    expect(masteryOfCard({ state: "review", stability: 8, retrievability: 0.92 })).toBe("learning");
    expect(masteryOfAnswers({ answered: 0, correct: 0, lastCorrect: null })).toBe("new");
    expect(masteryOfAnswers({ answered: 5, correct: 4, lastCorrect: false })).toBe("shaky");
    expect(masteryOfAnswers({ answered: 3, correct: 3, lastCorrect: true })).toBe("mastered");
    expect(masteryOfAnswers({ answered: 3, correct: 1, lastCorrect: true })).toBe("learning");
    expect(masteryOfRecall(null)).toBe("new");
    expect(masteryOfRecall("hard")).toBe("shaky");
    expect(masteryOfRecall("good")).toBe("learning");
    expect(masteryOfRecall("easy")).toBe("mastered");
  });
});

function item(overrides: Partial<StudyItem> & Pick<StudyItem, "id" | "title">): StudyItem {
  return {
    kind: "mcq",
    text: "",
    courseId: "pharma",
    lectureId: "l1",
    href: `/x/${overrides.id}`,
    organSystems: classifyOrganSystems(`${overrides.title} ${overrides.text ?? ""}`),
    languages: detectLanguages(`${overrides.title} ${overrides.text ?? ""}`),
    difficulty: null,
    mastery: null,
    bookmarked: false,
    ...overrides,
  };
}

const items: StudyItem[] = [
  item({
    id: "sg1",
    kind: "study-guide",
    title: "Heart failure",
    text: "Beta blockers reduce mortality in heart failure with reduced ejection fraction.",
    bookmarked: true,
  }),
  item({
    id: "q1",
    title: "Which drug is first line in hypertension?",
    text: "A. Thiazide B. Beta blocker",
    difficulty: "hard",
    mastery: "shaky",
  }),
  item({
    id: "c1",
    kind: "flashcard",
    title: "Herzinsuffizienz: Therapie",
    text: "ACE-Hemmer, Betablocker und Diuretika für die Behandlung",
    difficulty: "easy",
    mastery: "mastered",
  }),
  item({
    id: "q2",
    kind: "question-bank",
    title: "Empirical treatment of pneumonia",
    text: "Amoxicillin for the community-acquired infection",
    courseId: "micro",
    difficulty: "medium",
    mastery: "learning",
  }),
  item({ id: "k1", kind: "study-guide", title: "Clearance", text: "Half-life and volume." }),
];
const index = buildStudyIndex(items);
const ids = (outcome: ReturnType<typeof searchStudyItems>) =>
  outcome.results.map((result) => result.item.id);

describe("clinical search", () => {
  it("folds queries the way it folds text", () => {
    expect(searchTerms("  Schilddrüse  STRASSE ß ")).toEqual(["schilddruse", "strasse", "ss"]);
    expect(searchTerms("a b c d e f g h i j")).toHaveLength(8);
  });

  it("returns everything in catalogue order without a query or facets", () => {
    const outcome = searchStudyItems(index, "");
    expect(ids(outcome)).toEqual(["sg1", "q1", "c1", "q2", "k1"]);
    expect(outcome.total).toBe(5);
  });

  it("needs every word, finds German compound parts, and ranks titles first", () => {
    // "Betablocker" holds both words, so the German card matches too, after the phrase matches.
    expect(ids(searchStudyItems(index, "beta blocker"))).toEqual(["sg1", "q1", "c1"]);
    expect(ids(searchStudyItems(index, "insuffizienz"))).toEqual(["c1"]);
    expect(ids(searchStudyItems(index, "heart failure"))[0]).toBe("sg1");
    expect(ids(searchStudyItems(index, "für"))).toEqual(["c1"]); // ü folded on both sides
    expect(searchStudyItems(index, "nephron").total).toBe(0);
  });

  it("filters by organ system, kind, course, difficulty, mastery, language and bookmarks", () => {
    expect(ids(searchStudyItems(index, "", { organSystems: ["cardiovascular"] }))).toEqual([
      "sg1",
      "q1",
      "c1",
    ]);
    expect(ids(searchStudyItems(index, "", { organSystems: ["unclassified"] }))).toEqual(["k1"]);
    expect(ids(searchStudyItems(index, "", { kinds: ["flashcard", "question-bank"] }))).toEqual([
      "c1",
      "q2",
    ]);
    expect(ids(searchStudyItems(index, "", { courseIds: ["micro"] }))).toEqual(["q2"]);
    expect(ids(searchStudyItems(index, "", { difficulties: ["hard", "medium"] }))).toEqual([
      "q1",
      "q2",
    ]);
    expect(ids(searchStudyItems(index, "", { mastery: ["shaky"] }))).toEqual(["q1"]);
    expect(ids(searchStudyItems(index, "", { languages: ["de"] }))).toEqual(["c1"]);
    expect(ids(searchStudyItems(index, "", { bookmarked: true }))).toEqual(["sg1"]);
  });

  it("combines facets with AND across and OR within", () => {
    expect(
      ids(
        searchStudyItems(index, "", {
          organSystems: ["cardiovascular", "infectious"],
          kinds: ["mcq", "question-bank"],
        }),
      ),
    ).toEqual(["q1", "q2"]);
    expect(ids(searchStudyItems(index, "beta", { mastery: ["mastered"] }))).toEqual(["c1"]);
    expect(ids(searchStudyItems(index, "beta", { mastery: ["new"] }))).toEqual([]);
  });

  it("counts each facet value as if it were added, ignoring its own facet", () => {
    const { counts } = searchStudyItems(index, "", { kinds: ["mcq"] });
    // Kinds ignore the kind facet itself...
    expect(counts.kinds).toEqual({ "study-guide": 2, mcq: 1, flashcard: 1, "question-bank": 1 });
    // ...other facets apply it.
    expect(counts.organSystems).toEqual({ cardiovascular: 1 });
    expect(counts.mastery).toEqual({ shaky: 1 });
    expect(counts.bookmarked).toBe(0);
    expect(searchStudyItems(index, "heart").counts.bookmarked).toBe(1);
  });

  it("limits results but reports the full total", () => {
    const outcome = searchStudyItems(index, "", {}, { limit: 2 });
    expect(outcome.results).toHaveLength(2);
    expect(outcome.total).toBe(5);
  });

  it("stays fast on a semester-sized catalogue", () => {
    const many = Array.from({ length: 5000 }, (_, i) =>
      item({ id: `m${i}`, title: `Question ${i} on renal clearance`, text: "x ".repeat(400) }),
    );
    const big = buildStudyIndex(many);
    const started = Date.now();
    for (let i = 0; i < 10; i++) searchStudyItems(big, "renal clear", { mastery: ["new"] });
    expect((Date.now() - started) / 10).toBeLessThan(100);
  });
});
