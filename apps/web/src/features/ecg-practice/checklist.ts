import type { Statement } from "./patterns";

/*
 * A systematic way to read any ECG, step by step. Provenance as in
 * patterns.ts: written by Claude from the listed sources; German is Claude's
 * own translation.
 */

export interface ChecklistStep {
  id: string;
  title: { en: string; de: string };
  points: readonly Statement[];
}

export const READING_CHECKLIST: readonly ChecklistStep[] = [
  {
    id: "rate",
    title: { en: "Rate", de: "Frequenz" },
    points: [
      {
        text: {
          en: "On a 10-second strip: number of QRS complexes × 6. Regular rhythm: 300 ÷ large squares between two R waves (at 25 mm/s one large square is 0.2 s).",
          de: "Auf einem 10-Sekunden-Streifen: Anzahl der QRS-Komplexe × 6. Bei regelmäßigem Rhythmus: 300 ÷ große Kästchen zwischen zwei R-Zacken (bei 25 mm/s entspricht ein großes Kästchen 0,2 s).",
        },
      },
      {
        text: {
          en: "Adults: below 60 bpm is bradycardia, above 100 bpm tachycardia.",
          de: "Erwachsene: unter 60/min Bradykardie, über 100/min Tachykardie.",
        },
        source: "litfl-nsr",
      },
    ],
  },
  {
    id: "rhythm",
    title: { en: "Rhythm", de: "Rhythmus" },
    points: [
      {
        text: {
          en: "Regular, regularly irregular (grouped beats, dropped beats) or irregularly irregular (think atrial fibrillation).",
          de: "Regelmäßig, regelmäßig unregelmäßig (Gruppierung, Ausfälle) oder absolut unregelmäßig (an Vorhofflimmern denken).",
        },
        source: "litfl-af",
      },
    ],
  },
  {
    id: "p-waves",
    title: { en: "P waves", de: "P-Wellen" },
    points: [
      {
        text: {
          en: "Present? Upright in I and II? One before every QRS, and every one followed by a QRS?",
          de: "Vorhanden? Positiv in I und II? Vor jedem QRS eine, und auf jede ein QRS?",
        },
        source: "litfl-nsr",
      },
      {
        text: {
          en: "No P waves, or flutter or fibrillatory waves instead, point to an atrial arrhythmia.",
          de: "Fehlende P-Wellen oder stattdessen Flatter- bzw. Flimmerwellen deuten auf eine Vorhofrhythmusstörung.",
        },
        source: "litfl-flutter",
      },
    ],
  },
  {
    id: "pr",
    title: { en: "PR interval", de: "PQ-Zeit" },
    points: [
      {
        text: {
          en: "Normal 120–200 ms (3–5 small squares). Longer: first-degree AV block. Changing from beat to beat: look for second- or third-degree block.",
          de: "Normal 120–200 ms (3–5 kleine Kästchen). Länger: AV-Block I. Grades. Wechselnd von Schlag zu Schlag: nach AV-Block II. oder III. Grades suchen.",
        },
        source: "litfl-pr",
      },
      {
        text: {
          en: "Shorter than 120 ms with a delta wave: pre-excitation (WPW).",
          de: "Kürzer als 120 ms mit Delta-Welle: Präexzitation (WPW).",
        },
        source: "litfl-wpw",
      },
    ],
  },
  {
    id: "qrs",
    title: { en: "QRS complex", de: "QRS-Komplex" },
    points: [
      {
        text: {
          en: "Normally narrower than 100 ms. At 120 ms or more look at V1 and V6: RSR′ in V1 suggests RBBB, a dominant S in V1 with broad R in V6 suggests LBBB.",
          de: "Normal schmaler als 100 ms. Ab 120 ms V1 und V6 betrachten: RSR′ in V1 spricht für RSB, dominante S-Zacke in V1 mit breiter R-Zacke in V6 für LSB.",
        },
        source: "litfl-lbbb",
      },
    ],
  },
  {
    id: "axis",
    title: { en: "Axis", de: "Lagetyp / Achse" },
    points: [
      {
        text: {
          en: "Use leads I and aVF: both mainly positive means a normal axis; a normal axis lies roughly between −30° and +90°.",
          de: "Ableitungen I und aVF nutzen: beide überwiegend positiv bedeutet normale Achse; die normale Achse liegt etwa zwischen −30° und +90°.",
        },
        verify: true,
      },
    ],
  },
  {
    id: "st",
    title: { en: "ST segment", de: "ST-Strecke" },
    points: [
      {
        text: {
          en: "ST elevation at the J point in 2 contiguous leads: ≥ 1 mm outside V2–V3; in V2–V3 ≥ 2 mm (men ≥ 40), ≥ 2.5 mm (men < 40), ≥ 1.5 mm (women).",
          de: "ST-Hebung am J-Punkt in 2 benachbarten Ableitungen: ≥ 1 mm außerhalb von V2–V3; in V2–V3 ≥ 2 mm (Männer ≥ 40), ≥ 2,5 mm (Männer < 40), ≥ 1,5 mm (Frauen).",
        },
        source: "udmi-2018",
      },
      {
        text: {
          en: "New horizontal or downsloping ST depression ≥ 0.5 mm in 2 contiguous leads suggests ischaemia; look for reciprocal change opposite an elevation.",
          de: "Neue horizontale oder deszendierende ST-Senkung ≥ 0,5 mm in 2 benachbarten Ableitungen spricht für Ischämie; bei einer Hebung nach spiegelbildlichen Veränderungen suchen.",
        },
        source: "udmi-2018",
      },
    ],
  },
  {
    id: "t-waves",
    title: { en: "T waves (and U waves)", de: "T-Wellen (und U-Wellen)" },
    points: [
      {
        text: {
          en: "Tall, peaked T waves: think hyperkalaemia. Flat T waves with prominent U waves: think hypokalaemia.",
          de: "Hohe, spitze T-Wellen: an Hyperkaliämie denken. Flache T-Wellen mit prominenten U-Wellen: an Hypokaliämie denken.",
        },
        source: "litfl-hyperk",
      },
      {
        text: {
          en: "T inversion > 1 mm in 2 contiguous leads with prominent R waves suggests ischaemia.",
          de: "T-Negativierung > 1 mm in 2 benachbarten Ableitungen mit prominenter R-Zacke spricht für Ischämie.",
        },
        source: "udmi-2018",
      },
    ],
  },
  {
    id: "qt",
    title: { en: "QT interval", de: "QT-Zeit" },
    points: [
      {
        text: {
          en: "Correct for rate (Bazett: QT / √RR). Prolonged above 440 ms in men, 460 ms in women; above 500 ms raises the risk of torsades de pointes.",
          de: "Frequenzkorrigieren (Bazett: QT / √RR). Verlängert über 440 ms bei Männern, 460 ms bei Frauen; über 500 ms steigt das Risiko für Torsade-de-pointes.",
        },
        source: "litfl-qt",
      },
    ],
  },
];
