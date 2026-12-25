import type { ReferenceSource } from "./sources";

/*
 * German ↔ English ward and clinical vocabulary, copied from the University
 * of Oldenburg's "Medizinisches Vokabular Deutsch-Englisch" (see sources.ts).
 * Each pair is as the list gives it, articles included. Two of its pairs are
 * left out because their everyday clinical meaning in German differs from
 * the list's English ("das Betäubungsmittel", in clinics mostly a controlled
 * narcotic; "der Reizhusten", usually a dry, irritating cough). Exact repeats
 * are kept once, and a German word the list gives twice has both English
 * words joined with a slash. Terms the user adds themselves are stored on their
 * device and marked as their own; MedOS never writes translations from
 * memory.
 */

export interface GlossaryTerm {
  id: string;
  de: string;
  en: string;
  /** Shipped terms name their source; the user's own terms have none. */
  source: ReferenceSource["id"] | null;
}

const PAIRS: readonly (readonly [de: string, en: string])[] = [
  ["der Krankenwagen", "ambulance"],
  ["die Beatmung", "artificial ventilation"],
  ["die Rückenschmerzen", "back pain"],
  ["der Verband", "bandage"],
  ["das Bett", "bed"],
  ["die Bettpfanne", "bed pan"],
  ["der Blutdruck", "blood pressure"],
  ["die Atemnot", "breathlessness / dyspnea"],
  ["der Krebs", "cancer"],
  ["die Erkältung", "common cold"],
  ["der Husten", "cough"],
  ["der Diabetes", "diabetes"],
  ["die Diagnose", "diagnosis"],
  ["der Durchfall", "diarrhea"],
  ["der Arzt (die Ärztin)", "doctor"],
  ["der Tropf", "drip (intravenous infusion)"],
  ["das Medikament", "drug"],
  ["der Notfallkontakt", "emergency contact"],
  ["der Notarzt", "emergency physician"],
  ["die Notaufnahme", "emergency room"],
  ["das Untersuchungszimmer", "examination room"],
  ["der Hausarzt", "family physician"],
  ["die Ärztin", "female doctor"],
  ["das Fieber", "fever"],
  ["die Grippe", "flu"],
  ["der Handschuh", "glove"],
  ["die Kopfschmerzen", "headache"],
  ["die Heilung", "healing"],
  ["die Krankenversicherung", "health insurance"],
  ["der Bluthochdruck", "high blood pressure"],
  ["die Heiserkeit", "hoarseness"],
  ["das Krankenhaus", "hospital"],
  ["das Krankenbett", "hospital bed"],
  ["das Krankenzimmer", "hospital room"],
  ["Ich bin gesund", "I am healthy"],
  ["Ich bin krank", "I am sick"],
  ["die Infusion", "infusion"],
  ["die Verletzte", "injured (person, female)"],
  ["der Verletzte", "injured (person, male)"],
  ["chirurgische Instrumente", "instruments"],
  ["die Intensivstation", "intensive care unit"],
  ["das Labor", "laboratory"],
  ["die Lunge", "lungs"],
  ["die Maske", "mask"],
  ["die Medizin", "medicine"],
  ["die Übelkeit", "nausea"],
  ["die Nadel", "needle"],
  ["die Krankenschwester", "nurse (female)"],
  ["der Krankenpfleger", "nurse (male)"],
  ["die Operation", "operation / surgery"],
  ["die Schmerzen", "pain"],
  ["die Schmerztablette", "pain killer"],
  ["die Patientin", "patient (female)"],
  ["der Patient", "patient (male)"],
  ["die Apotheke", "pharmacy"],
  ["der Arzt", "physician"],
  ["die Tabletten", "pills"],
  ["die Lungenentzündung", "pneumonia"],
  ["die Vorerkrankung", "pre-existing condition"],
  ["die Schwangerschaft", "pregnancy"],
  ["der Schnupfen", "runny nose / sniffles"],
  ["das Skalpell", "scalpel"],
  ["die Seekrankheit", "seasickness"],
  ["die Krankheit", "sickness"],
  ["niesen", "sneeze"],
  ["die Halsschmerzen", "sore throat"],
  ["das Stethoskop", "stethoscope"],
  ["die Trage", "stretcher"],
  ["die verstopfte Nase", "stuffy nose"],
  ["die Chirurgin", "surgeon (female)"],
  ["der Chirurg", "surgeon (male)"],
  ["die Symptome", "symptoms"],
  ["die Spritze", "syringe"],
  ["der Test", "test"],
  ["die Therapie", "therapy"],
  ["das Thermometer", "thermometer"],
  ["untersuchen", "to examine"],
  ["sich wohlfühlen", "to feel good"],
  ["wehtun (mein Bein tut weh)", "to hurt (e.g. my leg hurts)"],
  ["die Impfung", "vaccination"],
  ["erbrechen", "vomit"],
  ["das Wartezimmer", "waiting room"],
  ["Krankenstation", "ward"],
  ["der Rollstuhl", "wheelchair"],
  ["pfeifendes Atmen", "wheezing"],
  ["die Röntgenaufnahme", "X-ray / X-ray image"],
];

export const GLOSSARY: readonly GlossaryTerm[] = PAIRS.map(([de, en], index) => ({
  id: `uol-${index + 1}`,
  de,
  en,
  source: "uol-vocabulary-de-en",
}));
