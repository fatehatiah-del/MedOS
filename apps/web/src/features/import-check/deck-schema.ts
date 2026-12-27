import { COURSE_IDS } from "@medos/shared";

import type { JsonSchema } from "./json-schema";

/*
 * The MedOS deck file, version 1: a JSON document holding flashcards and/or
 * multiple-choice questions to import into one deck.
 *
 * Every file names its `source` (the lecture, book or bank the content comes
 * from), because MedOS keeps provenance for everything it holds and never
 * presents content without its origin.
 *
 * A change that removes or renames a field, or narrows a rule, is version 2.
 */

export const DECK_FORMAT = "medos-deck";
export const DECK_VERSION = 1;

const text = (maxLength: number, hint?: string): JsonSchema => ({
  type: "string",
  minLength: 1,
  maxLength,
  ...(hint ? { "x-hint": hint } : {}),
});

export const DECK_SCHEMA: JsonSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "medos-deck-v1",
  title: "MedOS deck file, version 1",
  type: "object",
  required: ["format", "version", "deck"],
  additionalProperties: false,
  properties: {
    format: {
      const: DECK_FORMAT,
      "x-hint": `The first field should be "format": "${DECK_FORMAT}".`,
    },
    version: { const: DECK_VERSION },
    deck: {
      type: "object",
      required: ["name", "source"],
      additionalProperties: false,
      properties: {
        name: text(120),
        source: text(
          300,
          'Say where the content comes from, e.g. "Pharmacology I, week 4, lecture 2 slides".',
        ),
        course: {
          type: "string",
          enum: [...COURSE_IDS],
          "x-hint": `Use one of the course ids: ${COURSE_IDS.join(", ")}.`,
        },
        language: { type: "string", enum: ["en", "de"] },
      },
    },
    flashcards: { type: "array", maxItems: 5000, items: { $ref: "#/$defs/flashcard" } },
    mcqs: { type: "array", maxItems: 5000, items: { $ref: "#/$defs/mcq" } },
  },
  $defs: {
    flashcard: {
      type: "object",
      required: ["front", "back"],
      additionalProperties: false,
      properties: {
        front: text(4000),
        back: text(4000),
        tags: { type: "array", maxItems: 20, items: text(60) },
        sourceRef: text(200, 'Where in the source, e.g. a slide "S17" or a page "p. 42".'),
      },
    },
    mcq: {
      type: "object",
      required: ["stem", "options", "answer"],
      additionalProperties: false,
      properties: {
        stem: text(4000),
        options: { type: "array", minItems: 2, maxItems: 8, items: text(2000) },
        answer: {
          type: "string",
          pattern: "^[A-H]$",
          "x-hint":
            'The letter of the correct option: "A" for the first, "B" for the second, and so on.',
        },
        explanation: text(8000),
        topic: text(120),
        sourceRef: text(200, 'Where in the source, e.g. a slide "S17" or a page "p. 42".'),
      },
    },
  },
};

export interface DeckFlashcard {
  front: string;
  back: string;
  tags?: string[];
  sourceRef?: string;
}

export interface DeckMcq {
  stem: string;
  options: string[];
  answer: string;
  explanation?: string;
  topic?: string;
  sourceRef?: string;
}

export interface DeckFile {
  format: typeof DECK_FORMAT;
  version: typeof DECK_VERSION;
  deck: { name: string; source: string; course?: string; language?: "en" | "de" };
  flashcards?: DeckFlashcard[];
  mcqs?: DeckMcq[];
}

/** A small valid example, shown in the app and used by the tests. */
export const EXAMPLE_DECK: DeckFile = {
  format: DECK_FORMAT,
  version: DECK_VERSION,
  deck: {
    name: "Example deck",
    source: "Replace with where your questions come from",
    course: "pharmacology",
    language: "en",
  },
  flashcards: [{ front: "Front of the card", back: "Back of the card", tags: ["example"] }],
  mcqs: [
    {
      stem: "Question text",
      options: ["First option", "Second option", "Third option"],
      answer: "B",
      explanation: "Why the second option is correct.",
    },
  ],
};
