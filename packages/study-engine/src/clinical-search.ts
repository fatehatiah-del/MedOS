/*
 * Clinical search over study items: instant full-text matching with facets
 * (course, kind, organ system, difficulty, mastery, bookmarked, language).
 * Pure and synchronous, so the browser can run it on every keystroke over a
 * catalogue loaded once.
 *
 * Organ system and language are derived from the item's own text with the
 * keyword lists and rules below. They are search aids, transparent and
 * repeatable, not a clinical classification, and they never change the
 * imported material. Difficulty and mastery come from the user's own
 * activity, by the rules in `difficultyOf*` and `masteryOf*`.
 */

export const STUDY_ITEM_KINDS = ["study-guide", "mcq", "question-bank", "flashcard"] as const;
export type StudyItemKind = (typeof STUDY_ITEM_KINDS)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const MASTERY_STATES = ["new", "learning", "shaky", "mastered"] as const;
export type Mastery = (typeof MASTERY_STATES)[number];

export const ITEM_LANGUAGES = ["en", "de"] as const;
export type ItemLanguage = (typeof ITEM_LANGUAGES)[number];

/**
 * Organ systems with the word beginnings that place an item in them, English
 * and German, written without diacritics (text is folded the same way before
 * matching). A keyword matches at the start of a word, so "renal" does not
 * match "adrenal". An item may be in several systems, or in none.
 */
export const CLINICAL_SYSTEMS = [
  {
    id: "cardiovascular",
    label: "Cardiovascular",
    keywords: [
      "cardi",
      "heart",
      "coronar",
      "myocard",
      "arrhythm",
      "atrial fib",
      "hypertens",
      "angina",
      "aort",
      "arteri",
      "vascul",
      "endocard",
      "pericard",
      "herz",
      "kardi",
      "koronar",
      "blutdruck",
      "vorhof",
    ],
  },
  {
    id: "respiratory",
    label: "Respiratory",
    keywords: [
      "pulmon",
      "lung",
      "bronch",
      "pneum",
      "asthma",
      "copd",
      "respirat",
      "alveol",
      "pleur",
      "trache",
      "atemweg",
      "atmung",
    ],
  },
  {
    id: "gastrointestinal",
    label: "Gastrointestinal & liver",
    keywords: [
      "gastr",
      "intestin",
      "bowel",
      "colon",
      "colitis",
      "hepat",
      "liver",
      "biliar",
      "pancrea",
      "esophag",
      "oesophag",
      "crohn",
      "cirrho",
      "duoden",
      "diarrh",
      "jaundice",
      "magen",
      "darm",
      "leber",
      "galle",
      "ikterus",
      "speiserohr",
    ],
  },
  {
    id: "renal",
    label: "Renal & urinary",
    keywords: [
      "renal",
      "kidney",
      "nephr",
      "glomerul",
      "urin",
      "bladder",
      "ureth",
      "diuret",
      "niere",
      "harn",
    ],
  },
  {
    id: "nervous",
    label: "Nervous system",
    keywords: [
      "neur",
      "brain",
      "cerebr",
      "epilep",
      "seizure",
      "stroke",
      "mening",
      "spinal",
      "parkinson",
      "alzheimer",
      "dement",
      "migrain",
      "gehirn",
      "nerv",
      "schlaganfall",
      "krampfanfall",
    ],
  },
  {
    id: "psychiatric",
    label: "Psychiatric",
    keywords: [
      "psych",
      "depress",
      "antidepress",
      "anxiety",
      "anxiolyt",
      "schizo",
      "bipolar",
      "antipsychot",
      "angststor",
    ],
  },
  {
    id: "endocrine",
    label: "Endocrine & metabolic",
    keywords: [
      "endocrin",
      "diabet",
      "insulin",
      "thyro",
      "adrenal",
      "cortisol",
      "pituitar",
      "hormon",
      "glucocortic",
      "schilddrus",
      "nebenniere",
      "stoffwechsel",
    ],
  },
  {
    id: "reproductive",
    label: "Reproductive",
    keywords: [
      "pregnan",
      "uter",
      "ovar",
      "testic",
      "prostat",
      "menstru",
      "contracep",
      "obstetr",
      "gyn",
      "schwanger",
      "estrogen",
      "oestrogen",
      "androgen",
    ],
  },
  {
    id: "musculoskeletal",
    label: "Musculoskeletal",
    keywords: [
      "muscul",
      "bone",
      "skelet",
      "arthrit",
      "osteo",
      "joint",
      "tendon",
      "fractur",
      "gout",
      "rheumat",
      "knochen",
      "gelenk",
      "muskel",
    ],
  },
  {
    id: "hematologic",
    label: "Blood & clotting",
    keywords: [
      "anemi",
      "anaemi",
      "hemat",
      "haemat",
      "blood",
      "leukem",
      "leukaem",
      "lymphom",
      "platelet",
      "coagul",
      "thromb",
      "anticoag",
      "erythro",
      "hemoglob",
      "haemoglob",
      "sickle",
      "blut",
      "gerinn",
      "anami",
    ],
  },
  {
    id: "immune",
    label: "Immune & inflammation",
    keywords: [
      "immun",
      "autoimmun",
      "allerg",
      "antibod",
      "hypersensitiv",
      "inflamm",
      "lymphocyt",
      "cytokin",
      "entzund",
      "antikorper",
    ],
  },
  {
    id: "infectious",
    label: "Infection",
    keywords: [
      "infect",
      "bacteri",
      "virus",
      "viral",
      "antivir",
      "fung",
      "antifung",
      "parasit",
      "antibiot",
      "antimicrob",
      "sepsis",
      "septic",
      "tubercul",
      "hiv",
      "malaria",
      "staphylo",
      "streptoc",
      "infekt",
      "erreger",
      "bakteri",
    ],
  },
  {
    id: "dermatologic",
    label: "Skin",
    keywords: ["skin", "derma", "rash", "psoria", "eczema", "melanom", "cutane", "haut"],
  },
] as const satisfies readonly { id: string; label: string; keywords: readonly string[] }[];

