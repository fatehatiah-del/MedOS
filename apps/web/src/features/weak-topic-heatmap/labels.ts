import type { HeatBand, SystemLabel } from "@medos/study-engine";

import type { MessageKey } from "@/i18n/catalog";

/* Interface words for organ systems and heatmap bands; the URL keeps the English system name. */

export const SYSTEM_KEYS: Readonly<Record<SystemLabel, MessageKey>> = {
  Cardiovascular: "system.cardiovascular",
  Respiratory: "system.respiratory",
  "Renal and urinary": "system.renal",
  "Gastrointestinal and hepatobiliary": "system.gastrointestinal",
  "Endocrine and metabolic": "system.endocrine",
  "Nervous system": "system.nervous",
  "Blood and immune system": "system.blood",
  "Musculoskeletal and skin": "system.musculoskeletal",
  Reproductive: "system.reproductive",
  "General and unclassified": "system.unclassified",
};

export const BAND_KEYS: Readonly<Record<HeatBand, MessageKey>> = {
  weak: "weak.band.weak",
  developing: "weak.band.developing",
  secure: "weak.band.secure",
  "too-few": "weak.band.too-few",
  none: "weak.band.none",
};
