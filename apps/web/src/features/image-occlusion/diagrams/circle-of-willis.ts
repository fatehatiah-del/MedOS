import type { Diagram, Shape } from "./types";

/*
 * Circle of Willis and its main branches, inferior (basal) view, schematic.
 * The patient's right is on the viewer's left. The middle cerebral and
 * cerebellar arteries are branches, not part of the circle itself.
 */

const artery = (d: string, width = 5): Shape => ({ kind: "path", d, tone: "artery", width });

export const circleOfWillis: Diagram = {
  id: "circle-of-willis",
  title: { en: "Circle of Willis", de: "Circulus arteriosus cerebri (Willisii)" },
  description: {
    en: "Circle of Willis and main branches, inferior view, schematic. Not to scale.",
    de: "Circulus arteriosus cerebri mit Hauptästen, Ansicht von unten, schematisch. Nicht maßstabsgetreu.",
  },
  width: 900,
  height: 600,
  shapes: [
    // Anterior communicating artery and anterior cerebral arteries (A1, A2).
    artery("M 435 130 L 465 130", 4),
    artery("M 390 200 L 435 130 L 428 60"),
    artery("M 510 200 L 465 130 L 472 60"),
    // Middle cerebral arteries.
    artery("M 390 200 Q 330 200 300 175"),
    artery("M 510 200 Q 570 200 600 175"),
    // Internal carotid arteries, cut across.
    { kind: "ellipse", cx: 390, cy: 206, rx: 10, ry: 10, tone: "artery", fill: "artery" },
    { kind: "ellipse", cx: 510, cy: 206, rx: 10, ry: 10, tone: "artery", fill: "artery" },
    // Posterior communicating arteries.
    artery("M 390 214 L 398 300", 4),
    artery("M 510 214 L 502 300", 4),
    // Posterior cerebral arteries from the basilar tip.
    artery("M 450 320 L 398 300 Q 340 305 305 350"),
    artery("M 450 320 L 502 300 Q 560 305 595 350"),
    // Superior cerebellar arteries.
    artery("M 450 340 Q 390 345 335 375", 4),
    artery("M 450 340 Q 510 345 565 375", 4),
    // Basilar artery.
    artery("M 450 320 L 450 470", 7),
    // Anterior inferior cerebellar arteries.
    artery("M 450 420 Q 395 422 345 450", 4),
    artery("M 450 420 Q 505 422 555 450", 4),
    // Vertebral arteries.
    artery("M 450 470 L 420 500 L 405 560", 6),
    artery("M 450 470 L 480 500 L 495 560", 6),
    // Posterior inferior cerebellar arteries, from the vertebral arteries.
    artery("M 417 505 Q 370 503 335 530", 4),
    artery("M 483 505 Q 530 503 565 530", 4),
    // Leaders.
    { kind: "leader", x1: 275, y1: 70, x2: 428, y2: 72 },
    { kind: "leader", x1: 450, y1: 40, x2: 450, y2: 127 },
    { kind: "leader", x1: 275, y1: 172, x2: 305, y2: 178 },
    { kind: "leader", x1: 625, y1: 202, x2: 521, y2: 206 },
    { kind: "leader", x1: 625, y1: 258, x2: 506, y2: 258 },
    { kind: "leader", x1: 275, y1: 300, x2: 334, y2: 319 },
    { kind: "leader", x1: 625, y1: 362, x2: 545, y2: 362 },
    { kind: "leader", x1: 625, y1: 398, x2: 454, y2: 398 },
    { kind: "leader", x1: 275, y1: 440, x2: 360, y2: 442 },
    { kind: "leader", x1: 625, y1: 512, x2: 545, y2: 512 },
    { kind: "leader", x1: 275, y1: 545, x2: 407, y2: 545 },
  ],
  labels: [
    {
      id: "aca",
      x: 270,
      y: 75,
      anchor: "end",
      en: "Anterior cerebral a.",
      de: "A. cerebri anterior",
    },
    {
      id: "acoa",
      x: 450,
      y: 32,
      anchor: "middle",
      en: "Anterior communicating a.",
      de: "A. communicans anterior",
    },
    { id: "mca", x: 270, y: 177, anchor: "end", en: "Middle cerebral a.", de: "A. cerebri media" },
    {
      id: "ica",
      x: 630,
      y: 207,
      anchor: "start",
      en: "Internal carotid a.",
      de: "A. carotis interna",
    },
    {
      id: "pcoa",
      x: 630,
      y: 263,
      anchor: "start",
      en: "Posterior communicating a.",
      de: "A. communicans posterior",
    },
    {
      id: "pca",
      x: 270,
      y: 305,
      anchor: "end",
      en: "Posterior cerebral a.",
      de: "A. cerebri posterior",
    },
    {
      id: "sca",
      x: 630,
      y: 367,
      anchor: "start",
      en: "Superior cerebellar a.",
      de: "A. superior cerebelli",
    },
    { id: "basilar", x: 630, y: 403, anchor: "start", en: "Basilar a.", de: "A. basilaris" },
    {
      id: "aica",
      x: 270,
      y: 445,
      anchor: "end",
      en: "Anterior inferior cerebellar a.",
      de: "A. inferior anterior cerebelli",
    },
    {
      id: "pica",
      x: 630,
      y: 517,
      anchor: "start",
      en: "Posterior inferior cerebellar a.",
      de: "A. inferior posterior cerebelli",
    },
    { id: "vertebral", x: 270, y: 550, anchor: "end", en: "Vertebral a.", de: "A. vertebralis" },
  ],
};