export type ClinicalSystem = (typeof CLINICAL_SYSTEMS)[number]["id"];

/** Lower case, accents removed, ß as ss: "Schilddrüse" and "schilddruse" match. */
export function foldText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .toLowerCase();
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SYSTEM_PATTERNS = CLINICAL_SYSTEMS.map((system) => ({
  id: system.id as ClinicalSystem,
  pattern: new RegExp(`(?:^|[^a-z0-9])(?:${system.keywords.map(escapeRegex).join("|")})`),
}));

/** The organ systems whose keywords begin a word in the text, in the order of CLINICAL_SYSTEMS. */
export function classifyOrganSystems(text: string): ClinicalSystem[] {
  const folded = foldText(text);
  return SYSTEM_PATTERNS.filter(({ pattern }) => pattern.test(folded)).map(({ id }) => id);
}

const GERMAN_WORDS = new Set(
  "der die das und ist sind nicht mit bei von zu den dem ein eine einer eines des im auf fur wird werden sich oder auch als wie durch nach uber unter welche welcher zwischen kann bzw".split(
    " ",
  ),
);
const ENGLISH_WORDS = new Set(
  "the and is are of to in with for by which this that or from as on an be not what most following causes caused due treatment".split(
    " ",
  ),
);
const GERMAN_ENDING = /(?:ung|keit|heit|lich|isch|ungen)$/;

/**
 * The languages an item is written in: function words of each language
 * count, and for German so do umlauts, ß and typical endings (-ung, -keit,
 * -heit, -lich, -isch). A language is listed when it has at least one hit
 * and at least half as many as the other; text with no hits has none.
 */
export function detectLanguages(text: string): ItemLanguage[] {
  const umlauts = (text.match(/[äöüÄÖÜß]/g) ?? []).length;
  const words = foldText(text).match(/[a-z]+/g) ?? [];
  let en = 0;
  let de = Math.min(2, umlauts);
  for (const word of words) {
    if (ENGLISH_WORDS.has(word)) en++;
    if (GERMAN_WORDS.has(word)) de++;
    else if (word.length > 6 && GERMAN_ENDING.test(word)) de += 0.5;
  }
  const out: ItemLanguage[] = [];
  if (en >= 1 && en >= de / 2) out.push("en");
  if (de >= 1 && de >= en / 2) out.push("de");
  return out;
}

