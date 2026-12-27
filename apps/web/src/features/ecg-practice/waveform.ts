/*
 * A small, deterministic ECG synthesiser for teaching strips.
 *
 * A strip is a timeline of events (P waves, QRS complexes, flutter or
 * fibrillation activity) and, per lead, the shape each event takes. Every
 * wave is a sum of Gaussian bumps, which is enough to draw the textbook
 * features this module teaches (a delta wave, an RSR' pattern, a peaked T
 * wave, ST elevation) at the standard 25 mm/s and 10 mm/mV.
 *
 * The output is a teaching drawing, not a recording: amplitudes and timings
 * are chosen to show each pattern's defining features clearly.
 */

/** Samples per second of the synthesised signal. */
export const SAMPLE_RATE = 250;

/** A Gaussian bump: centre (seconds from the reference point), spread (SD, seconds), height (mV). */
export interface Bump {
  at: number;
  width: number;
  amp: number;
}

/** How one ventricular complex looks in one lead. Times are seconds from QRS onset. */
export interface ComplexShape {
  qrs: readonly Bump[];
  /** QRS duration: onset to J point. */
  qrsDuration: number;
  /** ST deviation at the J point and through the ST segment, mV (positive = elevation). */
  st: number;
  t: Bump;
  u?: Bump;
}

/** How a P wave looks in one lead. `at` is ignored: the event sets the time. */
export interface PShape {
  width: number;
  amp: number;
}

export interface LeadShape {
  p: PShape;
  /** The usual (conducted or escape) complex. */
  complex: ComplexShape;
  /** A complex of ventricular origin (VT), when the strip has any. */
  ventricular?: ComplexShape;
}

export type StripEvent =
  | { kind: "p"; time: number; conducted: boolean }
  | { kind: "qrs"; time: number; origin: "supraventricular" | "ventricular" };

export type Baseline =
  | { kind: "none" }
  /** Atrial fibrillation: fine irregular waves, mV. */
  | { kind: "fibrillation"; amp: number; seed: number }
  /** Atrial flutter: a sawtooth at `rate` per minute, mV (negative = inverted, as in II). */
  | { kind: "flutter"; rate: number; amp: number; phase: number }
  /** Ventricular fibrillation: chaotic waves of varying amplitude, mV. */
  | { kind: "vf"; amp: number; seed: number };

export interface Timeline {
  /** Seconds. */
  duration: number;
  events: readonly StripEvent[];
  baseline: Baseline;
}

/** mulberry32: a tiny seeded PRNG, so every strip is drawn the same way each time. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (t: number, bump: Bump, origin: number) => {
  const d = t - origin - bump.at;
  return bump.amp * Math.exp(-(d * d) / (2 * bump.width * bump.width));
};

/** Seconds from QRS onset to the end of the T wave (where it has fallen to ~0). */
export function tEnd(shape: ComplexShape): number {
  return shape.t.at + 2.5 * shape.t.width;
}

/**
 * The ST segment's contribution: it starts at the J point (with a 10 ms ramp,
 * hidden inside the end of the QRS) and fades out over the T wave.
 */
function stSegment(t: number, shape: ComplexShape, onset: number): number {
  if (shape.st === 0) return 0;
  const j = onset + shape.qrsDuration;
  const ramp = 0.01;
  const fadeStart = onset + shape.t.at;
  const fadeEnd = onset + tEnd(shape);
  if (t < j - ramp || t > fadeEnd) return 0;
  if (t < j) return shape.st * (0.5 - 0.5 * Math.cos((Math.PI * (t - (j - ramp))) / ramp));
  if (t <= fadeStart) return shape.st;
  return shape.st * (0.5 + 0.5 * Math.cos((Math.PI * (t - fadeStart)) / (fadeEnd - fadeStart)));
}

function complexAt(t: number, shape: ComplexShape, onset: number): number {
  let v = 0;
  for (const bump of shape.qrs) v += gauss(t, bump, onset);
  v += gauss(t, shape.t, onset);
  if (shape.u) v += gauss(t, shape.u, onset);
  return v + stSegment(t, shape, onset);
}

