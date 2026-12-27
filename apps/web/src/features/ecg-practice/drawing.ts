import { LEADS, type LeadName, TWELVE_LEAD_LAYOUT } from "./leads";
import type { EcgPattern } from "./patterns";
import { SAMPLE_RATE, synthesize } from "./waveform";

/*
 * Geometry of the ECG drawings, in millimetres of ECG paper at the standard
 * 25 mm/s and 10 mm/mV. The SVG uses millimetres as its user units, so one
 * small square of the grid is exactly 1 × 1 unit.
 */

export const MM_PER_SECOND = 25;
export const MM_PER_MV = 10;

/** Height of one lead's row; the baseline is in the middle, so ±1.5 mV fits. */
export const ROW_MM = 30;

export interface LeadPanel {
  lead: LeadName;
  /** Top-left corner of the panel, mm. */
  x: number;
  y: number;
  width: number;
  /** SVG path data of the trace, in the drawing's coordinates. */
  path: string;
}

export interface EcgDrawing {
  width: number;
  height: number;
  panels: LeadPanel[];
}

/** A trace from `samples[from..to)`, starting at x (mm) on a baseline at y (mm). */
export function tracePath(
  samples: Float64Array,
  from: number,
  to: number,
  x: number,
  baselineY: number,
): string {
  const half = ROW_MM / 2 - 0.5;
  const parts: string[] = [];
  for (let i = from; i < to && i < samples.length; i++) {
    const px = x + ((i - from) / SAMPLE_RATE) * MM_PER_SECOND;
    // Clamp so a very tall complex stays inside its own row.
    const mv = Math.max(-half, Math.min(half, samples[i]! * MM_PER_MV));
    parts.push(`${i === from ? "M" : "L"}${px.toFixed(2)} ${(baselineY - mv).toFixed(2)}`);
  }
  return parts.join("");
}

/** Path data for the grid lines every `step` mm over a width × height area. */
export function gridPath(width: number, height: number, step: number): string {
  const parts: string[] = [];
  for (let x = 0; x <= width + 1e-9; x += step) parts.push(`M${x} 0V${height}`);
  for (let y = 0; y <= height + 1e-9; y += step) parts.push(`M0 ${y}H${width}`);
  return parts.join("");
}

/** A single-lead rhythm strip over the whole timeline. */
function stripDrawing(pattern: EcgPattern, lead: LeadName): EcgDrawing {
  const shape = pattern.leads[lead];
  if (!shape) throw new Error(`Pattern ${pattern.id} has no shape for lead ${lead}.`);
  const samples = synthesize(pattern.timeline, shape);
  const width = pattern.timeline.duration * MM_PER_SECOND;
  return {
    width,
    height: ROW_MM,
    panels: [
      { lead, x: 0, y: 0, width, path: tracePath(samples, 0, samples.length, 0, ROW_MM / 2) },
    ],
  };
}

/**
 * The usual 3 × 4 layout: each column shows a quarter of the timeline, so
 * every lead is drawn from the same beats at the time it would be recorded.
 */
function twelveLeadDrawing(pattern: EcgPattern): EcgDrawing {
  const columns = TWELVE_LEAD_LAYOUT[0]!.length;
  const seconds = pattern.timeline.duration / columns;
  const columnWidth = seconds * MM_PER_SECOND;
  const perColumn = Math.round(seconds * SAMPLE_RATE);
  const panels: LeadPanel[] = [];
  TWELVE_LEAD_LAYOUT.forEach((row, r) => {
    row.forEach((lead, c) => {
      const shape = pattern.leads[lead];
      if (!shape) throw new Error(`Pattern ${pattern.id} has no shape for lead ${lead}.`);
      const samples = synthesize(pattern.timeline, shape);
      const x = c * columnWidth;
      const y = r * ROW_MM;
      panels.push({
        lead,
        x,
        y,
        width: columnWidth,
        path: tracePath(samples, c * perColumn, (c + 1) * perColumn, x, y + ROW_MM / 2),
      });
    });
  });
  return { width: columns * columnWidth, height: TWELVE_LEAD_LAYOUT.length * ROW_MM, panels };
}

export function drawPattern(pattern: EcgPattern): EcgDrawing {
  return pattern.display.kind === "strip"
    ? stripDrawing(pattern, pattern.display.lead)
    : twelveLeadDrawing(pattern);
}

/** Every lead a 12-lead pattern must define. */
export const REQUIRED_TWELVE_LEADS: readonly LeadName[] = LEADS;
