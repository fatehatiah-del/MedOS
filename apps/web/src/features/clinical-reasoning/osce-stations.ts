import { type Bilingual, bi } from "./bilingual";
import type { OscePhase } from "./osce-timer";

/*
 * Four sample OSCE stations with weighted examiner checklists. The checklists
 * are generic marking points written by Claude for practice; they are not a
 * university mark sheet, and the UI says so. Weights run from 1 (routine) to
 * 3 (a point that examiners usually treat as essential).
 */

export type OsceDomain =
  "communication" | "history" | "examination" | "reasoning" | "management" | "professionalism";

export const DOMAIN_LABELS: Readonly<Record<OsceDomain, Bilingual>> = {
  communication: bi("Communication", "Kommunikation"),
  history: bi("History taking", "Anamnese"),
  examination: bi("Examination", "Untersuchung"),
  reasoning: bi("Clinical reasoning", "Klinisches Denken"),
  management: bi("Management", "Management"),
  professionalism: bi("Professionalism and safety", "Professionalität und Sicherheit"),
};

export const DOMAIN_ORDER: readonly OsceDomain[] = [
  "communication",
  "history",
  "examination",
  "reasoning",
  "management",
  "professionalism",
];

export const PHASE_LABELS: Readonly<Record<OscePhase, Bilingual>> = {
  history: bi("History", "Anamnese"),
  examination: bi("Examination", "Untersuchung"),
  management: bi("Management", "Management"),
};

export interface RubricItem {
  id: string;
  phase: OscePhase;
  domain: OsceDomain;
  weight: 1 | 2 | 3;
  label: Bilingual;
}

export interface OsceStation {
  id: string;
  title: Bilingual;
  brief: Bilingual;
  items: readonly RubricItem[];
}

function item(
  id: string,
  phase: OscePhase,
  domain: OsceDomain,
  weight: 1 | 2 | 3,
  label: Bilingual,
): RubricItem {
  return { id, phase, domain, weight, label };
}

/* Points that every station shares, at the start and the end. */
const OPENING = [
  item(
    "introduce",
    "history",
    "communication",
    1,
    bi(
      "Introduces self and role, confirms the patient's name",
      "Stellt sich mit Namen und Funktion vor, bestätigt den Namen des Patienten",
    ),
  ),
  item(
    "consent",
    "history",
    "professionalism",
    2,
    bi(
      "Explains the purpose and gains consent",
      "Erklärt das Ziel und holt das Einverständnis ein",
    ),
  ),
];

const HAND_HYGIENE = item(
  "hand-hygiene",
  "examination",
  "professionalism",
  2,
  bi("Cleans hands before touching the patient", "Desinfiziert die Hände vor dem Patientenkontakt"),
);

const CLOSING = [
  item(
    "summarise",
    "management",
    "communication",
    2,
    bi(
      "Summarises findings back to the patient in plain language",
      "Fasst die Befunde für den Patienten verständlich zusammen",
    ),
  ),
  item(
    "safety-net",
    "management",
    "professionalism",
    2,
    bi(
      "Checks understanding, invites questions and safety-nets",
      "Prüft das Verständnis, lädt zu Fragen ein und gibt Sicherheitshinweise",
    ),
  ),
];

