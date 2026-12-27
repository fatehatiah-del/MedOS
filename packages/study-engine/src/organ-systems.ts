/*
 * The one organ-system taxonomy MedOS uses, in two views of the same rules:
 *
 * - Grouped: nine broad systems (`ORGAN_SYSTEMS`), one per topic name. The
 *   statistics' mastery by system and the readiness dashboard group MCQ
 *   topics by these, with `organSystemOf`.
 * - Fine: thirteen clinical-search facets (`CLINICAL_SYSTEMS`), English and
 *   German, several per item. Clinical search filters by these, with
 *   `classifyOrganSystems`.
 *
 * `CLINICAL_SYSTEM_GROUPS` says which grouped system each facet belongs to,
 * so a facet can always be rolled up into the grouped view.
 *
 * Both are matched from the material's own words by keyword stems: search and
 * grouping aids, transparent and repeatable, not a clinical classification,
 * and they never change the imported material.
 *
 * Before this module the grouped list was kept twice (statistics and
 * readiness) and the facets once (clinical search). Those modules re-export
 * the names below unchanged, so existing imports keep working.
 */

/* ------------------------------------------------------------------ grouped */

export const ORGAN_SYSTEMS = [
  "Cardiovascular",
  "Respiratory",
  "Renal and urinary",
  "Gastrointestinal and hepatobiliary",
  "Endocrine and metabolic",
  "Nervous system",
  "Blood and immune system",
  "Musculoskeletal and skin",
  "Reproductive",
] as const;
export type OrganSystem = (typeof ORGAN_SYSTEMS)[number];
export const UNCLASSIFIED = "General and unclassified";
export type SystemLabel = OrganSystem | typeof UNCLASSIFIED;

/**
 * Keyword stems per organ system, matched at the start of a word in the
 * topic name, case-insensitively. The first system that matches wins, in
 * this order. A topic that matches none is "General and unclassified".
 */
export const ORGAN_SYSTEM_KEYWORDS: Readonly<Record<OrganSystem, readonly string[]>> = {
  Cardiovascular: [
    "cardi",
    "heart",
    "coronar",
    "myocard",
    "endocard",
    "pericard",
    "arrhythm",
    "angina",
    "hypertens",
    "antihypertens",
    "atheroscl",
    "vascul",
    "vasculitis",
    "aort",
    "valv",
    "anticoagul",
    "antiarrhythm",
  ],
  Respiratory: [
    "respirat",
    "lung",
    "pulmon",
    "pneumon",
    "asthma",
    "copd",
    "bronch",
    "pleura",
    "tubercul",
    "airway",
  ],
  "Renal and urinary": [
    "renal",
    "kidney",
    "nephr",
    "glomerul",
    "urinar",
    "urin",
    "diuret",
    "bladder",
  ],
  "Gastrointestinal and hepatobiliary": [
    "gastr",
    "intestin",
    "bowel",
    "colon",
    "colitis",
    "oesophag",
    "esophag",
    "liver",
    "hepat",
    "biliar",
    "gall",
    "pancrea",
    "peptic",
    "crohn",
    "diarrh",
  ],
  "Endocrine and metabolic": [
    "endocrin",
    "diabet",
    "insulin",
    "thyro",
    "adrenal",
    "pituitar",
    "cortico",
    "hormon",
    "metabol",
    "obesity",
    "lipid",
  ],
  "Nervous system": [
    "neur",
    "brain",
    "cereb",
    "cns",
    "spinal",
    "epilep",
    "seizure",
    "stroke",
    "dementia",
    "parkinson",
    "mening",
    "autonomic",
    "cholinerg",
    "adrenerg",
    "anaesthe",
    "anesthe",
    "analges",
    "opioid",
    "antidepress",
    "antipsychot",
  ],
  "Blood and immune system": [
    "haemat",
    "hemat",
    "anaemi",
    "anemi",
    "blood",
    "leuk",
    "lymph",
    "coagul",
    "thromb",
    "platelet",
    "immun",
    "hypersensitiv",
    "autoimmun",
    "transplant",
  ],
  "Musculoskeletal and skin": [
    "musculo",
    "bone",
    "osteo",
    "joint",
    "arthr",
    "muscle",
    "skin",
    "dermat",
    "gout",
  ],
  Reproductive: [
    "reproduct",
    "pregnan",
    "obstet",
    "gynae",
    "gyne",
    "uter",
    "ovar",
    "testic",
    "testes",
    "prostat",
    "breast",
    "contracept",
  ],
};

const GROUPED_PATTERNS = ORGAN_SYSTEMS.map((system) => ({
  system,
  pattern: new RegExp(`(?:^|[^a-z])(?:${ORGAN_SYSTEM_KEYWORDS[system].join("|")})`, "i"),
}));

/** The organ system a topic name belongs to, by the keyword rules. */
export function organSystemOf(topic: string): SystemLabel {
  const name = topic.normalize("NFKD").toLowerCase();
  return GROUPED_PATTERNS.find(({ pattern }) => pattern.test(name))?.system ?? UNCLASSIFIED;
}

/* --------------------------------------------------------------------- fine */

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
const FACET_PATTERNS = CLINICAL_SYSTEMS.map((system) => ({
  id: system.id as ClinicalSystem,
  pattern: new RegExp(`(?:^|[^a-z0-9])(?:${system.keywords.map(escapeRegex).join("|")})`),
}));

/** The organ systems whose keywords begin a word in the text, in the order of CLINICAL_SYSTEMS. */
export function classifyOrganSystems(text: string): ClinicalSystem[] {
  const folded = foldText(text);
  return FACET_PATTERNS.filter(({ pattern }) => pattern.test(folded)).map(({ id }) => id);
}

/* ------------------------------------------------------------------- roll-up */

/**
 * The grouped system each clinical-search facet belongs to. Psychiatry sits
 * under the nervous system (the grouped rules file antidepressants and
 * antipsychotics there), immunology with blood, skin with musculoskeletal.
 * Infectious disease has no grouped system of its own, so it rolls up to
 * "General and unclassified".
 */
export const CLINICAL_SYSTEM_GROUPS: Readonly<Record<ClinicalSystem, SystemLabel>> = {
  cardiovascular: "Cardiovascular",
  respiratory: "Respiratory",
  gastrointestinal: "Gastrointestinal and hepatobiliary",
  renal: "Renal and urinary",
  nervous: "Nervous system",
  psychiatric: "Nervous system",
  endocrine: "Endocrine and metabolic",
  reproductive: "Reproductive",
  musculoskeletal: "Musculoskeletal and skin",
  hematologic: "Blood and immune system",
  immune: "Blood and immune system",
  infectious: UNCLASSIFIED,
  dermatologic: "Musculoskeletal and skin",
};

/** The clinical-search facets that roll up into a grouped system, in CLINICAL_SYSTEMS order. */
export function clinicalSystemsIn(system: SystemLabel): ClinicalSystem[] {
  return CLINICAL_SYSTEMS.map((entry) => entry.id as ClinicalSystem).filter(
    (id) => CLINICAL_SYSTEM_GROUPS[id] === system,
  );
}
