import type { Bump, ComplexShape, LeadShape } from "./waveform";

/*
 * Lead shapes for the teaching strips. The normal shapes follow the familiar
 * textbook progression (small r and deep S in V1, R growing across the chest
 * leads, everything negative in aVR); pattern-specific shapes are built from
 * them. Amplitudes are mV, times are seconds from QRS onset.
 */

export const LEADS = [
  "I",
  "II",
  "III",
  "aVR",
  "aVL",
  "aVF",
  "V1",
  "V2",
  "V3",
  "V4",
  "V5",
  "V6",
] as const;
export type LeadName = (typeof LEADS)[number];

/** The usual 3 × 4 layout of a 12-lead ECG, one row per line. */
export const TWELVE_LEAD_LAYOUT: readonly (readonly LeadName[])[] = [
  ["I", "aVR", "V1", "V4"],
  ["II", "aVL", "V2", "V5"],
  ["III", "aVF", "V3", "V6"],
];

export interface ComplexParams {
  q?: number;
  r: number;
  s?: number;
  /** QRS duration, seconds. Default 0.09. */
  qrs?: number;
  st?: number;
  t: number;
  /** T wave centre and spread. Defaults 0.28 s and 0.045 s. */
  tAt?: number;
  tWidth?: number;
  u?: number;
}

/** A narrow (normally conducted) complex. */
export function narrowComplex(params: ComplexParams): ComplexShape {
  const qrsDuration = params.qrs ?? 0.09;
  const scale = qrsDuration / 0.09;
  const qrs: Bump[] = [];
  if (params.q) qrs.push({ at: 0.012 * scale, width: 0.006 * scale, amp: params.q });
  qrs.push({ at: 0.042 * scale, width: 0.011 * scale, amp: params.r });
  if (params.s) qrs.push({ at: 0.07 * scale, width: 0.01 * scale, amp: params.s });
  return {
    qrs,
    qrsDuration,
    st: params.st ?? 0,
    t: { at: params.tAt ?? 0.28, width: params.tWidth ?? 0.045, amp: params.t },
    ...(params.u ? { u: { at: (params.tAt ?? 0.28) + 0.2, width: 0.04, amp: params.u } } : {}),
  };
}

interface NormalLead {
  p: number;
  q?: number;
  r: number;
  s?: number;
  t: number;
}

const NORMAL: Record<LeadName, NormalLead> = {
  I: { p: 0.1, q: -0.05, r: 0.8, s: -0.1, t: 0.25 },
  II: { p: 0.15, q: -0.08, r: 1.2, s: -0.2, t: 0.3 },
  III: { p: 0.06, r: 0.5, s: -0.15, t: 0.12 },
  aVR: { p: -0.1, r: 0.15, s: -0.9, t: -0.22 },
  aVL: { p: 0.05, q: -0.04, r: 0.45, s: -0.2, t: 0.12 },
  aVF: { p: 0.1, r: 0.85, s: -0.15, t: 0.2 },
  V1: { p: 0.08, r: 0.2, s: -1.0, t: 0.05 },
  V2: { p: 0.08, r: 0.4, s: -1.4, t: 0.45 },
  V3: { p: 0.08, r: 0.8, s: -0.9, t: 0.5 },
  V4: { p: 0.08, r: 1.4, s: -0.45, t: 0.5 },
  V5: { p: 0.08, q: -0.06, r: 1.4, s: -0.2, t: 0.4 },
  V6: { p: 0.08, q: -0.08, r: 1.1, s: -0.1, t: 0.3 },
};

/** The normal shape of a lead, optionally changed. */
export function normalLead(
  name: LeadName,
  change: Partial<ComplexParams> & { p?: number; pWidth?: number } = {},
): LeadShape {
  const base = NORMAL[name];
  const { p, pWidth, ...complex } = change;
  return {
    p: { amp: p ?? base.p, width: pWidth ?? 0.022 },
    complex: narrowComplex({ q: base.q, r: base.r, s: base.s, t: base.t, ...complex }),
  };
}

/** Every lead, normal, with optional per-lead changes. */
export function twelveLeads(
  changes: Partial<Record<LeadName, Partial<ComplexParams> & { p?: number }>> = {},
): Record<LeadName, LeadShape> {
  return Object.fromEntries(
    LEADS.map((name) => [name, normalLead(name, changes[name] ?? {})]),
  ) as Record<LeadName, LeadShape>;
}

/** A broad complex of ventricular origin: large, wide, with discordant T. */
export function broadComplex(r: number, s: number, qrsDuration = 0.18): ComplexShape {
  return {
    qrs: [
      { at: qrsDuration * 0.36, width: qrsDuration * 0.2, amp: r },
      { at: qrsDuration * 0.8, width: qrsDuration * 0.15, amp: s },
    ],
    qrsDuration,
    st: 0,
    t: { at: qrsDuration + 0.12, width: 0.05, amp: -0.35 * Math.sign(r + s || 1) },
  };
}