function baselineAt(t: number, baseline: Baseline, waves: readonly number[][]): number {
  switch (baseline.kind) {
    case "none":
      return 0;
    case "fibrillation":
    case "vf": {
      let v = 0;
      for (const [freq, amp, phase, mod] of waves) {
        // A slow amplitude modulation makes the waves vary, as real ones do.
        const envelope = 0.65 + 0.35 * Math.sin(2 * Math.PI * mod! * t + phase!);
        v += amp! * envelope * Math.sin(2 * Math.PI * freq! * t + phase!);
      }
      return v * baseline.amp;
    }
    case "flutter": {
      // A sawtooth: a slow ramp and a quick return, repeating at the flutter rate.
      const period = 60 / baseline.rate;
      const x = (((t + baseline.phase) % period) + period) % period;
      const rise = 0.8 * period;
      const fraction = x < rise ? x / rise : 1 - (x - rise) / (period - rise);
      return baseline.amp * (fraction - 0.5) * 2;
    }
  }
}

function baselineWaves(baseline: Baseline): number[][] {
  if (baseline.kind !== "fibrillation" && baseline.kind !== "vf") return [];
  const random = seededRandom(baseline.seed);
  // AF: 6–9 Hz fibrillatory waves. VF: 3–6 Hz (180–360 per minute), much larger.
  const [low, high] = baseline.kind === "fibrillation" ? [6, 9] : [3, 6];
  const count = baseline.kind === "fibrillation" ? 5 : 4;
  return Array.from({ length: count }, () => [
    low + random() * (high - low),
    (0.5 + random() * 0.5) / count,
    random() * 2 * Math.PI,
    0.2 + random() * 0.6,
  ]);
}

/** The voltage of one lead over the whole timeline, sampled at SAMPLE_RATE. */
export function synthesize(timeline: Timeline, lead: LeadShape): Float64Array {
  const n = Math.round(timeline.duration * SAMPLE_RATE);
  const out = new Float64Array(n);
  const waves = baselineWaves(timeline.baseline);
  const pBump: Bump = { at: 0, width: lead.p.width, amp: lead.p.amp };
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    let v = baselineAt(t, timeline.baseline, waves);
    for (const event of timeline.events) {
      // Each wave is negligible more than ~0.8 s from its reference point.
      if (event.time > t + 0.3 || event.time < t - 1) continue;
      if (event.kind === "p") v += gauss(t, pBump, event.time);
      else {
        const shape =
          event.origin === "ventricular" ? (lead.ventricular ?? lead.complex) : lead.complex;
        v += complexAt(t, shape, event.time);
      }
    }
    out[i] = v;
  }
  return out;
}

/* ---- Timeline builders --------------------------------------------------- */

/** Regular sinus-node rhythm: every P conducts after `pr` seconds. */
export function sinusTimeline(rate: number, pr: number, duration: number, start = 0.3): Timeline {
  const rr = 60 / rate;
  const events: StripEvent[] = [];
  for (let p = start; p + pr < duration; p += rr) {
    events.push({ kind: "p", time: p, conducted: true });
    events.push({ kind: "qrs", time: p + pr, origin: "supraventricular" });
  }
  return { duration, events, baseline: { kind: "none" } };
}

/**
 * P waves at a constant rate; `prs` lists the PR interval of each beat of a
 * repeating group, `null` for a P wave that is not conducted. Mobitz I is
 * [0.16, 0.24, 0.3, null]; Mobitz II is [0.16, 0.16, 0.16, null].
 */
export function groupedTimeline(
  atrialRate: number,
  prs: readonly (number | null)[],
  duration: number,
  start = 0.3,
): Timeline {
  const pp = 60 / atrialRate;
  const events: StripEvent[] = [];
  let i = 0;
  for (let p = start; p < duration - 0.1; p += pp, i++) {
    const pr = prs[i % prs.length] ?? null;
    events.push({ kind: "p", time: p, conducted: pr !== null });
    if (pr !== null && p + pr < duration) {
      events.push({ kind: "qrs", time: p + pr, origin: "supraventricular" });
    }
  }
  return { duration, events, baseline: { kind: "none" } };
}

