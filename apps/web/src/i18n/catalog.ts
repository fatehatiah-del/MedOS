/*
 * The MedOS interface in English and German. Only interface text lives here:
 * imported study material (Study Guides, MCQs, Question Banks) is never
 * translated, because the source is the authoritative content.
 *
 * The German strings were written by Claude as a working translation. They
 * have not been reviewed by a native speaker. Corrections go here only.
 *
 * `{name}` placeholders are filled by `translate()`.
 */

export const LOCALES = ["en", "de"] as const;
export type Locale = (typeof LOCALES)[number];

const en = {
  // Navigation
  "nav.today": "Today",
  "nav.courses": "Courses",
  "nav.calendar": "Calendar",
  "nav.studyPlan": "Study Plan",
  "nav.examCountdown": "Exam Countdown",
  "nav.review": "Review",
  "nav.questionBank": "Question Bank",
  "nav.flashcards": "Flashcards",
  "nav.smartStudy": "Smart Study",
  "nav.notebooks": "Notebooks",
  "nav.clinicalReasoning": "Clinical Reasoning",
  "nav.podcasts": "Podcasts",
  "nav.patternPractice": "Pattern Practice",
  "nav.search": "Search",
  "nav.statistics": "Statistics",
  "nav.readiness": "Readiness",
  "nav.calculators": "Calculators",
  "nav.cases": "Clinical Cases",
  "nav.settings": "Settings",
  "nav.coursesHeading": "Courses",
  "nav.main": "Main",
  "nav.mainMenu": "Main (menu)",
  "nav.open": "Open navigation",
  "nav.close": "Close navigation",
  "nav.title": "Navigation",

  // Pages reached from inside another page
  "page.imageOcclusion": "Image Occlusion",
  "page.clinicalSearch": "Clinical Search",
  "page.importCheck": "Check a Deck File",

  // Command palette (Ctrl+K)
  "palette.open": "Open the command palette",
  "palette.trigger": "Search or jump to",
  "palette.title": "Command palette",
  "palette.description": "Go to any page or course, or search your study material.",
  "palette.inputLabel": "Page, course or search term",
  "palette.placeholder": "Type a page, course or search term",
  "palette.listLabel": "Commands",
  "palette.group.pages": "Pages",
  "palette.group.courses": "Courses",
  "palette.group.search": "Search",
  "palette.searchFor": "Search study material for “{query}”",
  "palette.count.one": "1 command",
  "palette.count.other": "{count} commands",
  "palette.keys": "↑ ↓ to move, Enter to open, Esc to close",
  "palette.close": "Close the command palette",

  // Language toggle
  "language.label": "Interface language",
  "language.en": "English",
  "language.de": "Deutsch",
  "language.short.en": "EN",
  "language.short.de": "DE",

  // Shared review vocabulary
  "rating.again": "Again",
  "rating.hard": "Hard",
  "rating.good": "Good",
  "rating.easy": "Easy",
  "rating.group": "Rate your recall",

  // Flashcard review
  "review.card": "Card",
  "review.cardPosition": "Card {position} of {total}",
  "review.answerPrefix": "Answer:",
  "review.showAnswer": "Show answer",
  "review.openSource": "Open the Study Guide passage",
  "review.progressLabel": "Cards reviewed this session",
  "review.progress": "{reviewed} reviewed · {remaining} to go",
  "review.progressValue": "{reviewed} reviewed, {remaining} to go",
  "review.doneTitle": "Done for now",
  "review.emptyTitle": "Nothing to review",
  "review.doneBody.one": "You reviewed 1 card. The rest come back when they are due.",
  "review.doneBody.other": "You reviewed {count} cards. The rest come back when they are due.",
  "review.emptyBody": "No cards are due and no new cards remain for today.",
  "review.back": "Back to decks",
  "review.keys": "Keys: Space to show the answer, then 1–4 to rate.",

  // Question Bank recall
  "recall.empty": "This question bank has no questions.",
  "recall.finished": "Session finished",
  "recall.ratedOf": "You rated {done} of {total} questions.",
  "recall.again": "Practise again",
  "recall.progressLabel": "Questions rated this session",
  "recall.progressValue": "{done} of {total} rated",
  "recall.progress": "{done} of {total} rated this session",
  "recall.question": "Question {number}",
  "recall.position": "{position} of {total} in this session",
  "recall.showOptions": "Show options ({count})",
  "recall.options": "Options",
  "recall.yourAnswer": "Your answer",
  "recall.optional": "(optional)",
  "recall.hint": "Think it through, or type it. Ctrl+Enter reveals from here.",
  "recall.reveal": "Reveal answer",
  "recall.modelAnswer": "Model answer",
  "recall.noModelAnswer": "The source gives no model answer for this question: {reason}",
  "recall.inHead": "You answered in your head.",
  "recall.rateHeading": "How well did you recall it?",
  "recall.hint.again": "I did not recall it",
  "recall.hint.hard": "Recalled with real difficulty",
  "recall.hint.good": "Recalled with some effort",
  "recall.hint.easy": "Recalled at once",
  "recall.keys": "Keys: Enter to reveal, then 1–4 to rate. Your ratings and answers are kept.",

  // Image occlusion
  "io.title": "Image occlusion",
  "io.description":
    "Cover labels on a diagram and recall what is underneath. Scheduled with the same FSRS settings as your flashcards.",
  "io.deviceNote":
    "Image occlusion sets are saved in this browser only. They are not synced to your account or included in course review sessions.",
  "io.link": "Image occlusion",
  "io.linkHint": "Diagram cards with hidden labels",
  "io.newSet": "New set",
  "io.yourSets": "Your sets",
  "io.noSets": "No image occlusion sets yet. Start from a bundled diagram or upload your own.",
  "io.bundled": "Bundled diagrams",
  "io.bundledNote":
    "Original schematic drawings made for MedOS. Check labels against your course atlas before relying on them.",
  "io.useDiagram": "Use this diagram",
  "io.upload": "Upload an image",
  "io.uploadHint": "PNG, JPEG, WebP, GIF or SVG, up to {size}.",
  "io.uploadTooLarge": "This file is larger than {size}. Choose a smaller image.",
  "io.uploadType": "This file type is not supported. Use PNG, JPEG, WebP, GIF or SVG.",
  "io.uploadFailed": "The image could not be read.",
  "io.saveFailed":
    "The set could not be saved. This browser's storage may be full: delete a set or use a smaller image.",
  "io.setTitle": "Set name",
  "io.mode": "Card mode",
  "io.mode.hide-one": "Hide one, guess one",
  "io.mode.hide-one.hint": "Only the label you are asked about is covered.",
  "io.mode.hide-all": "Hide all, guess one",
  "io.mode.hide-all.hint": "Every label is covered; the one you are asked about is highlighted.",
  "io.masks": "Masks",
  "io.masksHint":
    "Drag on the image to draw a mask. Select a mask and use the arrow keys to move it, or Shift and the arrow keys to resize it.",
  "io.addMask": "Add mask",
  "io.mask": "Mask {number}",
  "io.maskAnswer": "Answer for mask {number}",
  "io.removeMask": "Remove mask {number}",
  "io.noMasks": "No masks yet.",
  "io.save": "Save set",
  "io.cancel": "Cancel",
  "io.edit": "Edit",
  "io.delete": "Delete",
  "io.deleteConfirm": "Delete “{title}” and its review history?",
  "io.study": "Study",
  "io.counts": "{total} cards · {due} due · {fresh} new",
  "io.needsAnswer": "Give every mask an answer before saving.",
  "io.needsMask": "Draw at least one mask before saving.",
  "io.needsTitle": "Give the set a name.",
  "io.studyHeading": "Which label is hidden?",
  "io.target": "Hidden label",
  "io.answer": "Answer",
  "io.done": "No cards in this set are due right now.",
  "io.doneReviewed.one": "You reviewed 1 card. The rest come back when they are due.",
  "io.doneReviewed.other": "You reviewed {count} cards. The rest come back when they are due.",
  "io.backToSets": "Back to sets",
  "io.imageAlt": "Diagram: {title}",
  "io.translationNote": "German labels are Claude's own translation.",
  "io.verify": "[VERIFY]",
  "io.canvas": "Image with masks. Drag to draw a mask.",
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;

const de: Messages = {
  "nav.today": "Heute",
  "nav.courses": "Kurse",
  "nav.calendar": "Kalender",
  "nav.studyPlan": "Lernplan",
  "nav.examCountdown": "Prüfungs-Countdown",
  "nav.review": "Wiederholen",
  "nav.questionBank": "Fragenbank",
  "nav.flashcards": "Karteikarten",
  "nav.smartStudy": "Smartes Lernen",
  "nav.notebooks": "Notizbücher",
  "nav.clinicalReasoning": "Klinisches Denken",
  "nav.podcasts": "Podcasts",
  "nav.patternPractice": "Musterübung",
  "nav.search": "Suche",
  "nav.statistics": "Statistik",
  "nav.readiness": "Bereitschaft",
  "nav.calculators": "Rechner",
  "nav.cases": "Klinische Fälle",
  "nav.settings": "Einstellungen",
  "nav.coursesHeading": "Kurse",
  "nav.main": "Hauptmenü",
  "nav.mainMenu": "Hauptmenü (Menü)",
  "nav.open": "Navigation öffnen",
  "nav.close": "Navigation schließen",
  "nav.title": "Navigation",

  "page.imageOcclusion": "Bildverdeckung",
  "page.clinicalSearch": "Klinische Suche",
  "page.importCheck": "Deckdatei prüfen",

  "palette.open": "Befehlspalette öffnen",
  "palette.trigger": "Suchen oder springen zu",
  "palette.title": "Befehlspalette",
  "palette.description": "Öffne eine Seite oder einen Kurs oder durchsuche dein Lernmaterial.",
  "palette.inputLabel": "Seite, Kurs oder Suchbegriff",
  "palette.placeholder": "Seite, Kurs oder Suchbegriff eingeben",
  "palette.listLabel": "Befehle",
  "palette.group.pages": "Seiten",
  "palette.group.courses": "Kurse",
  "palette.group.search": "Suche",
  "palette.searchFor": "Lernmaterial nach „{query}“ durchsuchen",
  "palette.count.one": "1 Befehl",
  "palette.count.other": "{count} Befehle",
  "palette.keys": "↑ ↓ zum Wechseln, Enter zum Öffnen, Esc zum Schließen",
  "palette.close": "Befehlspalette schließen",

  "language.label": "Sprache der Oberfläche",
  "language.en": "English",
  "language.de": "Deutsch",
  "language.short.en": "EN",
  "language.short.de": "DE",

  "rating.again": "Nochmal",
  "rating.hard": "Schwer",
  "rating.good": "Gut",
  "rating.easy": "Leicht",
  "rating.group": "Wie gut hast du dich erinnert?",

  "review.card": "Karte",
  "review.cardPosition": "Karte {position} von {total}",
  "review.answerPrefix": "Antwort:",
  "review.showAnswer": "Antwort zeigen",
  "review.openSource": "Stelle im Study Guide öffnen",
  "review.progressLabel": "In dieser Sitzung wiederholte Karten",
  "review.progress": "{reviewed} wiederholt · {remaining} offen",
  "review.progressValue": "{reviewed} wiederholt, {remaining} offen",
  "review.doneTitle": "Für jetzt fertig",
  "review.emptyTitle": "Nichts zu wiederholen",
  "review.doneBody.one":
    "Du hast 1 Karte wiederholt. Die übrigen kommen wieder, wenn sie fällig sind.",
  "review.doneBody.other":
    "Du hast {count} Karten wiederholt. Die übrigen kommen wieder, wenn sie fällig sind.",
  "review.emptyBody": "Keine Karten sind fällig und für heute sind keine neuen Karten übrig.",
  "review.back": "Zurück zu den Decks",
  "review.keys": "Tasten: Leertaste zeigt die Antwort, dann 1–4 zum Bewerten.",

  "recall.empty": "Diese Fragenbank enthält keine Fragen.",
  "recall.finished": "Sitzung beendet",
  "recall.ratedOf": "Du hast {done} von {total} Fragen bewertet.",
  "recall.again": "Nochmal üben",
  "recall.progressLabel": "In dieser Sitzung bewertete Fragen",
  "recall.progressValue": "{done} von {total} bewertet",
  "recall.progress": "{done} von {total} in dieser Sitzung bewertet",
  "recall.question": "Frage {number}",
  "recall.position": "{position} von {total} in dieser Sitzung",
  "recall.showOptions": "Optionen zeigen ({count})",
  "recall.options": "Optionen",
  "recall.yourAnswer": "Deine Antwort",
  "recall.optional": "(optional)",
  "recall.hint": "Denk sie durch oder tippe sie ein. Strg+Enter deckt hier die Antwort auf.",
  "recall.reveal": "Antwort aufdecken",
  "recall.modelAnswer": "Musterantwort",
  "recall.noModelAnswer": "Die Quelle enthält keine Musterantwort für diese Frage: {reason}",
  "recall.inHead": "Du hast im Kopf geantwortet.",
  "recall.rateHeading": "Wie gut hast du dich erinnert?",
  "recall.hint.again": "Ich wusste es nicht",
  "recall.hint.hard": "Nur mit großer Mühe erinnert",
  "recall.hint.good": "Mit etwas Mühe erinnert",
  "recall.hint.easy": "Sofort erinnert",
  "recall.keys":
    "Tasten: Enter deckt auf, dann 1–4 zum Bewerten. Bewertungen und Antworten bleiben gespeichert.",

  "io.title": "Bildverdeckung",
  "io.description":
    "Verdecke Beschriftungen auf einem Diagramm und erinnere dich, was darunter steht. Geplant mit denselben FSRS-Einstellungen wie deine Karteikarten.",
  "io.deviceNote":
    "Bildverdeckungs-Sets werden nur in diesem Browser gespeichert. Sie werden nicht mit deinem Konto synchronisiert und nicht in Kurs-Wiederholungen aufgenommen.",
  "io.link": "Bildverdeckung",
  "io.linkHint": "Diagrammkarten mit verdeckten Beschriftungen",
  "io.newSet": "Neues Set",
  "io.yourSets": "Deine Sets",
  "io.noSets":
    "Noch keine Bildverdeckungs-Sets. Beginne mit einem mitgelieferten Diagramm oder lade ein eigenes Bild hoch.",
  "io.bundled": "Mitgelieferte Diagramme",
  "io.bundledNote":
    "Eigene schematische Zeichnungen für MedOS. Prüfe die Beschriftungen mit deinem Kursatlas, bevor du dich darauf verlässt.",
  "io.useDiagram": "Dieses Diagramm verwenden",
  "io.upload": "Bild hochladen",
  "io.uploadHint": "PNG, JPEG, WebP, GIF oder SVG, bis {size}.",
  "io.uploadTooLarge": "Diese Datei ist größer als {size}. Wähle ein kleineres Bild.",
  "io.uploadType":
    "Dieser Dateityp wird nicht unterstützt. Verwende PNG, JPEG, WebP, GIF oder SVG.",
  "io.uploadFailed": "Das Bild konnte nicht gelesen werden.",
  "io.saveFailed":
    "Das Set konnte nicht gespeichert werden. Der Speicher dieses Browsers ist vielleicht voll: Lösche ein Set oder verwende ein kleineres Bild.",
  "io.setTitle": "Name des Sets",
  "io.mode": "Kartenmodus",
  "io.mode.hide-one": "Eine verdecken, eine erraten",
  "io.mode.hide-one.hint": "Nur die gefragte Beschriftung ist verdeckt.",
  "io.mode.hide-all": "Alle verdecken, eine erraten",
  "io.mode.hide-all.hint": "Alle Beschriftungen sind verdeckt; die gefragte ist hervorgehoben.",
  "io.masks": "Masken",
  "io.masksHint":
    "Ziehe auf dem Bild, um eine Maske zu zeichnen. Wähle eine Maske und verschiebe sie mit den Pfeiltasten oder ändere ihre Größe mit Umschalt und den Pfeiltasten.",
  "io.addMask": "Maske hinzufügen",
  "io.mask": "Maske {number}",
  "io.maskAnswer": "Antwort für Maske {number}",
  "io.removeMask": "Maske {number} entfernen",
  "io.noMasks": "Noch keine Masken.",
  "io.save": "Set speichern",
  "io.cancel": "Abbrechen",
  "io.edit": "Bearbeiten",
  "io.delete": "Löschen",
  "io.deleteConfirm": "„{title}“ und den Wiederholungsverlauf löschen?",
  "io.study": "Lernen",
  "io.counts": "{total} Karten · {due} fällig · {fresh} neu",
  "io.needsAnswer": "Gib jeder Maske eine Antwort, bevor du speicherst.",
  "io.needsMask": "Zeichne mindestens eine Maske, bevor du speicherst.",
  "io.needsTitle": "Gib dem Set einen Namen.",
  "io.studyHeading": "Welche Beschriftung ist verdeckt?",
  "io.target": "Verdeckte Beschriftung",
  "io.answer": "Antwort",
  "io.done": "In diesem Set sind gerade keine Karten fällig.",
  "io.doneReviewed.one":
    "Du hast 1 Karte wiederholt. Die übrigen kommen wieder, wenn sie fällig sind.",
  "io.doneReviewed.other":
    "Du hast {count} Karten wiederholt. Die übrigen kommen wieder, wenn sie fällig sind.",
  "io.backToSets": "Zurück zu den Sets",
  "io.imageAlt": "Diagramm: {title}",
  "io.translationNote": "Die deutschen Beschriftungen sind Claudes eigene Übersetzung.",
  "io.verify": "[VERIFY]",
  "io.canvas": "Bild mit Masken. Ziehen zeichnet eine Maske.",
};

export const CATALOG: Record<Locale, Messages> = { en, de };

export type MessageParams = Record<string, string | number>;

/** The message for `key` in `locale`, with `{name}` placeholders filled from `params`. */
export function translate(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const template = CATALOG[locale][key] ?? CATALOG.en[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Picks `<base>.one` or `<base>.other` by count, for the two-form plurals both languages use. */
export function pluralKey<Base extends string>(
  base: Base,
  count: number,
): `${Base}.one` | `${Base}.other` {
  return count === 1 ? `${base}.one` : `${base}.other`;
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** The translation key for a navigation destination, by its href. */
export const NAV_LABEL_KEYS: Readonly<Record<string, MessageKey>> = {
  "/today": "nav.today",
  "/courses": "nav.courses",
  "/calendar": "nav.calendar",
  "/study-plan": "nav.studyPlan",
  "/exam-countdown": "nav.examCountdown",
  "/review": "nav.review",
  "/question-bank": "nav.questionBank",
  "/flashcards": "nav.flashcards",
  "/smart-study": "nav.smartStudy",
  "/notebooks": "nav.notebooks",
  "/clinical-reasoning": "nav.clinicalReasoning",
  "/podcasts": "nav.podcasts",
  "/pattern-practice": "nav.patternPractice",
  "/search": "nav.search",
  "/statistics": "nav.statistics",
  "/readiness": "nav.readiness",
  "/calculators": "nav.calculators",
  "/cases": "nav.cases",
  "/settings": "nav.settings",
};