/* ---- Bundle branch blocks ------------------------------------------------ */

/** LBBB in a lateral lead (I, aVL, V5, V6): broad notched R, no Q, discordant ST/T. */
function lbbbLateral(r: number): ComplexShape {
  return {
    qrs: [
      { at: 0.04, width: 0.018, amp: r * 0.85 },
      { at: 0.095, width: 0.02, amp: r },
    ],
    qrsDuration: 0.14,
    st: -0.08,
    t: { at: 0.3, width: 0.05, amp: -0.25 * r },
  };
}

/** LBBB in a right precordial lead (V1–V3): small r, deep broad S, discordant ST/T. */
function lbbbRight(s: number): ComplexShape {
  return {
    qrs: [
      { at: 0.015, width: 0.007, amp: 0.1 },
      { at: 0.075, width: 0.028, amp: s },
    ],
    qrsDuration: 0.14,
    st: 0.12,
    t: { at: 0.3, width: 0.05, amp: 0.35 },
  };
}

export function lbbbLeads(): Record<LeadName, LeadShape> {
  const leads = twelveLeads();
  const p = (name: LeadName) => leads[name].p;
  leads.I = { p: p("I"), complex: lbbbLateral(0.9) };
  leads.aVL = { p: p("aVL"), complex: lbbbLateral(0.6) };
  leads.V5 = { p: p("V5"), complex: lbbbLateral(1.3) };
  leads.V6 = { p: p("V6"), complex: lbbbLateral(1.2) };
  leads.V1 = { p: p("V1"), complex: lbbbRight(-1.3) };
  leads.V2 = { p: p("V2"), complex: lbbbRight(-1.7) };
  leads.V3 = { p: p("V3"), complex: lbbbRight(-1.4) };
  leads.V4 = { p: p("V4"), complex: lbbbRight(-0.9) };
  leads.II = { p: p("II"), complex: { ...lbbbLateral(0.7), st: -0.03 } };
  leads.III = { p: p("III"), complex: lbbbRight(-0.5) };
  leads.aVF = { p: p("aVF"), complex: { ...lbbbLateral(0.3), st: 0 } };
  leads.aVR = { p: p("aVR"), complex: lbbbRight(-0.8) };
  return leads;
}

/** RBBB in V1–V3: rSR' ("M-shaped") with discordant T inversion. */
function rbbbRight(rPrime: number): ComplexShape {
  return {
    qrs: [
      { at: 0.02, width: 0.008, amp: 0.3 },
      { at: 0.05, width: 0.01, amp: -0.5 },
      { at: 0.095, width: 0.016, amp: rPrime },
    ],
    qrsDuration: 0.13,
    st: -0.05,
    t: { at: 0.3, width: 0.05, amp: -0.25 },
  };
}

/** RBBB in a lateral lead (I, aVL, V5, V6): qRS with a wide, slurred S wave. */
function rbbbLateral(r: number): ComplexShape {
  return {
    qrs: [
      { at: 0.012, width: 0.006, amp: -0.06 },
      { at: 0.04, width: 0.011, amp: r },
      { at: 0.095, width: 0.022, amp: -0.35 },
    ],
    qrsDuration: 0.13,
    st: 0,
    t: { at: 0.3, width: 0.045, amp: 0.25 },
  };
}

export function rbbbLeads(): Record<LeadName, LeadShape> {
  const leads = twelveLeads();
  const p = (name: LeadName) => leads[name].p;
  leads.V1 = { p: p("V1"), complex: rbbbRight(0.9) };
  leads.V2 = { p: p("V2"), complex: rbbbRight(1.0) };
  leads.V3 = { p: p("V3"), complex: rbbbRight(0.7) };
  leads.I = { p: p("I"), complex: rbbbLateral(0.8) };
  leads.aVL = { p: p("aVL"), complex: rbbbLateral(0.45) };
  leads.V5 = { p: p("V5"), complex: rbbbLateral(1.3) };
  leads.V6 = { p: p("V6"), complex: rbbbLateral(1.1) };
  leads.II = { p: p("II"), complex: rbbbLateral(1.1) };
  leads.V4 = { p: p("V4"), complex: rbbbLateral(1.3) };
  leads.aVR = {
    p: p("aVR"),
    complex: {
      qrs: [
        { at: 0.04, width: 0.012, amp: -0.8 },
        { at: 0.095, width: 0.02, amp: 0.35 },
      ],
      qrsDuration: 0.13,
      st: 0,
      t: { at: 0.3, width: 0.045, amp: -0.2 },
    },
  };
  return leads;
}
