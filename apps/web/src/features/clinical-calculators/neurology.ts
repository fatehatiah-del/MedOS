import {
  type Band,
  type Bilingual,
  type CalculatorResult,
  CalculatorInputError,
  bi,
} from "./types";

/*
 * Glasgow Coma Scale, components and head-injury severity as given in
 * StatPearls "Glasgow Coma Scale" (NCBI Bookshelf NBK513298), originally
 * Teasdale & Jennett, Lancet 1974. Total 3–15; 13–15 mild, 9–12 moderate,
 * 3–8 severe.
 */

export const GCS_EYE: readonly Bilingual[] = [
  bi("1 · No eye opening", "1 · Keine Augenöffnung"),
  bi("2 · Eyes opening to pain", "2 · Augenöffnung auf Schmerzreiz"),
  bi("3 · Eyes opening to sound", "3 · Augenöffnung auf Ansprache"),
  bi("4 · Eyes open spontaneously", "4 · Spontane Augenöffnung"),
];

export const GCS_VERBAL: readonly Bilingual[] = [
  bi("1 · No verbal response", "1 · Keine verbale Reaktion"),
  bi("2 · Incomprehensible sounds", "2 · Unverständliche Laute"),
  bi("3 · Inappropriate words", "3 · Unzusammenhängende Worte"),
  bi("4 · Confused", "4 · Verwirrt"),
  bi("5 · Orientated", "5 · Orientiert"),
];

export const GCS_MOTOR: readonly Bilingual[] = [
  bi("1 · No motor response", "1 · Keine motorische Reaktion"),
  bi("2 · Abnormal extension to pain", "2 · Strecksynergismen auf Schmerzreiz"),
  bi("3 · Abnormal flexion to pain", "3 · Beugesynergismen auf Schmerzreiz"),
  bi("4 · Withdrawal from pain", "4 · Wegziehen auf Schmerzreiz"),
  bi("5 · Localizing pain", "5 · Gezielte Schmerzabwehr"),
  bi("6 · Obeys commands", "6 · Befolgt Aufforderungen"),
];

export interface GcsInput {
  eye: number;
  verbal: number;
  motor: number;
}

function component(value: number, max: number, name: Bilingual): number {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new CalculatorInputError(
      bi(
        `${name.en} must be a whole number from 1 to ${max}.`,
        `${name.de} muss eine ganze Zahl von 1 bis ${max} sein.`,
      ),
    );
  }
  return value;
}

export function gcs(input: GcsInput): CalculatorResult {
  const eye = component(input.eye, 4, bi("Eye response", "Augenöffnung"));
  const verbal = component(input.verbal, 5, bi("Verbal response", "Verbale Reaktion"));
  const motor = component(input.motor, 6, bi("Motor response", "Motorische Reaktion"));
  const total = eye + verbal + motor;
  let band: Band;
  if (total <= 8) {
    band = {
      severity: "critical",
      label: bi("Severe (GCS 3–8)", "Schwer (GCS 3–8)"),
      detail: bi("Severe impairment of consciousness.", "Schwere Bewusstseinsstörung."),
    };
  } else if (total <= 12) {
    band = {
      severity: "moderate",
      label: bi("Moderate (GCS 9–12)", "Mittelschwer (GCS 9–12)"),
      detail: bi("Moderate impairment of consciousness.", "Mittelschwere Bewusstseinsstörung."),
    };
  } else {
    band = {
      severity: "low",
      label: bi("Mild (GCS 13–15)", "Leicht (GCS 13–15)"),
      detail: bi(
        "Mild or no impairment of consciousness.",
        "Leichte oder keine Bewusstseinsstörung.",
      ),
    };
  }
  return {
    value: total,
    display: bi(
      `GCS ${total} (E${eye} V${verbal} M${motor})`,
      `GCS ${total} (A${eye} V${verbal} M${motor})`,
    ),
    band,
    redFlags: total <= 8 ? [bi("Severe: GCS 3–8.", "Schwer: GCS 3–8.")] : [],
    steps: [`GCS = E${eye} + V${verbal} + M${motor} = ${total}`],
    notes: [
      bi(
        "The mild/moderate/severe bands classify head injury. Intubated patients (verbal 'T') are not handled here.",
        "Die Einteilung leicht/mittelschwer/schwer gilt für Schädel-Hirn-Traumata. Intubierte Patienten (verbal „T“) werden hier nicht abgebildet.",
      ),
    ],
  };
}