/** FSRS difficulty (1–10) of a reviewed card; null for a card never reviewed. */
export function difficultyOfCard(card: { state: string; difficulty: number }): Difficulty | null {
  if (card.state === "new" || !(card.difficulty > 0)) return null;
  return card.difficulty < 4 ? "easy" : card.difficulty < 7 ? "medium" : "hard";
}

/** How hard a question has been for the user: share answered correctly. */
export function difficultyOfAnswers(stats: {
  answered: number;
  correct: number;
}): Difficulty | null {
  if (stats.answered <= 0) return null;
  const accuracy = stats.correct / stats.answered;
  return accuracy >= 0.8 ? "easy" : accuracy >= 0.5 ? "medium" : "hard";
}

export type RecallRating = "again" | "hard" | "good" | "easy";

/** A Question Bank item by its latest rating. */
export function difficultyOfRecall(rating: RecallRating | null): Difficulty | null {
  if (rating === null) return null;
  return rating === "easy" ? "easy" : rating === "good" ? "medium" : "hard";
}

/** Card mastery: new, still in learning steps, below 80 % recall now, or stable for 21+ days. */
export function masteryOfCard(card: {
  state: string;
  stability: number;
  retrievability: number | null;
}): Mastery {
  if (card.state === "new") return "new";
  if (card.state !== "review") return "learning";
  if (card.retrievability !== null && card.retrievability < 0.8) return "shaky";
  return card.stability >= 21 ? "mastered" : "learning";
}

/** MCQ mastery: never answered, last answer wrong, at least 2 right at 80 %+, or in between. */
export function masteryOfAnswers(stats: {
  answered: number;
  correct: number;
  lastCorrect: boolean | null;
}): Mastery {
  if (stats.answered <= 0) return "new";
  if (stats.lastCorrect === false) return "shaky";
  if (stats.correct >= 2 && stats.correct / stats.answered >= 0.8) return "mastered";
  return "learning";
}

/** Question Bank mastery by the latest rating. */
export function masteryOfRecall(rating: RecallRating | null): Mastery {
  if (rating === null) return "new";
  if (rating === "again" || rating === "hard") return "shaky";
  return rating === "easy" ? "mastered" : "learning";
}

export interface StudyItem {
  /** Unique in the catalogue, e.g. "mcq:<resource>:q3". */
  id: string;
  kind: StudyItemKind;
  title: string;
  /** The searchable text (may be shortened by the catalogue). */
  text: string;
  courseId: string;
  lectureId: string | null;
  /** Where to open it. */
  href: string;
  organSystems: ClinicalSystem[];
  languages: ItemLanguage[];
  difficulty: Difficulty | null;
  /** Null where it does not apply (Study Guide sections). */
  mastery: Mastery | null;
  bookmarked: boolean;
}

export interface SearchFacets {
  courseIds?: readonly string[];
  kinds?: readonly StudyItemKind[];
  organSystems?: readonly (ClinicalSystem | "unclassified")[];
  difficulties?: readonly Difficulty[];
  mastery?: readonly Mastery[];
  languages?: readonly ItemLanguage[];
  /** True: only bookmarked items. */
  bookmarked?: boolean;
}

export interface FacetCounts {
  courseIds: Record<string, number>;
  kinds: Partial<Record<StudyItemKind, number>>;
  organSystems: Partial<Record<ClinicalSystem | "unclassified", number>>;
  difficulties: Partial<Record<Difficulty, number>>;
  mastery: Partial<Record<Mastery, number>>;
  languages: Partial<Record<ItemLanguage, number>>;
  bookmarked: number;
}

export interface IndexedItem<T extends StudyItem = StudyItem> {
  item: T;
  title: string;
  text: string;
}

export interface StudySearchIndex<T extends StudyItem = StudyItem> {
  entries: IndexedItem<T>[];
}

/** Folds every item's title and text once, so each keystroke only compares strings. */
export function buildStudyIndex<T extends StudyItem>(items: readonly T[]): StudySearchIndex<T> {
  return {
    entries: items.map((item) => ({
      item,
      title: foldText(item.title),
      text: foldText(item.text),
    })),
  };
}

export const MAX_SEARCH_TERMS = 8;

/** The folded words of a query, at most eight. */
export function searchTerms(query: string): string[] {
  return [
    ...new Set(
      foldText(query)
        .split(/[^a-z0-9]+/)
        .filter(Boolean),
    ),
  ].slice(0, MAX_SEARCH_TERMS);
}