/** Complete heart block: atria and ventricles each at their own regular rate. */
export function dissociatedTimeline(
  atrialRate: number,
  ventricularRate: number,
  origin: "supraventricular" | "ventricular",
  duration: number,
): Timeline {
  const events: StripEvent[] = [];
  for (let p = 0.25; p < duration - 0.1; p += 60 / atrialRate) {
    events.push({ kind: "p", time: p, conducted: false });
  }
  for (let q = 0.6; q < duration - 0.1; q += 60 / ventricularRate) {
    events.push({ kind: "qrs", time: q, origin });
  }
  events.sort((a, b) => a.time - b.time);
  return { duration, events, baseline: { kind: "none" } };
}

/** Atrial fibrillation: no P waves, irregularly irregular QRS complexes. */
export function fibrillationTimeline(meanRate: number, duration: number, seed: number): Timeline {
  const random = seededRandom(seed);
  const mean = 60 / meanRate;
  const events: StripEvent[] = [];
  // RR intervals drawn uniformly from ±40 % of the mean: no two in a row alike.
  for (let q = 0.2 + random() * 0.3; q < duration - 0.1; q += mean * (0.6 + random() * 0.8)) {
    events.push({ kind: "qrs", time: q, origin: "supraventricular" });
  }
  return { duration, events, baseline: { kind: "fibrillation", amp: 0.08, seed } };
}

/** Atrial flutter with fixed AV conduction (`ratio` flutter waves per QRS). */
export function flutterTimeline(atrialRate: number, ratio: number, duration: number): Timeline {
  const rr = (60 / atrialRate) * ratio;
  const events: StripEvent[] = [];
  for (let q = 0.4; q < duration - 0.1; q += rr) {
    events.push({ kind: "qrs", time: q, origin: "supraventricular" });
  }
  return {
    duration,
    events,
    baseline: { kind: "flutter", rate: atrialRate, amp: -0.15, phase: 0.05 },
  };
}

/** Ventricular tachycardia, with independent (dissociated) P waves. */
export function ventricularTachycardiaTimeline(
  rate: number,
  atrialRate: number,
  duration: number,
): Timeline {
  const events: StripEvent[] = [];
  for (let q = 0.2; q < duration - 0.1; q += 60 / rate) {
    events.push({ kind: "qrs", time: q, origin: "ventricular" });
  }
  for (let p = 0.45; p < duration - 0.1; p += 60 / atrialRate) {
    events.push({ kind: "p", time: p, conducted: false });
  }
  events.sort((a, b) => a.time - b.time);
  return { duration, events, baseline: { kind: "none" } };
}

/** Ventricular fibrillation: no organised complexes at all. */
export function ventricularFibrillationTimeline(duration: number, seed: number): Timeline {
  return { duration, events: [], baseline: { kind: "vf", amp: 1.6, seed } };
}

/* ---- Measurements (what a reader would measure on the strip) ------------- */

const qrsTimes = (timeline: Timeline) =>
  timeline.events.filter((e) => e.kind === "qrs").map((e) => e.time);

/** RR intervals in seconds. */
export function rrIntervals(timeline: Timeline): number[] {
  const times = qrsTimes(timeline);
  return times.slice(1).map((time, i) => time - times[i]!);
}

/** Ventricular rate, beats per minute, from the mean RR interval. */
export function ventricularRate(timeline: Timeline): number {
  const rr = rrIntervals(timeline);
  if (rr.length === 0) return 0;
  return 60 / (rr.reduce((a, b) => a + b, 0) / rr.length);
}

/** Atrial rate, from P waves, per minute. */
export function atrialRate(timeline: Timeline): number {
  const ps = timeline.events.filter((e) => e.kind === "p").map((e) => e.time);
  if (ps.length < 2) return 0;
  return 60 / ((ps.at(-1)! - ps[0]!) / (ps.length - 1));
}

/** Each conducted P wave's PR interval, seconds, in order. */
export function prIntervals(timeline: Timeline): number[] {
  const prs: number[] = [];
  const events = timeline.events;
  for (let i = 0; i < events.length; i++) {
    const event = events[i]!;
    if (event.kind !== "p" || !event.conducted) continue;
    const next = events.slice(i + 1).find((e) => e.kind === "qrs");
    if (next) prs.push(next.time - event.time);
  }
  return prs;
}

/** QTc by Bazett: QT / √RR (both in seconds). */
export function bazett(qtSeconds: number, rrSeconds: number): number {
  return qtSeconds / Math.sqrt(rrSeconds);
}
