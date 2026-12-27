import type { Diagram, Shape } from "./types";

/*
 * Lumbar spine levels, lateral (sagittal) schematic: anterior on the left,
 * posterior on the right. Shows where the adult spinal cord ends, the cauda
 * equina, Tuffier's line and the usual lumbar puncture interspaces. Levels
 * vary between people; those labels are marked for checking.
 */

const VERTEBRAE = [
  { id: "t12", name: "T12", top: 40 },
  { id: "l1", name: "L1", top: 110 },
  { id: "l2", name: "L2", top: 180 },
  { id: "l3", name: "L3", top: 250 },
  { id: "l4", name: "L4", top: 320 },
  { id: "l5", name: "L5", top: 390 },
] as const;
const BODY_HEIGHT = 55;

const vertebra = (top: number): Shape[] => [
  { kind: "rect", x: 260, y: top, w: 100, h: BODY_HEIGHT, tone: "outline", fill: "bone", rx: 8 },
  // Pedicle and lamina, then the spinous process.
  { kind: "rect", x: 360, y: top + 12, w: 50, h: 14, tone: "outline", fill: "bone", rx: 3 },
  {
    kind: "path",
    d: `M 400 ${top + 8} L 470 ${top + 20} L 470 ${top + 44} L 400 ${top + 40} Z`,
    tone: "outline",
    fill: "bone",
  },
];

const disc = (top: number): Shape => ({
  kind: "rect",
  x: 262,
  y: top + BODY_HEIGHT + 2,
  w: 96,
  h: 11,
  tone: "outline",
  fill: "disc",
  rx: 4,
});

export const lumbarSpine: Diagram = {
  id: "lumbar-spine-levels",
  title: { en: "Lumbar spine levels", de: "Lendenwirbelsäule: Höhen" },
  description: {
    en: "Lateral schematic, anterior on the left. Levels vary between people. Not to scale.",
    de: "Seitliches Schema, ventral links. Höhen variieren individuell. Nicht maßstabsgetreu.",
  },
  width: 960,
  height: 640,
  shapes: [
    ...VERTEBRAE.flatMap((v) => vertebra(v.top)),
    ...VERTEBRAE.map((v) => disc(v.top)),
    // Sacrum.
    {
      kind: "path",
      d: "M 262 460 L 360 460 L 430 470 L 400 600 L 330 625 L 280 560 Z",
      tone: "outline",
      fill: "bone",
    },
    // Spinal cord ending at the conus, then the cauda equina.
    {
      kind: "path",
      d: "M 372 20 L 388 20 L 388 155 Q 380 185 372 155 Z",
      tone: "cns",
      fill: "cns",
    },
    ...[374, 378, 382, 386].map((x): Shape => ({
      kind: "line",
      x1: x,
      y1: 168,
      x2: x - 10 + (x - 380) * 0.5,
      y2: 470,
      tone: "nerve",
      width: 1.5,
    })),
    // Tuffier's line between the iliac crests.
    { kind: "line", x1: 200, y1: 381, x2: 650, y2: 381, tone: "muted", width: 2, dashed: true },
    // Needle at the L3–L4 interspace.
    { kind: "line", x1: 650, y1: 308, x2: 392, y2: 312, tone: "outline", width: 3 },
    { kind: "path", d: "M 392 312 L 402 307 L 402 317 Z", tone: "outline", fill: "outline" },
    // Leaders.
    { kind: "leader", x1: 655, y1: 70, x2: 390, y2: 70 },
    { kind: "leader", x1: 655, y1: 160, x2: 386, y2: 162 },
    { kind: "leader", x1: 655, y1: 232, x2: 384, y2: 240 },
    { kind: "leader", x1: 655, y1: 440, x2: 470, y2: 425 },
    { kind: "leader", x1: 245, y1: 236, x2: 264, y2: 240 },
    { kind: "leader", x1: 245, y1: 412, x2: 262, y2: 412 },
    { kind: "leader", x1: 245, y1: 520, x2: 285, y2: 520 },
  ],
  labels: [
    ...VERTEBRAE.map((v) => ({
      id: v.id,
      x: 310,
      y: v.top + 33,
      anchor: "middle" as const,
      en: v.name,
      de: v.name,
    })),
    { id: "spinal-cord", x: 660, y: 75, anchor: "start", en: "Spinal cord", de: "Rückenmark" },
    {
      id: "conus",
      x: 660,
      y: 165,
      anchor: "start",
      en: "Conus medullaris (≈ L1–L2)",
      de: "Conus medullaris (≈ L1/L2)",
      verify: true,
    },
    { id: "cauda-equina", x: 660, y: 237, anchor: "start", en: "Cauda equina", de: "Cauda equina" },
    {
      id: "lumbar-puncture",
      x: 660,
      y: 313,
      anchor: "start",
      en: "Lumbar puncture (L3–L4 or L4–L5)",
      de: "Lumbalpunktion (L3/L4 oder L4/L5)",
      verify: true,
    },
    {
      id: "tuffier",
      x: 660,
      y: 386,
      anchor: "start",
      en: "Tuffier's line (iliac crests) ≈ L4–L5",
      de: "Tuffier-Linie (Beckenkämme) ≈ L4/L5",
      verify: true,
    },
    {
      id: "spinous-process",
      x: 660,
      y: 445,
      anchor: "start",
      en: "Spinous process",
      de: "Dornfortsatz",
    },
    { id: "disc", x: 240, y: 241, anchor: "end", en: "Intervertebral disc", de: "Bandscheibe" },
    {
      id: "vertebral-body",
      x: 240,
      y: 417,
      anchor: "end",
      en: "Vertebral body",
      de: "Wirbelkörper",
    },
    { id: "sacrum", x: 240, y: 525, anchor: "end", en: "Sacrum", de: "Kreuzbein (Os sacrum)" },
  ],
};
