import {
  type LeadName,
  broadComplex,
  lbbbLeads,
  normalLead,
  rbbbLeads,
  twelveLeads,
} from "./leads";
import type { SourceId } from "./sources";
import {
  type LeadShape,
  type Timeline,
  dissociatedTimeline,
  fibrillationTimeline,
  flutterTimeline,
  groupedTimeline,
  sinusTimeline,
  ventricularFibrillationTimeline,
  ventricularTachycardiaTimeline,
} from "./waveform";

/*
 * The 20 ECG patterns of the practice module.
 *
 * Provenance: written by Claude for MedOS from the sources in sources.ts, not
 * from Fateh's lectures. The German text is Claude's own translation. Each
 * statement names its source; a statement no checked source supports carries
 * `verify: true` and is shown with [VERIFY].
 */

export interface Localized {
  en: string;
  de: string;
}

export interface Statement {
  text: Localized;
  source?: SourceId;
  verify?: boolean;
}

export type PatternCategory = "rhythm" | "conduction" | "ischaemia" | "electrolytes-qt";

export const CATEGORY_LABELS: Record<PatternCategory, Localized> = {
  rhythm: { en: "Rhythms", de: "Rhythmen" },
  conduction: { en: "Conduction", de: "Erregungsleitung" },
  ischaemia: { en: "Infarction territories", de: "Infarktlokalisationen" },
  "electrolytes-qt": { en: "Electrolytes and QT", de: "Elektrolyte und QT" },
};

export type PatternDisplay = { kind: "strip"; lead: LeadName } | { kind: "twelve-lead" };

export interface EcgPattern {
  id: string;
  name: Localized;
  category: PatternCategory;
  display: PatternDisplay;
  /** The leads the drawing needs: one for a strip, all twelve for a 12-lead. */
  leads: Partial<Record<LeadName, LeadShape>>;
  timeline: Timeline;
  summary: Localized;
  features: readonly Statement[];
  /** How the drawing was chosen, where that matters for reading it. */
  drawing?: Localized;
}

/** Strips are 10 s long, so the rate is the number of QRS complexes × 6. */
export const STRIP_SECONDS = 10;

const strip = (lead: LeadName, shape: LeadShape) => ({
  display: { kind: "strip", lead } as const,
  leads: { [lead]: shape },
});

