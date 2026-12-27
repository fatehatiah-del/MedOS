import type { Diagram, Shape } from "./types";

/*
 * Cranial nerve nuclei in the brainstem, dorsal schematic. As in most
 * teaching diagrams, motor (efferent) nuclei are drawn on the left half and
 * sensory (afferent) nuclei on the right, although every nucleus is paired.
 * Columns run from medial to lateral: somatic motor, branchial motor,
 * visceral motor | visceral sensory, general somatic sensory, special sensory.
 * Rostro-caudal extents are approximate.
 */

const nucleus = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tone: "nerve" | "artery",
): Shape => ({
  kind: "ellipse",
  cx,
  cy,
  rx,
  ry,
  tone,
  fill: tone,
});

/** Motor nuclei use the warm tone, sensory nuclei the cool one. */
const motor = (cx: number, cy: number, rx: number, ry: number) => nucleus(cx, cy, rx, ry, "artery");
const sensory = (cx: number, cy: number, rx: number, ry: number) =>
  nucleus(cx, cy, rx, ry, "nerve");

export const cranialNerveNuclei: Diagram = {
  id: "cranial-nerve-nuclei",
  title: { en: "Cranial nerve nuclei", de: "Hirnnervenkerne" },
  description: {
    en: "Brainstem, dorsal schematic: motor nuclei on the left, sensory nuclei on the right. Extents approximate.",
    de: "Hirnstamm, dorsales Schema: motorische Kerne links, sensible Kerne rechts. Ausdehnung ungefähr.",
  },
  width: 920,
  height: 620,
  shapes: [
    // Brainstem outline: midbrain, pons, medulla oblongata.
    {
      kind: "path",
      d: "M 340 50 L 580 50 L 600 200 Q 650 280 610 360 L 590 470 L 560 580 L 360 580 L 330 470 L 310 360 Q 270 280 320 200 Z",
      tone: "outline",
      fill: "cns",
    },
    { kind: "line", x1: 318, y1: 200, x2: 602, y2: 200, tone: "muted", dashed: true },
    { kind: "line", x1: 310, y1: 362, x2: 610, y2: 362, tone: "muted", dashed: true },
    { kind: "line", x1: 460, y1: 56, x2: 460, y2: 574, tone: "muted", dashed: true },
    // Midbrain.
    motor(430, 115, 10, 22), // oculomotor
    motor(402, 100, 7, 12), // Edinger–Westphal
    motor(430, 170, 9, 11), // trochlear
    sensory(530, 150, 5, 75), // mesencephalic V
    // Pons.
    motor(355, 260, 14, 20), // motor V
    sensory(530, 260, 13, 22), // principal sensory V
    motor(430, 312, 10, 13), // abducens
    motor(355, 318, 14, 17), // facial motor
    motor(398, 342, 7, 8), // superior salivatory
    sensory(575, 360, 10, 58), // vestibular
    sensory(603, 368, 7, 16), // cochlear
    // Medulla.
    sensory(530, 430, 7, 135), // spinal trigeminal (into the cervical cord)
    sensory(485, 450, 7, 68), // solitary tract
    motor(398, 380, 7, 8), // inferior salivatory
    motor(398, 450, 7, 42), // dorsal motor nucleus of X
    motor(360, 448, 7, 52), // nucleus ambiguus
    motor(430, 470, 9, 50), // hypoglossal
    // Leaders: motor (left), sensory (right).
    { kind: "leader", x1: 305, y1: 76, x2: 396, y2: 96 },
    { kind: "leader", x1: 305, y1: 116, x2: 420, y2: 116 },
    { kind: "leader", x1: 305, y1: 166, x2: 421, y2: 170 },
    { kind: "leader", x1: 305, y1: 236, x2: 345, y2: 250 },
    { kind: "leader", x1: 305, y1: 284, x2: 421, y2: 310 },
    { kind: "leader", x1: 305, y1: 318, x2: 341, y2: 318 },
    { kind: "leader", x1: 305, y1: 348, x2: 391, y2: 343 },
    { kind: "leader", x1: 305, y1: 378, x2: 391, y2: 380 },
    { kind: "leader", x1: 305, y1: 430, x2: 353, y2: 432 },
    { kind: "leader", x1: 305, y1: 474, x2: 391, y2: 462 },
    { kind: "leader", x1: 305, y1: 520, x2: 425, y2: 505 },
    { kind: "leader", x1: 625, y1: 128, x2: 535, y2: 128 },
    { kind: "leader", x1: 625, y1: 256, x2: 543, y2: 256 },
    { kind: "leader", x1: 625, y1: 316, x2: 585, y2: 318 },
    { kind: "leader", x1: 625, y1: 372, x2: 610, y2: 372 },
    { kind: "leader", x1: 625, y1: 470, x2: 492, y2: 470 },
    { kind: "leader", x1: 625, y1: 530, x2: 537, y2: 530 },
  ],
  captions: [
    { x: 460, y: 44, anchor: "middle", en: "Midbrain", de: "Mesencephalon" },
    { x: 470, y: 218, anchor: "start", en: "Pons", de: "Pons" },
    { x: 470, y: 380, anchor: "start", en: "Medulla", de: "Medulla" },
    { x: 380, y: 602, anchor: "middle", en: "Motor", de: "Motorisch" },
    { x: 540, y: 602, anchor: "middle", en: "Sensory", de: "Sensibel" },
  ],
  labels: [
    {
      id: "edinger-westphal",
      x: 300,
      y: 81,
      anchor: "end",
      en: "Edinger–Westphal nucleus (III)",
      de: "Edinger-Westphal-Kern (III)",
    },
    {
      id: "oculomotor",
      x: 300,
      y: 121,
      anchor: "end",
      en: "Oculomotor nucleus (III)",
      de: "Nucleus n. oculomotorii (III)",
    },
    {
      id: "trochlear",
      x: 300,
      y: 171,
      anchor: "end",
      en: "Trochlear nucleus (IV)",
      de: "Nucleus n. trochlearis (IV)",
    },
    {
      id: "motor-v",
      x: 300,
      y: 241,
      anchor: "end",
      en: "Motor nucleus of V",
      de: "Nucleus motorius n. V",
    },
    {
      id: "abducens",
      x: 300,
      y: 289,
      anchor: "end",
      en: "Abducens nucleus (VI)",
      de: "Nucleus n. abducentis (VI)",
    },
    {
      id: "facial",
      x: 300,
      y: 323,
      anchor: "end",
      en: "Facial motor nucleus (VII)",
      de: "Nucleus n. facialis (VII)",
    },
    {
      id: "superior-salivatory",
      x: 300,
      y: 353,
      anchor: "end",
      en: "Superior salivatory nucleus (VII)",
      de: "Nucleus salivatorius superior (VII)",
    },
    {
      id: "inferior-salivatory",
      x: 300,
      y: 383,
      anchor: "end",
      en: "Inferior salivatory nucleus (IX)",
      de: "Nucleus salivatorius inferior (IX)",
    },
    {
      id: "ambiguus",
      x: 300,
      y: 435,
      anchor: "end",
      en: "Nucleus ambiguus (IX, X)",
      de: "Nucleus ambiguus (IX, X)",
    },
    {
      id: "dorsal-vagal",
      x: 300,
      y: 479,
      anchor: "end",
      en: "Dorsal motor nucleus of X",
      de: "Nucleus dorsalis n. vagi (X)",
    },
    {
      id: "hypoglossal",
      x: 300,
      y: 525,
      anchor: "end",
      en: "Hypoglossal nucleus (XII)",
      de: "Nucleus n. hypoglossi (XII)",
    },
    {
      id: "mesencephalic-v",
      x: 630,
      y: 133,
      anchor: "start",
      en: "Mesencephalic nucleus of V",
      de: "Nucleus mesencephalicus n. V",
    },
    {
      id: "principal-v",
      x: 630,
      y: 261,
      anchor: "start",
      en: "Principal sensory nucleus of V",
      de: "Nucleus principalis n. V",
    },
    {
      id: "vestibular",
      x: 630,
      y: 321,
      anchor: "start",
      en: "Vestibular nuclei (VIII)",
      de: "Nuclei vestibulares (VIII)",
    },
    {
      id: "cochlear",
      x: 630,
      y: 377,
      anchor: "start",
      en: "Cochlear nuclei (VIII)",
      de: "Nuclei cochleares (VIII)",
    },
    {
      id: "solitary",
      x: 630,
      y: 475,
      anchor: "start",
      en: "Solitary tract nucleus (VII, IX, X)",
      de: "Nuclei tractus solitarii (VII, IX, X)",
    },
    {
      id: "spinal-v",
      x: 630,
      y: 535,
      anchor: "start",
      en: "Spinal trigeminal nucleus (V)",
      de: "Nucleus spinalis n. V",
    },
  ],
};