export const OSCE_STATIONS: readonly OsceStation[] = [
  {
    id: "chest-pain",
    title: bi("Acute chest pain", "Akuter Brustschmerz"),
    brief: bi(
      "A 55-year-old man has had chest pain for one hour. Take a focused history, examine the cardiovascular system and outline your initial plan.",
      "Ein 55-jähriger Mann hat seit einer Stunde Brustschmerzen. Erheben Sie eine fokussierte Anamnese, untersuchen Sie das Herz-Kreislauf-System und skizzieren Sie Ihr erstes Vorgehen.",
    ),
    items: [
      ...OPENING,
      item(
        "socrates",
        "history",
        "history",
        3,
        bi(
          "Characterises the pain: site, onset, character, radiation, timing, severity",
          "Charakterisiert den Schmerz: Lokalisation, Beginn, Charakter, Ausstrahlung, Verlauf, Stärke",
        ),
      ),
      item(
        "associated",
        "history",
        "history",
        2,
        bi(
          "Asks about breathlessness, sweating, nausea, palpitations and syncope",
          "Fragt nach Atemnot, Schwitzen, Übelkeit, Herzklopfen und Synkopen",
        ),
      ),
      item(
        "risk-factors",
        "history",
        "history",
        2,
        bi(
          "Asks about cardiovascular risk factors and family history",
          "Fragt nach kardiovaskulären Risikofaktoren und Familienanamnese",
        ),
      ),
      HAND_HYGIENE,
      item(
        "general",
        "examination",
        "examination",
        1,
        bi(
          "General inspection, hands and peripheral pulses",
          "Allgemeine Inspektion, Hände und periphere Pulse",
        ),
      ),
      item(
        "both-arms",
        "examination",
        "examination",
        2,
        bi(
          "Compares pulses or blood pressure in both arms",
          "Vergleicht Pulse oder Blutdruck an beiden Armen",
        ),
      ),
      item(
        "jvp",
        "examination",
        "examination",
        1,
        bi("Assesses the jugular venous pressure", "Beurteilt den Jugularvenendruck"),
      ),
      item(
        "auscultate-heart",
        "examination",
        "examination",
        2,
        bi("Auscultates all heart valve areas", "Auskultiert alle Herzklappenareale"),
      ),
      item(
        "auscultate-lungs",
        "examination",
        "examination",
        1,
        bi(
          "Auscultates the lung bases and checks for oedema",
          "Auskultiert die Lungenbasen und prüft auf Ödeme",
        ),
      ),
      item(
        "ddx",
        "management",
        "reasoning",
        3,
        bi(
          "States a differential that includes the life-threatening causes",
          "Nennt eine Differenzialdiagnose einschließlich der lebensbedrohlichen Ursachen",
        ),
      ),
      item(
        "ecg-first",
        "management",
        "management",
        3,
        bi(
          "Names an immediate 12-lead ECG as the first investigation",
          "Nennt das sofortige 12-Kanal-EKG als erste Untersuchung",
        ),
      ),
      item(
        "bloods",
        "management",
        "management",
        2,
        bi(
          "Plans troponin and relevant blood tests",
          "Plant Troponin und relevante Blutuntersuchungen",
        ),
      ),
      ...CLOSING,
    ],
  },
  {
    id: "abdominal-pain",
    title: bi("Acute abdominal pain", "Akuter Bauchschmerz"),
    brief: bi(
      "A 30-year-old woman presents with lower abdominal pain since this morning. Take a focused history, examine the abdomen and explain your next steps.",
      "Eine 30-jährige Frau stellt sich mit Unterbauchschmerzen seit heute Morgen vor. Erheben Sie eine fokussierte Anamnese, untersuchen Sie das Abdomen und erklären Sie die nächsten Schritte.",
    ),
    items: [
      ...OPENING,
      item(
        "socrates",
        "history",
        "history",
        3,
        bi(
          "Characterises the pain and how it has moved or changed",
          "Charakterisiert den Schmerz und wie er gewandert ist oder sich verändert hat",
        ),
      ),
      item(
        "gi-symptoms",
        "history",
        "history",
        1,
        bi(
          "Asks about vomiting, bowel habit and appetite",
          "Fragt nach Erbrechen, Stuhlgang und Appetit",
        ),
      ),
      item(
        "gynae",
        "history",
        "history",
        3,
        bi(
          "Takes a menstrual and sexual history, asks about possible pregnancy",
          "Erhebt Menstruations- und Sexualanamnese, fragt nach möglicher Schwangerschaft",
        ),
      ),
      HAND_HYGIENE,
      item(
        "position-expose",
        "examination",
        "examination",
        1,
        bi(
          "Positions the patient flat and exposes appropriately, offers a chaperone",
          "Lagert flach, macht angemessen frei, bietet eine Begleitperson an",
        ),
      ),
      item(
        "face-first",
        "examination",
        "examination",
        1,
        bi(
          "Watches the patient's face while palpating",
          "Beobachtet beim Palpieren das Gesicht der Patientin",
        ),
      ),
      item(
        "palpate",
        "examination",
        "examination",
        2,
        bi(
          "Palpates lightly then deeply, starting away from the pain",
          "Palpiert erst oberflächlich, dann tief, beginnend fern vom Schmerz",
        ),
      ),
      item(
        "peritonism",
        "examination",
        "examination",
        2,
        bi(
          "Looks for guarding and rebound tenderness",
          "Prüft auf Abwehrspannung und Loslassschmerz",
        ),
      ),
      item(
        "hernial-orifices",
        "examination",
        "examination",
        1,
        bi(
          "Mentions hernial orifices and further examination",
          "Erwähnt Bruchpforten und weitere Untersuchungen",
        ),
      ),
      item(
        "ddx",
        "management",
        "reasoning",
        3,
        bi(
          "Gives a differential that includes ectopic pregnancy and appendicitis",
          "Nennt eine Differenzialdiagnose einschließlich Extrauteringravidität und Appendizitis",
        ),
      ),
      item(
        "pregnancy-test",
        "management",
        "management",
        3,
        bi("Requests a pregnancy test early", "Veranlasst früh einen Schwangerschaftstest"),
      ),
      item(
        "analgesia",
        "management",
        "management",
        1,
        bi("Offers analgesia", "Bietet eine Schmerztherapie an"),
      ),
      ...CLOSING,
    ],
  },
  {
    id: "headache",
    title: bi("Sudden headache", "Plötzlicher Kopfschmerz"),
    brief: bi(
      "A 45-year-old woman has a severe headache that began suddenly today. Take a focused history, perform a focused neurological examination and explain your plan.",
      "Eine 45-jährige Frau hat heute plötzlich starke Kopfschmerzen bekommen. Erheben Sie eine fokussierte Anamnese, führen Sie eine gezielte neurologische Untersuchung durch und erklären Sie Ihr Vorgehen.",
    ),
    items: [
      ...OPENING,
      item(
        "onset",
        "history",
        "history",
        3,
        bi(
          "Establishes speed of onset and time to peak intensity",
          "Klärt die Geschwindigkeit des Beginns und die Zeit bis zum Maximum",
        ),
      ),
      item(
        "red-flags",
        "history",
        "history",
        2,
        bi(
          "Asks about vomiting, neck stiffness, photophobia, fever and seizures",
          "Fragt nach Erbrechen, Nackensteife, Lichtscheu, Fieber und Krampfanfällen",
        ),
      ),
      item(
        "background",
        "history",
        "history",
        1,
        bi(
          "Asks about previous headaches, medication and anticoagulants",
          "Fragt nach früheren Kopfschmerzen, Medikamenten und Antikoagulanzien",
        ),
      ),
      HAND_HYGIENE,
      item(
        "consciousness",
        "examination",
        "examination",
        2,
        bi("Assesses conscious level", "Beurteilt die Bewusstseinslage"),
      ),
      item(
        "meningism",
        "examination",
        "examination",
        2,
        bi("Checks for neck stiffness", "Prüft auf Nackensteife"),
      ),
      item(
        "cranial-nerves",
        "examination",
        "examination",
        2,
        bi("Examines pupils and cranial nerves", "Untersucht Pupillen und Hirnnerven"),
      ),
      item(
        "limbs",
        "examination",
        "examination",
        1,
        bi(
          "Screens limb power, reflexes and coordination",
          "Prüft orientierend Kraft, Reflexe und Koordination der Extremitäten",
        ),
      ),
      item(
        "ddx",
        "management",
        "reasoning",
        3,
        bi(
          "Names subarachnoid haemorrhage and meningitis as must-not-miss causes",
          "Nennt Subarachnoidalblutung und Meningitis als nicht zu übersehende Ursachen",
        ),
      ),
      item(
        "ct",
        "management",
        "management",
        3,
        bi("Plans urgent non-contrast CT head", "Plant ein dringendes natives CT des Schädels"),
      ),
      item(
        "escalate",
        "management",
        "management",
        2,
        bi(
          "Escalates to a senior colleague",
          "Informiert eine erfahrene Kollegin oder einen erfahrenen Kollegen",
        ),
      ),
      ...CLOSING,
    ],
  },
  {
    id: "breathlessness",
    title: bi("Acute breathlessness", "Akute Atemnot"),
    brief: bi(
      "A 35-year-old woman has become short of breath over the past day. Take a focused history, examine the respiratory system and explain your next steps.",
      "Eine 35-jährige Frau ist seit gestern zunehmend kurzatmig. Erheben Sie eine fokussierte Anamnese, untersuchen Sie das respiratorische System und erklären Sie die nächsten Schritte.",
    ),
    items: [
      ...OPENING,
      item(
        "onset",
        "history",
        "history",
        2,
        bi(
          "Establishes onset, progression and exercise tolerance",
          "Klärt Beginn, Verlauf und Belastbarkeit",
        ),
      ),
      item(
        "associated",
        "history",
        "history",
        2,
        bi(
          "Asks about chest pain, cough, haemoptysis, fever and leg swelling",
          "Fragt nach Brustschmerz, Husten, Hämoptysen, Fieber und Beinschwellung",
        ),
      ),
      item(
        "vte-risk",
        "history",
        "history",
        3,
        bi(
          "Asks about clot risk: immobility, travel, surgery, hormones, previous clots",
          "Fragt nach Thromboserisiko: Immobilität, Reisen, Operationen, Hormone, frühere Thrombosen",
        ),
      ),
      HAND_HYGIENE,
      item(
        "observations",
        "examination",
        "examination",
        2,
        bi(
          "Reviews respiratory rate, oxygen saturation and pulse",
          "Erfasst Atemfrequenz, Sauerstoffsättigung und Puls",
        ),
      ),
      item(
        "expansion",
        "examination",
        "examination",
        1,
        bi("Checks trachea position and chest expansion", "Prüft Trachealage und Thoraxexkursion"),
      ),
      item(
        "percuss",
        "examination",
        "examination",
        1,
        bi("Percusses both sides and compares", "Perkutiert und vergleicht beide Seiten"),
      ),
      item(
        "auscultate",
        "examination",
        "examination",
        2,
        bi("Auscultates both lungs", "Auskultiert beide Lungen"),
      ),
      item(
        "calves",
        "examination",
        "examination",
        2,
        bi("Examines the legs for signs of DVT", "Untersucht die Beine auf Zeichen einer TVT"),
      ),
      item(
        "ddx",
        "management",
        "reasoning",
        3,
        bi(
          "Gives a differential that includes pulmonary embolism and pneumothorax",
          "Nennt eine Differenzialdiagnose einschließlich Lungenembolie und Pneumothorax",
        ),
      ),
      item(
        "probability",
        "management",
        "management",
        3,
        bi(
          "Uses a clinical probability score to choose between D-dimer and CTPA",
          "Nutzt einen klinischen Wahrscheinlichkeitsscore zur Wahl zwischen D-Dimer und CTPA",
        ),
      ),
      item(
        "oxygen",
        "management",
        "management",
        1,
        bi("Gives oxygen if hypoxic", "Gibt Sauerstoff bei Hypoxie"),
      ),
      ...CLOSING,
    ],
  },
];

export function stationById(id: string): OsceStation | undefined {
  return OSCE_STATIONS.find((station) => station.id === id);
}
