/*
 * Where the clinical reference's data comes from. Every lab value and every
 * shipped glossary term names one of these sources; nothing in the reference
 * is written from memory. The date is when the source was read and checked
 * against the data here.
 */

export interface ReferenceSource {
  id: "nbme-lab-values" | "uol-vocabulary-de-en";
  title: string;
  publisher: string;
  /** The version the source itself states, if any. */
  edition: string | null;
  url: string;
  checkedOn: string;
}

export const SOURCES = {
  "nbme-lab-values": {
    id: "nbme-lab-values",
    title: "Laboratory Values (reference sheet used in USMLE examinations)",
    publisher: "National Board of Medical Examiners (NBME)",
    edition: "Undated sheet, filed under 2024-12 on nbme.org",
    url: "https://nbme.org/sites/default/files/2024-12/Laboratory_Reference_Values.pdf",
    checkedOn: "2026-12-25",
  },
  "uol-vocabulary-de-en": {
    id: "uol-vocabulary-de-en",
    title: "Medizinisches Vokabular Deutsch-Englisch",
    publisher: "Carl von Ossietzky Universität Oldenburg, International Office",
    edition: "Stand 05/2020",
    url: "https://uol.de/fileadmin/io/Incoming/gut-zu-wissen/uni-oldenburg-medizinisches-vokabular-de-en.pdf",
    checkedOn: "2026-12-25",
  },
} as const satisfies Record<ReferenceSource["id"], ReferenceSource>;
