import type { Diagram, Shape } from "./types";

/*
 * Heart chambers and valves, frontal schematic. The patient's right is on
 * the viewer's left. The pulmonary trunk is drawn in front of the ascending
 * aorta; the right pulmonary artery, which passes behind it, is dashed.
 * Chamber shapes are simplified.
 */

const X = (x: number) => x + 100;

const vessel = (d: string, tone: "artery" | "vein", width: number, dashed = false): Shape => ({
  kind: "path",
  d,
  tone,
  width,
  dashed,
});

const valve = (x1: number, x2: number, y: number): Shape => ({
  kind: "line",
  x1: X(x1),
  y1: y,
  x2: X(x2),
  y2: y,
  tone: "outline",
  width: 5,
});

export const heart: Diagram = {
  id: "heart-chambers-valves",
  title: { en: "Heart: chambers and valves", de: "Herz: Kammern, Vorhöfe und Klappen" },
  description: {
    en: "Frontal schematic; patient's right on the viewer's left. Shapes simplified, not to scale.",
    de: "Frontales Schema; rechte Körperseite links im Bild. Formen vereinfacht, nicht maßstabsgetreu.",
  },
  width: 1000,
  height: 620,
  shapes: [
    // Right pulmonary artery behind the aorta (dashed), then the aorta.
    vessel(`M ${X(460)} 140 L ${X(280)} 148`, "vein", 14, true),
    vessel(
      `M ${X(420)} 345 L ${X(420)} 130 Q ${X(420)} 85 ${X(500)} 85 Q ${X(590)} 85 ${X(590)} 140 L ${X(590)} 200`,
      "artery",
      34,
    ),
    // Venae cavae.
    { kind: "rect", x: X(200), y: 70, w: 40, h: 125, tone: "vein", fill: "vein", rx: 6 },
    vessel(`M ${X(162)} 320 L ${X(132)} 345 L ${X(122)} 500`, "vein", 30),
    // Atria.
    { kind: "rect", x: X(150), y: 190, w: 180, h: 145, tone: "outline", fill: "vein", rx: 30 },
    { kind: "rect", x: X(450), y: 190, w: 180, h: 140, tone: "outline", fill: "artery", rx: 30 },
    // Ventricles; the shared edge is the interventricular septum.
    {
      kind: "path",
      d: `M ${X(150)} 345 L ${X(400)} 345 L ${X(465)} 545 L ${X(330)} 500 L ${X(190)} 430 Z`,
      tone: "outline",
      fill: "vein",
    },
    {
      kind: "path",
      d: `M ${X(400)} 345 L ${X(640)} 345 L ${X(625)} 445 L ${X(545)} 525 L ${X(475)} 562 L ${X(465)} 545 Z`,
      tone: "outline",
      fill: "artery",
    },
    { kind: "line", x1: X(400), y1: 347, x2: X(465), y2: 545, tone: "outline", width: 8 },
    // Right ventricular outflow (infundibulum) up to the pulmonary valve.
    { kind: "rect", x: X(340), y: 230, w: 50, h: 118, tone: "outline", fill: "vein", rx: 6 },
    // Pulmonary trunk, in front of the aorta, and the left pulmonary artery.
    vessel(`M ${X(365)} 230 Q ${X(365)} 150 ${X(460)} 140 L ${X(620)} 132`, "vein", 26),
    // Pulmonary veins into the left atrium.
    vessel(`M ${X(630)} 215 L ${X(700)} 200`, "artery", 14),
    vessel(`M ${X(630)} 295 L ${X(700)} 310`, "artery", 14),
    // Valves.
    valve(190, 300, 340),
    valve(342, 388, 232),
    valve(490, 590, 338),
    valve(403, 437, 345),
    // Leaders.
    { kind: "leader", x1: 205, y1: 100, x2: X(200), y2: 110 },
    { kind: "leader", x1: 205, y1: 235, x2: X(340), y2: 232 },
    { kind: "leader", x1: 205, y1: 365, x2: X(245), y2: 342 },
    { kind: "leader", x1: 205, y1: 470, x2: X(108), y2: 470 },
    { kind: "leader", x1: 205, y1: 545, x2: X(445), y2: 485 },
    { kind: "leader", x1: 805, y1: 62, x2: X(560), y2: 85 },
    { kind: "leader", x1: 805, y1: 150, x2: X(405), y2: 150 },
    { kind: "leader", x1: 805, y1: 205, x2: X(700), y2: 203 },
    { kind: "leader", x1: 805, y1: 352, x2: X(590), y2: 340 },
    { kind: "leader", x1: 805, y1: 395, x2: X(437), y2: 348 },
  ],
  labels: [
    { id: "ra", x: X(240), y: 268, anchor: "middle", en: "Right atrium", de: "Rechter Vorhof" },
    { id: "la", x: X(540), y: 262, anchor: "middle", en: "Left atrium", de: "Linker Vorhof" },
    { id: "rv", x: X(280), y: 425, anchor: "middle", en: "Right ventricle", de: "Rechte Kammer" },
    { id: "lv", x: X(530), y: 420, anchor: "middle", en: "Left ventricle", de: "Linke Kammer" },
    { id: "svc", x: 200, y: 105, anchor: "end", en: "Superior vena cava", de: "Obere Hohlvene" },
    {
      id: "pulmonary-valve",
      x: 200,
      y: 240,
      anchor: "end",
      en: "Pulmonary valve",
      de: "Pulmonalklappe",
    },
    {
      id: "tricuspid",
      x: 200,
      y: 370,
      anchor: "end",
      en: "Tricuspid valve",
      de: "Trikuspidalklappe",
    },
    { id: "ivc", x: 200, y: 475, anchor: "end", en: "Inferior vena cava", de: "Untere Hohlvene" },
    { id: "ivs", x: 200, y: 550, anchor: "end", en: "Interventricular septum", de: "Kammerseptum" },
    { id: "aortic-arch", x: 810, y: 67, anchor: "start", en: "Aortic arch", de: "Aortenbogen" },
    {
      id: "pulmonary-trunk",
      x: 810,
      y: 155,
      anchor: "start",
      en: "Pulmonary trunk",
      de: "Truncus pulmonalis",
    },
    {
      id: "pulmonary-veins",
      x: 810,
      y: 210,
      anchor: "start",
      en: "Pulmonary veins",
      de: "Lungenvenen",
    },
    { id: "mitral", x: 810, y: 357, anchor: "start", en: "Mitral valve", de: "Mitralklappe" },
    { id: "aortic-valve", x: 810, y: 400, anchor: "start", en: "Aortic valve", de: "Aortenklappe" },
  ],
};