export const ECG_PATTERNS: readonly EcgPattern[] = [
  {
    id: "normal-sinus-rhythm",
    name: { en: "Normal sinus rhythm", de: "Normaler Sinusrhythmus" },
    category: "rhythm",
    ...strip("II", normalLead("II")),
    timeline: sinusTimeline(75, 0.16, STRIP_SECONDS),
    summary: {
      en: "Every beat starts in the sinus node and is conducted normally.",
      de: "Jeder Schlag beginnt im Sinusknoten und wird normal übergeleitet.",
    },
    features: [
      {
        text: {
          en: "Regular rhythm at 60–100 bpm in adults.",
          de: "Regelmäßiger Rhythmus mit 60–100/min bei Erwachsenen.",
        },
        source: "litfl-nsr",
      },
      {
        text: {
          en: "P waves upright in I and II, inverted in aVR; one P before every QRS.",
          de: "P-Wellen positiv in I und II, negativ in aVR; vor jedem QRS-Komplex eine P-Welle.",
        },
        source: "litfl-nsr",
      },
      {
        text: {
          en: "Constant PR interval, normally 120–200 ms (3–5 small squares).",
          de: "Konstante PQ-Zeit, normal 120–200 ms (3–5 kleine Kästchen).",
        },
        source: "litfl-pr",
      },
      {
        text: { en: "QRS narrower than 100 ms.", de: "QRS-Komplex schmaler als 100 ms." },
        source: "litfl-nsr",
      },
    ],
    drawing: {
      en: "Drawn at 75 bpm with PR 160 ms and QRS 90 ms.",
      de: "Gezeichnet mit 75/min, PQ 160 ms und QRS 90 ms.",
    },
  },
  {
    id: "sinus-bradycardia",
    name: { en: "Sinus bradycardia", de: "Sinusbradykardie" },
    category: "rhythm",
    ...strip("II", normalLead("II")),
    timeline: sinusTimeline(46, 0.17, STRIP_SECONDS),
    summary: {
      en: "Sinus rhythm, but slower than 60 bpm.",
      de: "Sinusrhythmus, aber langsamer als 60/min.",
    },
    features: [
      {
        text: {
          en: "Sinus rhythm with a resting rate below 60 bpm in adults.",
          de: "Sinusrhythmus mit einer Ruhefrequenz unter 60/min bei Erwachsenen.",
        },
        source: "litfl-sinus-brady",
      },
      {
        text: {
          en: "Each P wave is followed by a QRS at a constant PR interval.",
          de: "Auf jede P-Welle folgt ein QRS-Komplex mit konstanter PQ-Zeit.",
        },
        source: "litfl-nsr",
      },
    ],
    drawing: { en: "Drawn at about 46 bpm.", de: "Gezeichnet mit etwa 46/min." },
  },
  {
    id: "sinus-tachycardia",
    name: { en: "Sinus tachycardia", de: "Sinustachykardie" },
    category: "rhythm",
    ...strip("II", normalLead("II", { tAt: 0.24, tWidth: 0.04 })),
    timeline: sinusTimeline(125, 0.14, STRIP_SECONDS),
    summary: {
      en: "Sinus rhythm, but faster than 100 bpm.",
      de: "Sinusrhythmus, aber schneller als 100/min.",
    },
    features: [
      {
        text: {
          en: "Sinus rhythm with a resting rate above 100 bpm in adults.",
          de: "Sinusrhythmus mit einer Ruhefrequenz über 100/min bei Erwachsenen.",
        },
        source: "litfl-sinus-tachy",
      },
      {
        text: {
          en: "Normal P waves still precede every QRS; at high rates they come close to the preceding T wave.",
          de: "Normale P-Wellen gehen weiterhin jedem QRS voraus; bei hoher Frequenz rücken sie an die vorangehende T-Welle heran.",
        },
        source: "litfl-nsr",
      },
    ],
    drawing: { en: "Drawn at 125 bpm.", de: "Gezeichnet mit 125/min." },
  },
  {
    id: "atrial-fibrillation",
    name: { en: "Atrial fibrillation", de: "Vorhofflimmern" },
    category: "rhythm",
    ...strip("II", normalLead("II", { p: 0 })),
    timeline: fibrillationTimeline(95, STRIP_SECONDS, 7),
    summary: {
      en: "Chaotic atrial activity: no P waves, and the ventricles respond irregularly.",
      de: "Chaotische Vorhofaktivität: keine P-Wellen, die Kammern antworten unregelmäßig.",
    },
    features: [
      {
        text: { en: "No P waves.", de: "Keine P-Wellen." },
        source: "litfl-af",
      },
      {
        text: {
          en: "Irregularly irregular rhythm with a variable ventricular rate.",
          de: "Absolute Arrhythmie mit wechselnder Kammerfrequenz.",
        },
        source: "litfl-af",
      },
      {
        text: {
          en: "Fibrillatory waves may be seen: fine (< 0.5 mm) or coarse (> 0.5 mm).",
          de: "Flimmerwellen können sichtbar sein: fein (< 0,5 mm) oder grob (> 0,5 mm).",
        },
        source: "litfl-af",
      },
      {
        text: {
          en: "QRS usually narrower than 120 ms, unless there is bundle branch block, an accessory pathway or rate-related aberrancy.",
          de: "QRS meist schmaler als 120 ms, außer bei Schenkelblock, akzessorischer Bahn oder frequenzabhängiger Aberration.",
        },
        source: "litfl-af",
      },
    ],
    drawing: {
      en: "Fine fibrillatory waves; mean ventricular rate about 95 bpm.",
      de: "Feine Flimmerwellen; mittlere Kammerfrequenz etwa 95/min.",
    },
  },
  {
    id: "atrial-flutter",
    name: { en: "Atrial flutter", de: "Vorhofflattern" },
    category: "rhythm",
    ...strip("II", normalLead("II", { p: 0 })),
    timeline: flutterTimeline(300, 4, STRIP_SECONDS),
    summary: {
      en: "A regular atrial circuit at about 300 per minute, conducted to the ventricles in a fixed ratio.",
      de: "Eine regelmäßige Vorhoferregung mit etwa 300/min, die in festem Verhältnis auf die Kammern übergeleitet wird.",
    },
    features: [
      {
        text: {
          en: "Regular atrial activity at about 300 per minute.",
          de: "Regelmäßige Vorhofaktivität mit etwa 300/min.",
        },
        source: "litfl-flutter",
      },
      {
        text: {
          en: "Sawtooth pattern of inverted flutter waves in II, III and aVF; in V1 they can look like P waves.",
          de: "Sägezahnmuster negativer Flatterwellen in II, III und aVF; in V1 können sie P-Wellen ähneln.",
        },
        source: "litfl-flutter",
      },
      {
        text: {
          en: "2:1 is the most common AV ratio, giving a ventricular rate of about 150 bpm.",
          de: "2:1 ist die häufigste AV-Überleitung; daraus ergibt sich eine Kammerfrequenz von etwa 150/min.",
        },
        source: "litfl-flutter",
      },
    ],
    drawing: {
      en: "Drawn with 4:1 conduction (75 bpm) so the sawtooth stays visible between complexes; at 2:1 every second flutter wave hides in the QRS or T wave.",
      de: "Mit 4:1-Überleitung gezeichnet (75/min), damit das Sägezahnmuster zwischen den Komplexen sichtbar bleibt; bei 2:1 verbirgt sich jede zweite Flatterwelle im QRS oder in der T-Welle.",
    },
  },
  {
    id: "first-degree-av-block",
    name: { en: "First-degree AV block", de: "AV-Block I. Grades" },
    category: "conduction",
    ...strip("II", normalLead("II")),
    timeline: sinusTimeline(70, 0.28, STRIP_SECONDS),
    summary: {
      en: "Every P wave is conducted, but slowly: the PR interval is long and constant.",
      de: "Jede P-Welle wird übergeleitet, aber verzögert: Die PQ-Zeit ist verlängert und konstant.",
    },
    features: [
      {
        text: {
          en: "PR interval longer than 200 ms (five small squares).",
          de: "PQ-Zeit länger als 200 ms (fünf kleine Kästchen).",
        },
        source: "litfl-first-degree",
      },
      {
        text: {
          en: "No dropped beats: every P wave is followed by a QRS.",
          de: "Keine Ausfälle: Auf jede P-Welle folgt ein QRS-Komplex.",
        },
        source: "litfl-first-degree",
      },
    ],
    drawing: { en: "Drawn with PR 280 ms.", de: "Gezeichnet mit PQ 280 ms." },
  },
  {
    id: "mobitz-i",
    name: {
      en: "Second-degree AV block, Mobitz I (Wenckebach)",
      de: "AV-Block II. Grades, Typ Mobitz I (Wenckebach)",
    },
    category: "conduction",
    ...strip("II", normalLead("II")),
    timeline: groupedTimeline(80, [0.16, 0.26, 0.32, null], STRIP_SECONDS),
    summary: {
      en: "The PR interval lengthens beat by beat until a P wave is not conducted; then the cycle restarts.",
      de: "Die PQ-Zeit verlängert sich von Schlag zu Schlag, bis eine P-Welle nicht übergeleitet wird; dann beginnt der Zyklus neu.",
    },
    features: [
      {
        text: {
          en: "Progressive PR prolongation ending in a non-conducted P wave.",
          de: "Zunehmende Verlängerung der PQ-Zeit bis zu einer nicht übergeleiteten P-Welle.",
        },
        source: "litfl-second-degree",
      },
      {
        text: {
          en: "The PR is longest just before the dropped beat and shortest just after it.",
          de: "Die PQ-Zeit ist unmittelbar vor dem Ausfall am längsten und unmittelbar danach am kürzesten.",
        },
        source: "litfl-second-degree",
      },
    ],
    drawing: {
      en: "Drawn as 4:3 Wenckebach: PR 160, 260 and 320 ms, then a dropped beat.",
      de: "Als 4:3-Wenckebach gezeichnet: PQ 160, 260 und 320 ms, dann ein Ausfall.",
    },
  },
  {
    id: "mobitz-ii",
    name: {
      en: "Second-degree AV block, Mobitz II",
      de: "AV-Block II. Grades, Typ Mobitz II",
    },
    category: "conduction",
    ...strip("II", normalLead("II")),
    timeline: groupedTimeline(80, [0.18, 0.18, 0.18, null], STRIP_SECONDS),
    summary: {
      en: "P waves are intermittently not conducted, without any warning lengthening of the PR interval.",
      de: "P-Wellen werden intermittierend nicht übergeleitet, ohne vorherige Verlängerung der PQ-Zeit.",
    },
    features: [
      {
        text: {
          en: "Intermittent non-conducted P waves without progressive PR prolongation.",
          de: "Intermittierend nicht übergeleitete P-Wellen ohne zunehmende PQ-Verlängerung.",
        },
        source: "litfl-second-degree",
      },
      {
        text: {
          en: "The PR interval of the conducted beats stays constant, and the P waves march through at a constant rate.",
          de: "Die PQ-Zeit der übergeleiteten Schläge bleibt konstant, und die P-Wellen laufen in konstanter Frequenz durch.",
        },
        source: "litfl-second-degree",
      },
      {
        text: {
          en: "The RR interval around a dropped beat is an exact multiple of the preceding RR interval.",
          de: "Das RR-Intervall um einen Ausfall ist ein genaues Vielfaches des vorangehenden RR-Intervalls.",
        },
        source: "litfl-second-degree",
      },
      {
        text: {
          en: "Carries a higher risk of progressing to complete heart block than Mobitz I.",
          de: "Geht häufiger als Mobitz I in einen totalen AV-Block über.",
        },
        verify: true,
      },
    ],
    drawing: {
      en: "Drawn as 4:3 block with a constant PR of 180 ms.",
      de: "Als 4:3-Block mit konstanter PQ-Zeit von 180 ms gezeichnet.",
    },
  },
  {
    id: "third-degree-av-block",
    name: {
      en: "Third-degree (complete) AV block",
      de: "AV-Block III. Grades (totaler AV-Block)",
    },
    category: "conduction",
    ...strip("II", normalLead("II")),
    timeline: dissociatedTimeline(90, 40, "supraventricular", STRIP_SECONDS),
    summary: {
      en: "No atrial impulse reaches the ventricles: atria and ventricles beat independently.",
      de: "Kein Vorhofimpuls erreicht die Kammern: Vorhöfe und Kammern schlagen unabhängig voneinander.",
    },
    features: [
      {
        text: {
          en: "Complete AV dissociation: independent atrial and ventricular rates, so the PR interval varies at random.",
          de: "Vollständige AV-Dissoziation: unabhängige Vorhof- und Kammerfrequenz, die PQ-Zeit wechselt daher regellos.",
        },
        source: "litfl-chb",
      },
      {
        text: {
          en: "Severe bradycardia; the rhythm is kept up by a junctional or ventricular escape rhythm.",
          de: "Ausgeprägte Bradykardie; ein junktionaler oder ventrikulärer Ersatzrhythmus hält die Kammeraktion aufrecht.",
        },
        source: "litfl-chb",
      },
    ],
    drawing: {
      en: "Atria at 90 per minute, a narrow (junctional) escape rhythm at 40 bpm.",
      de: "Vorhöfe mit 90/min, schmaler (junktionaler) Ersatzrhythmus mit 40/min.",
    },
  },
  {
    id: "anterior-stemi",
    name: { en: "Anterior STEMI", de: "Vorderwand-STEMI" },
    category: "ischaemia",
    display: { kind: "twelve-lead" },
    leads: twelveLeads({
      V1: { st: 0.2, t: 0.3 },
      V2: { st: 0.35, t: 0.7 },
      V3: { st: 0.35, t: 0.7 },
      V4: { st: 0.25, t: 0.6 },
      III: { st: -0.1 },
      aVF: { st: -0.08 },
    }),
    timeline: sinusTimeline(80, 0.16, STRIP_SECONDS),
    summary: {
      en: "ST elevation in the anterior chest leads, usually from occlusion of the left anterior descending artery.",
      de: "ST-Hebung in den vorderen Brustwandableitungen, meist durch Verschluss des Ramus interventricularis anterior (RIVA/LAD).",
    },
    features: [
      {
        text: {
          en: "New ST elevation at the J point in 2 contiguous leads: ≥ 1 mm in leads other than V2–V3.",
          de: "Neue ST-Hebung am J-Punkt in 2 benachbarten Ableitungen: ≥ 1 mm außerhalb von V2–V3.",
        },
        source: "udmi-2018",
      },
      {
        text: {
          en: "In V2–V3: ≥ 2 mm in men aged 40 or over, ≥ 2.5 mm in men under 40, ≥ 1.5 mm in women of any age.",
          de: "In V2–V3: ≥ 2 mm bei Männern ab 40 Jahren, ≥ 2,5 mm bei Männern unter 40, ≥ 1,5 mm bei Frauen jeden Alters.",
        },
        source: "udmi-2018",
      },
      {
        text: {
          en: "Territories: septal V1–V2, anterior V2–V5, anteroseptal V1–V4.",
          de: "Lokalisation: septal V1–V2, anterior V2–V5, anteroseptal V1–V4.",
        },
        source: "litfl-anterior",
      },
      {
        text: {
          en: "Usually caused by occlusion of the left anterior descending artery (LAD).",
          de: "Meist durch Verschluss des RIVA (LAD) verursacht.",
        },
        source: "litfl-anterior",
      },
      {
        text: {
          en: "Reciprocal ST depression in the inferior leads (mainly III and aVF); it may be small or absent.",
          de: "Spiegelbildliche ST-Senkung in den inferioren Ableitungen (vor allem III und aVF); sie kann gering sein oder fehlen.",
        },
        source: "litfl-anterior",
      },
    ],
    drawing: {
      en: "ST elevation 2–3.5 mm in V1–V4 (V2–V3 at 3.5 mm, above every threshold), reciprocal depression in III and aVF.",
      de: "ST-Hebung 2–3,5 mm in V1–V4 (V2–V3 mit 3,5 mm über jedem Grenzwert), spiegelbildliche Senkung in III und aVF.",
    },
  },
  {
    id: "inferior-stemi",
    name: { en: "Inferior STEMI", de: "Hinterwand-STEMI (inferior)" },
    category: "ischaemia",
    display: { kind: "twelve-lead" },
    leads: twelveLeads({
      II: { st: 0.2, t: 0.45 },
      III: { st: 0.3, t: 0.4 },
      aVF: { st: 0.25, t: 0.4 },
      aVL: { st: -0.15, t: -0.1 },
      I: { st: -0.05 },
    }),
    timeline: sinusTimeline(70, 0.16, STRIP_SECONDS),
    summary: {
      en: "ST elevation in II, III and aVF, most often from right coronary artery occlusion.",
      de: "ST-Hebung in II, III und aVF, am häufigsten durch Verschluss der rechten Koronararterie.",
    },
    features: [
      {
        text: {
          en: "ST elevation in II, III and aVF.",
          de: "ST-Hebung in II, III und aVF.",
        },
        source: "litfl-inferior",
      },
      {
        text: {
          en: "Reciprocal ST depression in aVL.",
          de: "Spiegelbildliche ST-Senkung in aVL.",
        },
        source: "litfl-inferior",
      },
      {
        text: {
          en: "Culprit: dominant right coronary artery in about 80 %, dominant left circumflex in about 18 %.",
          de: "Verschlossenes Gefäß: dominante rechte Koronararterie in etwa 80 %, dominanter Ramus circumflexus in etwa 18 %.",
        },
        source: "litfl-inferior",
      },
      {
        text: {
          en: "ST elevation counts at ≥ 1 mm in 2 contiguous leads outside V2–V3.",
          de: "Eine ST-Hebung zählt ab ≥ 1 mm in 2 benachbarten Ableitungen außerhalb von V2–V3.",
        },
        source: "udmi-2018",
      },
    ],
    drawing: {
      en: "ST elevation 2–3 mm in II, III, aVF (largest in III), reciprocal depression in aVL.",
      de: "ST-Hebung 2–3 mm in II, III, aVF (am stärksten in III), spiegelbildliche Senkung in aVL.",
    },
  },
  {
    id: "lateral-stemi",
    name: { en: "Lateral STEMI", de: "Seitenwand-STEMI (lateral)" },
    category: "ischaemia",
    display: { kind: "twelve-lead" },
    leads: twelveLeads({
      I: { st: 0.15, t: 0.35 },
      aVL: { st: 0.2, t: 0.3 },
      V5: { st: 0.15, t: 0.5 },
      V6: { st: 0.15, t: 0.4 },
      III: { st: -0.15, t: -0.05 },
      aVF: { st: -0.08 },
    }),
    timeline: sinusTimeline(85, 0.16, STRIP_SECONDS),
    summary: {
      en: "ST elevation in the lateral leads I, aVL, V5 and V6.",
      de: "ST-Hebung in den lateralen Ableitungen I, aVL, V5 und V6.",
    },
    features: [
      {
        text: {
          en: "ST elevation in I, aVL, V5 and V6.",
          de: "ST-Hebung in I, aVL, V5 und V6.",
        },
        source: "litfl-lateral",
      },
      {
        text: {
          en: "The lateral wall is supplied by branches of the LAD and the left circumflex; isolated lateral infarcts often come from smaller branches such as the first diagonal (D1) or an obtuse marginal (OM).",
          de: "Die Seitenwand wird von Ästen des RIVA (LAD) und des Ramus circumflexus versorgt; isolierte Seitenwandinfarkte entstehen oft durch kleinere Äste wie den ersten Diagonalast (D1) oder einen Marginalast (OM).",
        },
        source: "litfl-lateral",
      },
      {
        text: {
          en: "Reciprocal ST depression in the inferior leads (III and aVF).",
          de: "Spiegelbildliche ST-Senkung in den inferioren Ableitungen (III und aVF).",
        },
        source: "litfl-lateral",
      },
    ],
    drawing: {
      en: "ST elevation 1.5–2 mm in I, aVL, V5, V6, reciprocal depression in III and aVF.",
      de: "ST-Hebung 1,5–2 mm in I, aVL, V5, V6, spiegelbildliche Senkung in III und aVF.",
    },
  },
  {
    id: "wpw",
    name: {
      en: "Wolff–Parkinson–White pattern (pre-excitation)",
      de: "WPW-Muster (Präexzitation)",
    },
    category: "conduction",
    ...strip("II", {
      p: { amp: 0.15, width: 0.022 },
      complex: {
        qrs: [
          { at: 0.03, width: 0.02, amp: 0.35 },
          { at: 0.075, width: 0.012, amp: 1.1 },
          { at: 0.1, width: 0.01, amp: -0.15 },
        ],
        qrsDuration: 0.13,
        st: -0.04,
        t: { at: 0.32, width: 0.05, amp: -0.15 },
      },
    }),
    timeline: sinusTimeline(75, 0.1, STRIP_SECONDS),
    summary: {
      en: "An accessory pathway activates part of the ventricle early, before the AV node conducts.",
      de: "Eine akzessorische Leitungsbahn erregt einen Teil der Kammer vorzeitig, noch bevor der AV-Knoten überleitet.",
    },
    features: [
      {
        text: { en: "PR interval shorter than 120 ms.", de: "PQ-Zeit kürzer als 120 ms." },
        source: "litfl-wpw",
      },
      {
        text: {
          en: "Delta wave: a slurred, slow rise at the start of the QRS.",
          de: "Delta-Welle: träger, verschliffener Anstieg am Beginn des QRS-Komplexes.",
        },
        source: "litfl-wpw",
      },
      {
        text: { en: "QRS longer than 110 ms.", de: "QRS-Dauer über 110 ms." },
        source: "litfl-wpw",
      },
      {
        text: {
          en: "Discordant ST and T changes (opposite to the main QRS deflection).",
          de: "Diskordante ST- und T-Veränderungen (entgegengesetzt zur Hauptausschlagsrichtung des QRS).",
        },
        source: "litfl-wpw",
      },
    ],
    drawing: {
      en: "PR 100 ms to the start of the delta wave, QRS 130 ms.",
      de: "PQ 100 ms bis zum Beginn der Delta-Welle, QRS 130 ms.",
    },
  },
  {
    id: "hyperkalaemia",
    name: { en: "Hyperkalaemia", de: "Hyperkaliämie" },
    category: "electrolytes-qt",
    ...strip(
      "II",
      normalLead("II", {
        p: 0.05,
        pWidth: 0.035,
        r: 1.0,
        s: -0.3,
        qrs: 0.12,
        t: 0.95,
        tAt: 0.26,
        tWidth: 0.028,
      }),
    ),
    timeline: sinusTimeline(62, 0.24, STRIP_SECONDS),
    summary: {
      en: "Raised potassium changes repolarisation first, then conduction.",
      de: "Ein erhöhtes Kalium verändert zuerst die Repolarisation, dann die Erregungsleitung.",
    },
    features: [
      {
        text: {
          en: "The earliest sign is an increase in T wave amplitude.",
          de: "Frühestes Zeichen ist eine Zunahme der T-Wellen-Amplitude.",
        },
        source: "litfl-hyperk",
      },
      {
        text: {
          en: "Changes generally appear from about 6.0 mmol/L: peaked T waves, P wave widening and flattening, PR prolongation, QRS widening, bradyarrhythmias.",
          de: "Veränderungen treten meist ab etwa 6,0 mmol/l auf: spitze T-Wellen, verbreiterte und abgeflachte P-Wellen, verlängerte PQ-Zeit, verbreiterter QRS-Komplex, Bradyarrhythmien.",
        },
        source: "litfl-hyperk",
      },
      {
        text: {
          en: "Above about 9.0 mmol/L: sine wave appearance, ventricular fibrillation, wide-complex PEA or asystole.",
          de: "Über etwa 9,0 mmol/l: Sinuswellenmuster, Kammerflimmern, PEA mit breiten Komplexen oder Asystolie.",
        },
        source: "litfl-hyperk",
      },
    ],
    drawing: {
      en: "Tall narrow T waves, flat wide P waves, PR 240 ms, QRS 120 ms.",
      de: "Hohe, schmale T-Wellen, flache breite P-Wellen, PQ 240 ms, QRS 120 ms.",
    },
  },
  {
    id: "hypokalaemia",
    name: { en: "Hypokalaemia", de: "Hypokaliämie" },
    category: "electrolytes-qt",
    ...strip("V2", normalLead("V2", { t: 0.12, st: -0.06, u: 0.25 })),
    timeline: sinusTimeline(68, 0.16, STRIP_SECONDS),
    summary: {
      en: "Low potassium flattens the T wave and makes U waves prominent.",
      de: "Ein niedriges Kalium flacht die T-Welle ab und lässt U-Wellen hervortreten.",
    },
    features: [
      {
        text: {
          en: "Defined as serum potassium below 3.5 mmol/L; ECG changes are usually absent until about 2.5–2.9 mmol/L.",
          de: "Definiert als Serumkalium unter 3,5 mmol/l; EKG-Veränderungen fehlen meist bis etwa 2,5–2,9 mmol/l.",
        },
        source: "litfl-hypok",
      },
      {
        text: {
          en: "The earliest sign is a decrease in T wave amplitude.",
          de: "Frühestes Zeichen ist eine Abnahme der T-Wellen-Amplitude.",
        },
        source: "litfl-hypok",
      },
      {
        text: {
          en: "Widespread ST depression and T wave flattening or inversion.",
          de: "Ausgedehnte ST-Senkung und abgeflachte oder negative T-Wellen.",
        },
        source: "litfl-hypok",
      },
      {
        text: {
          en: "Prominent U waves, best seen in V2–V3; T and U can fuse into an apparently long QT (really a long QU).",
          de: "Prominente U-Wellen, am besten in V2–V3 sichtbar; T und U können zu einer scheinbar langen QT-Zeit verschmelzen (eigentlich QU-Zeit).",
        },
        source: "litfl-hypok",
      },
    ],
    drawing: {
      en: "Lead V2: flat T wave, slight ST depression, U wave taller than the T wave.",
      de: "Ableitung V2: flache T-Welle, leichte ST-Senkung, U-Welle höher als die T-Welle.",
    },
  },
  {
    id: "lbbb",
    name: { en: "Left bundle branch block", de: "Linksschenkelblock" },
    category: "conduction",
    display: { kind: "twelve-lead" },
    leads: lbbbLeads(),
    timeline: sinusTimeline(72, 0.16, STRIP_SECONDS),
    summary: {
      en: "The left ventricle is activated late, through the muscle rather than the conduction system.",
      de: "Die linke Kammer wird verspätet über das Myokard statt über das Erregungsleitungssystem erregt.",
    },
    features: [
      {
        text: { en: "QRS duration ≥ 120 ms.", de: "QRS-Dauer ≥ 120 ms." },
        source: "litfl-lbbb",
      },
      {
        text: { en: "Dominant S wave in V1.", de: "Dominante S-Zacke in V1." },
        source: "litfl-lbbb",
      },
      {
        text: {
          en: "Broad monophasic R wave in the lateral leads (I, aVL, V5–V6), without Q waves.",
          de: "Breite monophasische R-Zacke in den lateralen Ableitungen (I, aVL, V5–V6), ohne Q-Zacken.",
        },
        source: "litfl-lbbb",
      },
      {
        text: {
          en: "R wave peak time over 60 ms in V5–V6.",
          de: "R-Gipfelzeit über 60 ms in V5–V6.",
        },
        source: "litfl-lbbb",
      },
      {
        text: {
          en: "ST and T go opposite to the main QRS deflection (appropriate discordance).",
          de: "ST-Strecke und T-Welle verlaufen entgegengesetzt zur Hauptausschlagsrichtung des QRS (adäquate Diskordanz).",
        },
        source: "litfl-lbbb",
      },
    ],
    drawing: {
      en: "QRS 140 ms; notched broad R in I, aVL, V5, V6; deep broad S in V1–V3.",
      de: "QRS 140 ms; gekerbte breite R-Zacke in I, aVL, V5, V6; tiefe breite S-Zacke in V1–V3.",
    },
  },
  {
    id: "rbbb",
    name: { en: "Right bundle branch block", de: "Rechtsschenkelblock" },
    category: "conduction",
    display: { kind: "twelve-lead" },
    leads: rbbbLeads(),
    timeline: sinusTimeline(72, 0.16, STRIP_SECONDS),
    summary: {
      en: "The right ventricle is activated late, after the left.",
      de: "Die rechte Kammer wird verspätet, nach der linken, erregt.",
    },
    features: [
      {
        text: { en: "QRS duration over 120 ms.", de: "QRS-Dauer über 120 ms." },
        source: "litfl-rbbb",
      },
      {
        text: {
          en: "RSR′ pattern in V1–V3 (M-shaped QRS).",
          de: "RSR′-Muster in V1–V3 (M-förmiger QRS-Komplex).",
        },
        source: "litfl-rbbb",
      },
      {
        text: {
          en: "Wide, slurred S wave in the lateral leads (I, aVL, V5–V6).",
          de: "Breite, verschliffene S-Zacke in den lateralen Ableitungen (I, aVL, V5–V6).",
        },
        source: "litfl-rbbb",
      },
    ],
    drawing: {
      en: "QRS 130 ms; rSR′ in V1–V3 with T inversion; slurred S in I, aVL, V5, V6.",
      de: "QRS 130 ms; rSR′ in V1–V3 mit negativer T-Welle; verschliffene S-Zacke in I, aVL, V5, V6.",
    },
  },
  {
    id: "long-qt",
    name: { en: "Prolonged QT interval", de: "Verlängerte QT-Zeit" },
    category: "electrolytes-qt",
    ...strip("II", normalLead("II", { tAt: 0.42, tWidth: 0.056 })),
    timeline: sinusTimeline(60, 0.16, STRIP_SECONDS),
    summary: {
      en: "Repolarisation takes too long: the T wave ends late.",
      de: "Die Repolarisation dauert zu lange: Die T-Welle endet spät.",
    },
    features: [
      {
        text: {
          en: "QTc is prolonged above 440 ms in men and above 460 ms in women.",
          de: "Die QTc gilt als verlängert über 440 ms bei Männern und über 460 ms bei Frauen.",
        },
        source: "litfl-qt",
      },
      {
        text: {
          en: "QTc above 500 ms is associated with an increased risk of torsades de pointes.",
          de: "Eine QTc über 500 ms ist mit einem erhöhten Risiko für Torsade-de-pointes verbunden.",
        },
        source: "litfl-qt",
      },
      {
        text: {
          en: "Bazett: QTc = QT / √RR, with RR in seconds.",
          de: "Bazett: QTc = QT / √RR, mit RR in Sekunden.",
        },
        source: "litfl-qt",
      },
      {
        text: {
          en: "Rule of thumb: a normal QT is less than half the preceding RR interval.",
          de: "Faustregel: Eine normale QT-Zeit ist kürzer als die Hälfte des vorangehenden RR-Intervalls.",
        },
        source: "litfl-qt",
      },
    ],
    drawing: {
      en: "At 60 bpm (RR 1.0 s) the QT is about 560 ms, so QTc ≈ 560 ms.",
      de: "Bei 60/min (RR 1,0 s) beträgt die QT-Zeit etwa 560 ms, also QTc ≈ 560 ms.",
    },
  },
  {
    id: "ventricular-tachycardia",
    name: {
      en: "Ventricular tachycardia (monomorphic)",
      de: "Ventrikuläre Tachykardie (monomorph)",
    },
    category: "rhythm",
    ...strip("II", {
      p: { amp: 0.12, width: 0.022 },
      complex: broadComplex(1.4, -0.45),
      ventricular: broadComplex(1.4, -0.45),
    }),
    timeline: ventricularTachycardiaTimeline(170, 75, STRIP_SECONDS),
    summary: {
      en: "A broad-complex tachycardia arising in the ventricles.",
      de: "Eine Breitkomplextachykardie mit Ursprung in den Kammern.",
    },
    features: [
      {
        text: {
          en: "Regular broad-complex tachycardia.",
          de: "Regelmäßige Breitkomplextachykardie.",
        },
        source: "litfl-vt",
      },
      {
        text: {
          en: "Very broad complexes (> 160 ms) suggest VT.",
          de: "Sehr breite Komplexe (> 160 ms) sprechen für eine VT.",
        },
        source: "litfl-vt",
      },
      {
        text: {
          en: "AV dissociation (P waves and QRS complexes at different rates) suggests VT; fusion beats can occur.",
          de: "AV-Dissoziation (P-Wellen und QRS-Komplexe mit unterschiedlicher Frequenz) spricht für eine VT; Fusionsschläge sind möglich.",
        },
        source: "litfl-vt",
      },
      {
        text: {
          en: "Non-sustained VT: three or more consecutive ventricular complexes that stop by themselves within 30 seconds.",
          de: "Nicht anhaltende VT: drei oder mehr aufeinanderfolgende Kammerkomplexe, die innerhalb von 30 Sekunden spontan enden.",
        },
        source: "litfl-vt",
      },
    ],
    drawing: {
      en: "170 bpm, QRS 180 ms, dissociated P waves at 75 per minute partly hidden in the complexes.",
      de: "170/min, QRS 180 ms, dissoziierte P-Wellen mit 75/min, teils in den Komplexen verborgen.",
    },
  },
  {
    id: "ventricular-fibrillation",
    name: { en: "Ventricular fibrillation", de: "Kammerflimmern" },
    category: "rhythm",
    ...strip("II", normalLead("II")),
    timeline: ventricularFibrillationTimeline(STRIP_SECONDS, 11),
    summary: {
      en: "Disorganised ventricular electrical activity with no effective contraction.",
      de: "Ungeordnete elektrische Kammeraktivität ohne wirksame Kontraktion.",
    },
    features: [
      {
        text: {
          en: "Chaotic irregular deflections of varying amplitude.",
          de: "Chaotische, unregelmäßige Ausschläge wechselnder Amplitude.",
        },
        source: "litfl-vf",
      },
      {
        text: {
          en: "No identifiable P waves, QRS complexes or T waves.",
          de: "Keine erkennbaren P-Wellen, QRS-Komplexe oder T-Wellen.",
        },
        source: "litfl-vf",
      },
      {
        text: {
          en: "Rate 150 to 500 per minute; amplitude falls with time (coarse VF becomes fine VF).",
          de: "Frequenz 150 bis 500/min; die Amplitude nimmt mit der Zeit ab (grobes wird zu feinem Kammerflimmern).",
        },
        source: "litfl-vf",
      },
    ],
    drawing: {
      en: "Coarse VF at 180–360 deflections per minute.",
      de: "Grobes Kammerflimmern mit 180–360 Ausschlägen pro Minute.",
    },
  },
];

export function patternById(id: string): EcgPattern | undefined {
  return ECG_PATTERNS.find((pattern) => pattern.id === id);
}

/** The lead shapes a pattern draws, in display order. */
export function leadsOf(pattern: EcgPattern): LeadName[] {
  return Object.keys(pattern.leads) as LeadName[];
}
