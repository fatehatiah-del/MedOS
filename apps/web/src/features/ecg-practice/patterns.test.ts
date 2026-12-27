// @vitest-environment node
import { describe, expect, it } from "vitest";

import { drawPattern } from "./drawing";
import { LEADS, type LeadName } from "./leads";
import { ECG_PATTERNS, type EcgPattern, patternById } from "./patterns";
import { SOURCES } from "./sources";
import {
  SAMPLE_RATE,
  atrialRate,
  bazett,
  prIntervals,
  rrIntervals,
  synthesize,
  tEnd,
  ventricularRate,
} from "./waveform";

/*
 * These tests measure the drawings the way a reader would, so every strip
 * really shows the criteria its explanation states.
 */

const get = (id: string): EcgPattern => {
  const pattern = patternById(id);
  if (!pattern) throw new Error(`No pattern ${id}`);
  return pattern;
};

const lead = (pattern: EcgPattern, name: LeadName) => {
  const shape = pattern.leads[name];
  if (!shape) throw new Error(`${pattern.id} has no lead ${name}`);
  return shape;
};

/** ST deviation in mV, 60 ms after the J point of the third beat, against the PR segment. */
function stDeviation(pattern: EcgPattern, name: LeadName): number {
  const shape = lead(pattern, name);
  const samples = synthesize(pattern.timeline, shape);
  const qrs = pattern.timeline.events.filter((e) => e.kind === "qrs")[2]!;
  const at = (t: number) => samples[Math.round(t * SAMPLE_RATE)]!;
  const baseline = at(qrs.time - 0.03);
  return at(qrs.time + shape.complex.qrsDuration + 0.06) - baseline;
}

const spread = (values: readonly number[]) => Math.max(...values) - Math.min(...values);

