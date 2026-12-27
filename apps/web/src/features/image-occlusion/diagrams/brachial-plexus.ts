import type { Diagram, Shape } from "./types";

/*
 * Right brachial plexus, schematic. Roots → trunks → divisions → cords →
 * terminal branches, left to right. Posterior divisions are dashed. The
 * long thoracic and dorsal scapular nerves are left out to keep it legible.
 */

const nerve = (x1: number, y1: number, x2: number, y2: number, dashed = false): Shape => ({
  kind: "line",
  x1,
  y1,
  x2,
  y2,
  tone: "nerve",
  width: 4,
  dashed,
});

const ROOT_Y = [120, 180, 240, 300, 360] as const;

export const brachialPlexus: Diagram = {
  id: "brachial-plexus",
  title: { en: "Brachial plexus", de: "Plexus brachialis" },
  description: {
    en: "Right brachial plexus, schematic. Posterior divisions are dashed. Not to scale.",
    de: "Rechter Plexus brachialis, schematisch. Hintere Divisionen gestrichelt. Nicht maßstabsgetreu.",
  },
  width: 800,
  height: 540,
  shapes: [
    // Spinal cord segment the roots leave from.
    { kind: "rect", x: 64, y: 90, w: 24, h: 300, tone: "cns", fill: "cns", rx: 12 },
    // Roots C5–T1.
    ...ROOT_Y.map((y) => nerve(88, y, 200, y)),
    // Trunks.
    nerve(200, 120, 235, 150),
    nerve(200, 180, 235, 150),
    nerve(235, 150, 310, 150),
    nerve(200, 240, 310, 240),
    nerve(200, 300, 235, 330),
    nerve(200, 360, 235, 330),
    nerve(235, 330, 310, 330),
    // Divisions: anterior solid, posterior dashed.
    nerve(310, 150, 400, 170),
    nerve(310, 240, 400, 170),
    nerve(310, 330, 400, 260),
    nerve(310, 150, 400, 380, true),
    nerve(310, 240, 400, 380, true),
    nerve(310, 330, 400, 380, true),
    // Cords.
    nerve(400, 170, 500, 170),
    nerve(400, 260, 500, 260),
    nerve(400, 380, 500, 380),
    // Terminal branches.
    nerve(500, 170, 630, 110),
    nerve(500, 170, 560, 215),
    nerve(500, 260, 560, 215),
    nerve(560, 215, 630, 215),
    nerve(500, 260, 630, 290),
    nerve(500, 380, 630, 350),
    nerve(500, 380, 630, 430),
    // Suprascapular nerve from the upper trunk.
    nerve(305, 150, 360, 62),
    // Leaders for the trunk labels that sit beside the roots.
    { kind: "leader", x1: 275, y1: 110, x2: 275, y2: 147 },
    { kind: "leader", x1: 272, y1: 369, x2: 272, y2: 333 },
  ],
  labels: [
    { id: "c5", x: 140, y: 112, anchor: "middle", en: "C5", de: "C5" },
    { id: "c6", x: 140, y: 172, anchor: "middle", en: "C6", de: "C6" },
    { id: "c7", x: 140, y: 232, anchor: "middle", en: "C7", de: "C7" },
    { id: "c8", x: 140, y: 292, anchor: "middle", en: "C8", de: "C8" },
    { id: "t1", x: 140, y: 352, anchor: "middle", en: "T1", de: "T1" },
    {
      id: "upper-trunk",
      x: 262,
      y: 104,
      anchor: "middle",
      en: "Upper trunk",
      de: "Truncus superior",
    },
    {
      id: "middle-trunk",
      x: 262,
      y: 230,
      anchor: "middle",
      en: "Middle trunk",
      de: "Truncus medius",
    },
    {
      id: "lower-trunk",
      x: 270,
      y: 384,
      anchor: "middle",
      en: "Lower trunk",
      de: "Truncus inferior",
    },
    {
      id: "lateral-cord",
      x: 455,
      y: 160,
      anchor: "middle",
      en: "Lateral cord",
      de: "Fasciculus lateralis",
    },
    {
      id: "medial-cord",
      x: 460,
      y: 284,
      anchor: "middle",
      en: "Medial cord",
      de: "Fasciculus medialis",
    },
    {
      id: "posterior-cord",
      x: 455,
      y: 402,
      anchor: "middle",
      en: "Posterior cord",
      de: "Fasciculus posterior",
    },
    {
      id: "musculocutaneous",
      x: 638,
      y: 114,
      anchor: "start",
      en: "Musculocutaneous n.",
      de: "N. musculocutaneus",
    },
    { id: "median", x: 638, y: 219, anchor: "start", en: "Median n.", de: "N. medianus" },
    { id: "ulnar", x: 638, y: 294, anchor: "start", en: "Ulnar n.", de: "N. ulnaris" },
    { id: "axillary", x: 638, y: 354, anchor: "start", en: "Axillary n.", de: "N. axillaris" },
    { id: "radial", x: 638, y: 434, anchor: "start", en: "Radial n.", de: "N. radialis" },
    {
      id: "suprascapular",
      x: 368,
      y: 62,
      anchor: "start",
      en: "Suprascapular n.",
      de: "N. suprascapularis",
    },
    { id: "roots", x: 145, y: 500, anchor: "middle", en: "Roots", de: "Wurzeln" },
    { id: "trunks", x: 262, y: 500, anchor: "middle", en: "Trunks", de: "Trunci" },
    { id: "divisions", x: 355, y: 500, anchor: "middle", en: "Divisions", de: "Divisiones" },
    { id: "cords", x: 450, y: 500, anchor: "middle", en: "Cords", de: "Fasciculi" },
    { id: "branches", x: 570, y: 500, anchor: "middle", en: "Branches", de: "Endäste" },
  ],
};