/** How well an entry matches, or -1 when a term is missing. Titles count more than text. */
function score(
  entry: IndexedItem,
  phrase: string,
  terms: readonly { term: string; wordStart: RegExp }[],
): number {
  if (terms.length === 0) return 0;
  let total = 0;
  for (const { term, wordStart } of terms) {
    const inTitle = entry.title.includes(term);
    if (!inTitle && !entry.text.includes(term)) return -1;
    total += inTitle ? 3 : 1;
    if (inTitle && wordStart.test(entry.title)) total += 1;
  }
  if (entry.title === phrase) total += 10;
  else if (entry.title.includes(phrase)) total += 5;
  else if (entry.text.includes(phrase)) total += 2;
  return total;
}

type Dimension = "courseIds" | "kinds" | "organSystems" | "difficulties" | "mastery" | "languages";

function valuesOf(item: StudyItem, dimension: Dimension): string[] {
  switch (dimension) {
    case "courseIds":
      return [item.courseId];
    case "kinds":
      return [item.kind];
    case "organSystems":
      return item.organSystems.length > 0 ? item.organSystems : ["unclassified"];
    case "difficulties":
      return item.difficulty ? [item.difficulty] : [];
    case "mastery":
      return item.mastery ? [item.mastery] : [];
    case "languages":
      return item.languages;
  }
}

const DIMENSIONS: Dimension[] = [
  "courseIds",
  "kinds",
  "organSystems",
  "difficulties",
  "mastery",
  "languages",
];

/** Within a facet any chosen value matches; across facets all must. An empty facet does not filter. */
function passes(item: StudyItem, facets: SearchFacets, skip?: Dimension | "bookmarked"): boolean {
  for (const dimension of DIMENSIONS) {
    if (dimension === skip) continue;
    const chosen = facets[dimension] as readonly string[] | undefined;
    if (!chosen || chosen.length === 0) continue;
    if (!valuesOf(item, dimension).some((value) => chosen.includes(value))) return false;
  }
  if (skip !== "bookmarked" && facets.bookmarked && !item.bookmarked) return false;
  return true;
}

export interface StudySearchResult<T extends StudyItem = StudyItem> {
  item: T;
  score: number;
}

export interface StudySearchOutcome<T extends StudyItem = StudyItem> {
  results: StudySearchResult<T>[];
  /** All matches, before the limit. */
  total: number;
  /**
   * For each facet value, how many items would match if it were chosen in
   * addition: the query and every other facet apply, its own facet does not.
   */
  counts: FacetCounts;
}

/**
 * Items matching every word of the query (anywhere in title or text, so
 * German compounds match their parts) and the facets, best first. With no
 * query, every item that passes the facets, in catalogue order.
 */
export function searchStudyItems<T extends StudyItem>(
  index: StudySearchIndex<T>,
  query: string,
  facets: SearchFacets = {},
  options: { limit?: number } = {},
): StudySearchOutcome<T> {
  const terms = searchTerms(query);
  const phrase = terms.join(" ");
  const compiled = terms.map((term) => ({
    term,
    wordStart: new RegExp(`(?:^|[^a-z0-9])${escapeRegex(term)}`),
  }));
  const counts: FacetCounts = {
    courseIds: {},
    kinds: {},
    organSystems: {},
    difficulties: {},
    mastery: {},
    languages: {},
    bookmarked: 0,
  };
  const matched: StudySearchResult<T>[] = [];

  for (const entry of index.entries) {
    const points = score(entry, phrase, compiled);
    if (points < 0) continue;
    const item = entry.item;
    for (const dimension of DIMENSIONS) {
      if (!passes(item, facets, dimension)) continue;
      const bucket = counts[dimension] as Record<string, number>;
      for (const value of valuesOf(item, dimension)) bucket[value] = (bucket[value] ?? 0) + 1;
    }
    if (item.bookmarked && passes(item, facets, "bookmarked")) counts.bookmarked++;
    if (passes(item, facets)) matched.push({ item, score: points });
  }

  if (terms.length > 0) {
    matched.sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));
  }
  const limit = options.limit ?? matched.length;
  return { results: matched.slice(0, Math.max(0, limit)), total: matched.length, counts };
}