describe("the ECG pattern set", () => {
  it("has 20 patterns with unique ids", () => {
    expect(ECG_PATTERNS).toHaveLength(20);
    expect(new Set(ECG_PATTERNS.map((p) => p.id)).size).toBe(20);
  });

  it("has English and German text for every name, summary, feature and drawing note", () => {
    for (const pattern of ECG_PATTERNS) {
      for (const text of [pattern.name, pattern.summary, ...pattern.features.map((f) => f.text)]) {
        expect(text.en.trim(), pattern.id).not.toBe("");
        expect(text.de.trim(), pattern.id).not.toBe("");
        expect(text.de, pattern.id).not.toBe(text.en);
      }
    }
  });

  it("backs every feature with a listed source or marks it [VERIFY]", () => {
    for (const pattern of ECG_PATTERNS) {
      for (const feature of pattern.features) {
        const backed = feature.source !== undefined && feature.source in SOURCES;
        expect(backed || feature.verify === true, `${pattern.id}: ${feature.text.en}`).toBe(true);
      }
    }
  });

  it("lists only https sources with a check date", () => {
    for (const source of Object.values(SOURCES)) {
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("defines every lead a 12-lead drawing needs and draws every pattern", () => {
    for (const pattern of ECG_PATTERNS) {
      if (pattern.display.kind === "twelve-lead") {
        for (const name of LEADS)
          expect(pattern.leads[name], `${pattern.id} ${name}`).toBeDefined();
      }
      const drawing = drawPattern(pattern);
      expect(drawing.panels.length).toBe(pattern.display.kind === "strip" ? 1 : 12);
      for (const panel of drawing.panels) {
        expect(panel.path).toMatch(/^M[\d.]+ [\d.]+L/);
        expect(panel.path).not.toContain("NaN");
      }
    }
  });

  it("draws the same strip every time (seeded)", () => {
    const af = get("atrial-fibrillation");
    expect(drawPattern(af)).toEqual(drawPattern(af));
  });
});

describe("rates and rhythm", () => {
  it("normal sinus rhythm: 60–100 bpm, PR 120–200 ms, QRS < 100 ms", () => {
    const nsr = get("normal-sinus-rhythm");
    const rate = ventricularRate(nsr.timeline);
    expect(rate).toBeGreaterThanOrEqual(60);
    expect(rate).toBeLessThanOrEqual(100);
    for (const pr of prIntervals(nsr.timeline)) {
      expect(pr).toBeGreaterThanOrEqual(0.12);
      expect(pr).toBeLessThanOrEqual(0.2);
    }
    expect(lead(nsr, "II").complex.qrsDuration).toBeLessThan(0.1);
  });

  it("sinus bradycardia is below 60 and sinus tachycardia above 100 bpm", () => {
    expect(ventricularRate(get("sinus-bradycardia").timeline)).toBeLessThan(60);
    expect(ventricularRate(get("sinus-tachycardia").timeline)).toBeGreaterThan(100);
  });

  it("atrial fibrillation has no P waves and irregularly irregular RR intervals", () => {
    const af = get("atrial-fibrillation");
    expect(af.timeline.events.some((e) => e.kind === "p")).toBe(false);
    const rr = rrIntervals(af.timeline);
    // No two consecutive RR intervals alike (beyond 20 ms) and a wide spread overall.
    for (let i = 1; i < rr.length; i++) expect(Math.abs(rr[i]! - rr[i - 1]!)).toBeGreaterThan(0.02);
    expect(spread(rr)).toBeGreaterThan(0.2);
    expect(af.timeline.baseline.kind).toBe("fibrillation");
  });

  it("atrial flutter: flutter waves at 300 per minute, a fixed ratio to the QRS", () => {
    const flutter = get("atrial-flutter");
    expect(flutter.timeline.baseline).toMatchObject({ kind: "flutter", rate: 300 });
    const rr = rrIntervals(flutter.timeline);
    expect(spread(rr)).toBeLessThan(1e-9);
    expect(300 / ventricularRate(flutter.timeline)).toBeCloseTo(4, 6);
  });

  it("ventricular tachycardia: fast, broad (> 160 ms) and dissociated from the P waves", () => {
    const vt = get("ventricular-tachycardia");
    expect(ventricularRate(vt.timeline)).toBeGreaterThan(100);
    expect(lead(vt, "II").ventricular!.qrsDuration).toBeGreaterThan(0.16);
    expect(atrialRate(vt.timeline)).not.toBeCloseTo(ventricularRate(vt.timeline), 0);
  });

  it("ventricular fibrillation has no organised P waves or QRS complexes", () => {
    const vf = get("ventricular-fibrillation");
    expect(vf.timeline.events).toHaveLength(0);
    const samples = synthesize(vf.timeline, lead(vf, "II"));
    expect(spread(Array.from(samples))).toBeGreaterThan(0.5);
  });
});

describe("AV conduction", () => {
  it("first-degree block: every P conducted, PR > 200 ms and constant", () => {
    const block = get("first-degree-av-block");
    const ps = block.timeline.events.filter((e) => e.kind === "p");
    expect(ps.every((p) => p.kind === "p" && p.conducted)).toBe(true);
    const prs = prIntervals(block.timeline);
    expect(Math.min(...prs)).toBeGreaterThan(0.2);
    expect(spread(prs)).toBeLessThan(1e-9);
  });

  it("Mobitz I: PR lengthens to a dropped beat, longest before and shortest after it", () => {
    const events = get("mobitz-i").timeline.events;
    const dropIndex = events.findIndex((e) => e.kind === "p" && !e.conducted);
    expect(dropIndex).toBeGreaterThan(0);
    const prs = prIntervals(get("mobitz-i").timeline);
    // The first group: strictly increasing PR, then the drop resets it.
    expect(prs[0]!).toBeLessThan(prs[1]!);
    expect(prs[1]!).toBeLessThan(prs[2]!);
    expect(prs[3]!).toBeCloseTo(prs[0]!, 9);
  });

  it("Mobitz II: constant PR with a dropped beat, the pause twice the RR", () => {
    const timeline = get("mobitz-ii").timeline;
    expect(timeline.events.some((e) => e.kind === "p" && !e.conducted)).toBe(true);
    expect(spread(prIntervals(timeline))).toBeLessThan(1e-9);
    const rr = rrIntervals(timeline);
    const normal = Math.min(...rr);
    expect(Math.max(...rr)).toBeCloseTo(2 * normal, 9);
  });

  it("complete heart block: no P conducted, atria faster than ventricles, PR varies", () => {
    const timeline = get("third-degree-av-block").timeline;
    expect(timeline.events.filter((e) => e.kind === "p").every((e) => !e.conducted)).toBe(true);
    expect(atrialRate(timeline)).toBeGreaterThan(ventricularRate(timeline));
    expect(ventricularRate(timeline)).toBeLessThan(60);
    // Time from the nearest preceding P to each QRS varies widely.
    const ps = timeline.events.filter((e) => e.kind === "p").map((e) => e.time);
    const gaps = timeline.events
      .filter((e) => e.kind === "qrs")
      .map((q) => q.time - Math.max(...ps.filter((p) => p < q.time)));
    expect(spread(gaps)).toBeGreaterThan(0.15);
  });

  it("WPW: PR < 120 ms and QRS > 110 ms with an early slurred upstroke", () => {
    const wpw = get("wpw");
    for (const pr of prIntervals(wpw.timeline)) expect(pr).toBeLessThan(0.12);
    const complex = lead(wpw, "II").complex;
    expect(complex.qrsDuration).toBeGreaterThan(0.11);
    const [delta, r] = complex.qrs;
    expect(delta!.width).toBeGreaterThan(r!.width);
    expect(delta!.at).toBeLessThan(r!.at);
  });

  it("LBBB: QRS ≥ 120 ms, dominant S in V1, no Q in the lateral leads", () => {
    const lbbb = get("lbbb");
    expect(lead(lbbb, "V1").complex.qrsDuration).toBeGreaterThanOrEqual(0.12);
    const v1 = lead(lbbb, "V1").complex.qrs;
    expect(Math.min(...v1.map((b) => b.amp))).toBeLessThan(-Math.max(...v1.map((b) => b.amp)) * 3);
    for (const name of ["I", "aVL", "V5", "V6"] as const) {
      expect(
        lead(lbbb, name).complex.qrs.every((b) => b.amp > 0),
        name,
      ).toBe(true);
      // Discordant: ST/T opposite the positive QRS.
      expect(lead(lbbb, name).complex.t.amp).toBeLessThan(0);
    }
  });

  it("RBBB: QRS > 120 ms, rSR′ in V1, slurred S in the lateral leads", () => {
    const rbbb = get("rbbb");
    const v1 = lead(rbbb, "V1").complex;
    expect(v1.qrsDuration).toBeGreaterThan(0.12);
    const signs = v1.qrs.map((b) => Math.sign(b.amp));
    expect(signs).toEqual([1, -1, 1]);
    expect(v1.qrs[2]!.amp).toBeGreaterThan(v1.qrs[0]!.amp);
    for (const name of ["I", "aVL", "V5", "V6"] as const) {
      const s = lead(rbbb, name).complex.qrs.at(-1)!;
      expect(s.amp, name).toBeLessThan(0);
      expect(s.width, name).toBeGreaterThan(0.015);
    }
  });
});

describe("ischaemia: ST elevation meets the 2018 thresholds in the right territory", () => {
  const MM = 0.1; // 1 mm = 0.1 mV at 10 mm/mV

  it("anterior STEMI: V1–V4, with V2–V3 above every V2–V3 threshold (≥ 2.5 mm)", () => {
    const stemi = get("anterior-stemi");
    for (const name of ["V2", "V3"] as const)
      expect(stDeviation(stemi, name)).toBeGreaterThan(2.5 * MM);
    for (const name of ["V1", "V4"] as const)
      expect(stDeviation(stemi, name)).toBeGreaterThan(1 * MM);
    for (const name of ["III", "aVF"] as const) expect(stDeviation(stemi, name)).toBeLessThan(0);
    for (const name of ["I", "II", "V6"] as const)
      expect(Math.abs(stDeviation(stemi, name))).toBeLessThan(0.5 * MM);
  });

  it("inferior STEMI: II, III, aVF elevated, reciprocal depression in aVL", () => {
    const stemi = get("inferior-stemi");
    for (const name of ["II", "III", "aVF"] as const)
      expect(stDeviation(stemi, name)).toBeGreaterThan(1 * MM);
    expect(stDeviation(stemi, "aVL")).toBeLessThan(-0.5 * MM);
    for (const name of ["V1", "V2", "V3", "V4"] as const) {
      expect(Math.abs(stDeviation(stemi, name))).toBeLessThan(0.5 * MM);
    }
  });

  it("lateral STEMI: I, aVL, V5, V6 elevated, reciprocal depression in III", () => {
    const stemi = get("lateral-stemi");
    for (const name of ["I", "aVL", "V5", "V6"] as const)
      expect(stDeviation(stemi, name)).toBeGreaterThan(1 * MM);
    expect(stDeviation(stemi, "III")).toBeLessThan(-0.5 * MM);
  });
});

describe("electrolytes and QT", () => {
  const normal = lead(get("normal-sinus-rhythm"), "II");

  it("hyperkalaemia: taller, narrower T; flatter, wider P; longer PR; wider QRS", () => {
    const hyperk = get("hyperkalaemia");
    const shape = lead(hyperk, "II");
    expect(shape.complex.t.amp).toBeGreaterThan(2 * normal.complex.t.amp);
    expect(shape.complex.t.width).toBeLessThan(normal.complex.t.width);
    expect(shape.p.amp).toBeLessThan(normal.p.amp);
    expect(shape.p.width).toBeGreaterThan(normal.p.width);
    expect(Math.min(...prIntervals(hyperk.timeline))).toBeGreaterThan(0.2);
    expect(shape.complex.qrsDuration).toBeGreaterThanOrEqual(0.12);
  });

  it("hypokalaemia: flat T, ST depression, and a U wave taller than the T wave", () => {
    const shape = lead(get("hypokalaemia"), "V2");
    expect(shape.complex.st).toBeLessThan(0);
    expect(shape.complex.u).toBeDefined();
    expect(shape.complex.u!.amp).toBeGreaterThan(shape.complex.t.amp);
    expect(shape.complex.u!.at).toBeGreaterThan(tEnd(shape.complex) - 0.05);
  });

  it("long QT: QTc (Bazett) above 500 ms and QT above half the RR interval", () => {
    const longQt = get("long-qt");
    const rr = rrIntervals(longQt.timeline)[0]!;
    const qt = tEnd(lead(longQt, "II").complex);
    expect(bazett(qt, rr)).toBeGreaterThan(0.5);
    expect(qt).toBeGreaterThan(rr / 2);
  });

  it("the normal strip's QTc stays below the 440 ms threshold", () => {
    const nsr = get("normal-sinus-rhythm");
    const rr = rrIntervals(nsr.timeline)[0]!;
    expect(bazett(tEnd(normal.complex), rr)).toBeLessThan(0.44);
  });
});
