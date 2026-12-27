/*
 * The references the ECG explanations were written from. Each was read on
 * the date given; statements that no listed source supports are marked
 * `verify` and shown with [VERIFY] in the app.
 */

export interface Source {
  title: string;
  authors: string;
  publisher: string;
  url: string;
  /** When the page was read for this module. */
  checked: string;
}

const LITFL = "Life in the Fast Lane (LITFL) ECG Library";
const CHECKED = "2026-12-27";

export const SOURCES = {
  "litfl-nsr": {
    title: "Normal Sinus Rhythm",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/normal-sinus-rhythm-ecg-library/",
    checked: CHECKED,
  },
  "litfl-sinus-brady": {
    title: "Sinus Bradycardia",
    authors: "Ed Burns",
    publisher: LITFL,
    url: "https://litfl.com/sinus-bradycardia-ecg-library/",
    checked: CHECKED,
  },
  "litfl-sinus-tachy": {
    title: "Sinus Tachycardia",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/sinus-tachycardia-ecg-library/",
    checked: CHECKED,
  },
  "litfl-pr": {
    title: "PR Interval",
    authors: "Mike Cadogan",
    publisher: LITFL,
    url: "https://litfl.com/pr-interval-ecg-library/",
    checked: CHECKED,
  },
  "litfl-first-degree": {
    title: "First Degree Heart Block",
    authors: "John Larkin, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/first-degree-heart-block-ecg-library/",
    checked: CHECKED,
  },
  "litfl-second-degree": {
    title: "Second-degree Atrioventricular block",
    authors: "Mike Cadogan",
    publisher: LITFL,
    url: "https://litfl.com/second-degree-atrioventricular-block/",
    checked: CHECKED,
  },
  "litfl-chb": {
    title: "AV block: 3rd degree (complete heart block)",
    authors: "John Larkin, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/av-block-3rd-degree-complete-heart-block/",
    checked: CHECKED,
  },
  "litfl-af": {
    title: "Atrial Fibrillation",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/atrial-fibrillation-ecg-library/",
    checked: CHECKED,
  },
  "litfl-flutter": {
    title: "Atrial Flutter",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/atrial-flutter-ecg-library/",
    checked: CHECKED,
  },
  "udmi-2018": {
    title:
      "Fourth Universal Definition of Myocardial Infarction (2018), ECG criteria as tabulated in PMC8665024, Table 1",
    authors: "Thygesen K, et al. (table adapted by the PMC article)",
    publisher: "PubMed Central",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8665024/table/T1",
    checked: CHECKED,
  },
  "litfl-anterior": {
    title: "Anterior Myocardial Infarction",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/anterior-myocardial-infarction-ecg-library/",
    checked: CHECKED,
  },
  "litfl-inferior": {
    title: "Inferior STEMI",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/inferior-stemi-ecg-library/",
    checked: CHECKED,
  },
  "litfl-lateral": {
    title: "Lateral STEMI",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/lateral-stemi-ecg-library/",
    checked: CHECKED,
  },
  "litfl-wpw": {
    title: "Pre-excitation syndromes",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/pre-excitation-syndromes-ecg-library/",
    checked: CHECKED,
  },
  "litfl-hyperk": {
    title: "Hyperkalaemia",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/hyperkalaemia-ecg-library/",
    checked: CHECKED,
  },
  "litfl-hypok": {
    title: "Hypokalaemia",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/hypokalaemia-ecg-library/",
    checked: CHECKED,
  },
  "litfl-lbbb": {
    title: "Left Bundle Branch Block (LBBB)",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/left-bundle-branch-block-lbbb-ecg-library/",
    checked: CHECKED,
  },
  "litfl-rbbb": {
    title: "Right Bundle Branch Block (RBBB)",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/right-bundle-branch-block-rbbb-ecg-library/",
    checked: CHECKED,
  },
  "litfl-qt": {
    title: "QT Interval",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/qt-interval-ecg-library/",
    checked: CHECKED,
  },
  "litfl-vt": {
    title: "Ventricular Tachycardia – Monomorphic VT",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/ventricular-tachycardia-monomorphic-ecg-library/",
    checked: CHECKED,
  },
  "litfl-vf": {
    title: "Ventricular Fibrillation (VF)",
    authors: "Ed Burns, Robert Buttner",
    publisher: LITFL,
    url: "https://litfl.com/ventricular-fibrillation-vf-ecg-library/",
    checked: CHECKED,
  },
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;
