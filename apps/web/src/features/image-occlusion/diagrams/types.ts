import type { Locale } from "@/i18n/catalog";

import type { Mask } from "../model";

/*
 * Bundled diagrams are original schematic drawings described as data: simple
 * shapes plus labels. Labels carry English and German text (the German is
 * Claude's own translation) and are drawn in the current interface language,
 * so the same set can be studied in either language.
 *
 * Drawings are schematic: positions are simplified for learning and are not
 * to scale. Labels marked `verify` state a level or detail that varies between
 * people or references and should be checked against the course atlas.
 */

export type Tone = "outline" | "nerve" | "artery" | "vein" | "cns" | "bone" | "disc" | "muted";

export type Shape =
  | {
      kind: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      tone: Tone;
      width?: number;
      dashed?: boolean;
    }
  | { kind: "path"; d: string; tone: Tone; width?: number; fill?: Tone; dashed?: boolean }
  | {
      kind: "rect";
      x: number;
      y: number;
      w: number;
      h: number;
      tone: Tone;
      fill?: Tone;
      rx?: number;
    }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number; tone: Tone; fill?: Tone }
  /** A thin grey line from a label to the structure it names. */
  | { kind: "leader"; x1: number; y1: number; x2: number; y2: number };

export interface DiagramLabel {
  id: string;
  /** Baseline position of the text, in diagram units. */
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  en: string;
  de: string;
  /** Set when the level or detail varies and should be checked: shown as [VERIFY]. */
  verify?: boolean;
}

/** Small uncovered text, such as level names, that is never masked. */
export interface DiagramCaption {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  en: string;
  de: string;
}

export interface Diagram {
  id: string;
  title: Record<Locale, string>;
  /** One line on what the drawing shows and its conventions. */
  description: Record<Locale, string>;
  width: number;
  height: number;
  shapes: Shape[];
  labels: DiagramLabel[];
  captions?: DiagramCaption[];
}

export const LABEL_FONT_SIZE = 13;
const CHAR_WIDTH = 7.3;
const PADDING_X = 5;
const ASCENT = 15;
const DESCENT = 7;

/** The box a label occupies in either language, in diagram units. */
export function labelBox(label: DiagramLabel): { x: number; y: number; w: number; h: number } {
  const chars = Math.max(label.en.length, label.de.length);
  const w = chars * CHAR_WIDTH + PADDING_X * 2;
  const left =
    label.anchor === "start"
      ? label.x - PADDING_X
      : label.anchor === "end"
        ? label.x - w + PADDING_X
        : label.x - w / 2;
  return { x: left, y: label.y - ASCENT, w, h: ASCENT + DESCENT };
}

/** One mask per label, covering it in either language. Ids are stable per label. */
export function presetMasks(diagram: Diagram): Mask[] {
  return diagram.labels.map((label) => {
    const box = labelBox(label);
    return {
      id: `${diagram.id}:${label.id}`,
      x: box.x / diagram.width,
      y: box.y / diagram.height,
      w: box.w / diagram.width,
      h: box.h / diagram.height,
      label: label.en,
      labelId: label.id,
    };
  });
}

/** The answer text for a mask in `locale`: a bundled label's text, or what the user typed. */
export function maskAnswer(
  diagram: Diagram | undefined,
  mask: Pick<Mask, "label" | "labelId">,
  locale: Locale,
): { text: string; verify: boolean } {
  const label = mask.labelId
    ? diagram?.labels.find((entry) => entry.id === mask.labelId)
    : undefined;
  if (!label) return { text: mask.label, verify: false };
  return { text: label[locale], verify: label.verify === true };
}
