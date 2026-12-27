import type { Locale } from "@/i18n/catalog";

import { type Diagram, LABEL_FONT_SIZE, type Shape, type Tone } from "./diagrams/types";

/*
 * Draws a bundled diagram as inline SVG in the chosen language. The drawing
 * sits on its own light "paper" so colours read the same in light and dark
 * themes, like a printed figure.
 */

const PAPER = "#fbfaf7";
const INK = "#1f2328";

const STROKE: Record<Tone, string> = {
  outline: "#4b5563",
  nerve: "#c98a0b",
  artery: "#c2412d",
  vein: "#3866b0",
  cns: "#9ca3af",
  bone: "#8a7a5c",
  disc: "#5b8a72",
  muted: "#9ca3af",
};
const FILL: Record<Tone, string> = {
  outline: "#4b5563",
  nerve: "#f2d27a",
  artery: "#f1b5a8",
  vein: "#b5c9ec",
  cns: "#e5e7eb",
  bone: "#efe6d2",
  disc: "#cfe3d6",
  muted: "#e5e7eb",
};

function ShapeElement({ shape }: { shape: Shape }) {
  switch (shape.kind) {
    case "line":
      return (
        <line
          x1={shape.x1}
          y1={shape.y1}
          x2={shape.x2}
          y2={shape.y2}
          stroke={STROKE[shape.tone]}
          strokeWidth={shape.width ?? 2}
          strokeLinecap="round"
          strokeDasharray={shape.dashed ? "8 6" : undefined}
        />
      );
    case "path":
      return (
        <path
          d={shape.d}
          stroke={STROKE[shape.tone]}
          strokeWidth={shape.width ?? 2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={shape.fill ? FILL[shape.fill] : "none"}
          strokeDasharray={shape.dashed ? "10 7" : undefined}
        />
      );
    case "rect":
      return (
        <rect
          x={shape.x}
          y={shape.y}
          width={shape.w}
          height={shape.h}
          rx={shape.rx}
          stroke={STROKE[shape.tone]}
          strokeWidth={2}
          fill={shape.fill ? FILL[shape.fill] : "none"}
        />
      );
    case "ellipse":
      return (
        <ellipse
          cx={shape.cx}
          cy={shape.cy}
          rx={shape.rx}
          ry={shape.ry}
          stroke={STROKE[shape.tone]}
          strokeWidth={1.5}
          fill={shape.fill ? FILL[shape.fill] : "none"}
        />
      );
    case "leader":
      return (
        <line
          x1={shape.x1}
          y1={shape.y1}
          x2={shape.x2}
          y2={shape.y2}
          stroke="#6b7280"
          strokeWidth={1}
        />
      );
  }
}

export function DiagramSvg({
  diagram,
  locale,
  title,
}: {
  diagram: Diagram;
  locale: Locale;
  /** Accessible name for the drawing. */
  title: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${diagram.width} ${diagram.height}`}
      role="img"
      aria-label={title}
      className="block h-auto w-full"
      fontFamily="ui-sans-serif, system-ui, sans-serif"
    >
      <rect width={diagram.width} height={diagram.height} fill={PAPER} />
      {diagram.shapes.map((shape, index) => (
        <ShapeElement key={index} shape={shape} />
      ))}
      {diagram.captions?.map((caption, index) => (
        <text
          key={`caption-${index}`}
          x={caption.x}
          y={caption.y}
          textAnchor={caption.anchor}
          fontSize={11}
          fontWeight={600}
          letterSpacing="0.06em"
          fill="#6b7280"
          paintOrder="stroke"
          stroke={PAPER}
          strokeWidth={4}
        >
          {caption[locale].toUpperCase()}
        </text>
      ))}
      {diagram.labels.map((label) => (
        <text
          key={label.id}
          x={label.x}
          y={label.y}
          textAnchor={label.anchor}
          fontSize={LABEL_FONT_SIZE}
          fill={INK}
          paintOrder="stroke"
          stroke={PAPER}
          strokeWidth={4}
          strokeLinejoin="round"
          lang={locale}
        >
          {label[locale]}
        </text>
      ))}
    </svg>
  );
}
