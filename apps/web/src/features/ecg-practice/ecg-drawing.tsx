import { useMemo } from "react";

import { drawPattern, gridPath } from "./drawing";
import type { EcgPattern } from "./patterns";

interface EcgDrawingProps {
  pattern: EcgPattern;
  /** Accessible name. In quiz mode it must not give the answer away. */
  label: string;
}

/** An ECG pattern on standard paper: 1 mm small squares, 5 mm large squares. */
export function EcgDrawing({ pattern, label }: EcgDrawingProps) {
  const drawing = useMemo(() => drawPattern(pattern), [pattern]);
  const minor = useMemo(() => gridPath(drawing.width, drawing.height, 1), [drawing]);
  const major = useMemo(() => gridPath(drawing.width, drawing.height, 5), [drawing]);

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${drawing.width} ${drawing.height}`}
        className="block h-auto w-full min-w-[640px]"
        preserveAspectRatio="xMinYMin meet"
      >
        <path d={minor} className="stroke-danger/15" strokeWidth={0.08} fill="none" />
        <path d={major} className="stroke-danger/35" strokeWidth={0.18} fill="none" />
        {drawing.panels.map((panel) => (
          <g key={`${panel.lead}-${panel.x}-${panel.y}`}>
            <text
              x={panel.x + 1.2}
              y={panel.y + 4}
              className="fill-fg-muted"
              fontSize={3}
              fontWeight={600}
            >
              {panel.lead}
            </text>
            <path
              d={panel.path}
              className="stroke-fg"
              strokeWidth={0.35}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
