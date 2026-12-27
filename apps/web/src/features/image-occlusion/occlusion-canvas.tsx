"use client";

import { cn } from "@medos/ui";
import { type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from "react";

import { type Mask, type MaskState, type Rect, isUsableDrag, nudge, rectFromDrag } from "./model";

/*
 * An image with masks laid over it. Masks are positioned in percentages so
 * they track the image at any size. In edit mode a drag on the image draws a
 * new mask, and a selected mask moves with the arrow keys (Shift resizes).
 */

const ARROWS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

const position = (rect: Rect) => ({
  left: `${rect.x * 100}%`,
  top: `${rect.y * 100}%`,
  width: `${rect.w * 100}%`,
  height: `${rect.h * 100}%`,
});

export interface StudyMask {
  mask: Mask;
  state: MaskState;
}

export function OcclusionCanvas({
  image,
  aspectRatio,
  studyMasks,
  edit,
  label,
}: {
  /** The picture itself, drawn to fill the box. */
  image: ReactNode;
  /** Width / height of the image. */
  aspectRatio: number;
  studyMasks?: readonly StudyMask[];
  edit?: {
    masks: readonly Mask[];
    selectedId: string | null;
    onSelect: (id: string | null) => void;
    onDraw: (rect: Rect) => void;
    onChange: (id: string, rect: Rect) => void;
    maskName: (index: number) => string;
  };
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{
    from: { x: number; y: number };
    to: { x: number; y: number };
  } | null>(null);

  const pointAt = (event: PointerEvent<HTMLElement>) => {
    const bounds = box.current?.getBoundingClientRect();
    if (!bounds || bounds.width === 0 || bounds.height === 0) return { x: 0, y: 0 };
    return {
      x: (event.clientX - bounds.left) / bounds.width,
      y: (event.clientY - bounds.top) / bounds.height,
    };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!edit || event.button !== 0 || event.target !== event.currentTarget) return;
    const point = pointAt(event);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDrag({ from: point, to: point });
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag) setDrag({ ...drag, to: pointAt(event) });
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag || !edit) return;
    const rect = rectFromDrag(drag.from, pointAt(event));
    setDrag(null);
    if (isUsableDrag(rect)) edit.onDraw(rect);
    else edit.onSelect(null);
  };

  const onMaskKey = (event: KeyboardEvent<HTMLButtonElement>, mask: Mask) => {
    if (!edit || !ARROWS.has(event.key)) return;
    event.preventDefault();
    edit.onChange(
      mask.id,
      nudge(mask, event.key as Parameters<typeof nudge>[1], { resize: event.shiftKey }),
    );
  };

  const draft = drag ? rectFromDrag(drag.from, drag.to) : null;

  return (
    <div
      ref={box}
      className="relative w-full overflow-hidden rounded-lg border border-border bg-[#fbfaf7] select-none"
      style={{ aspectRatio: String(aspectRatio) }}
    >
      <div className="pointer-events-none absolute inset-0 [&>img]:h-full [&>img]:w-full [&>img]:object-fill">
        {image}
      </div>

      {studyMasks?.map(({ mask, state }) =>
        state === "visible" ? null : (
          <div
            key={mask.id}
            data-state={state}
            data-testid={`mask-${state}`}
            aria-hidden={state === "covered" ? true : undefined}
            className={cn(
              "absolute flex items-center justify-center rounded-[3px] text-[12px] font-bold",
              state === "covered" && "border border-[#b9852a] bg-[#f3c96b]",
              state === "target" && "border-2 border-[#9a2f1d] bg-[#e4664c] text-white",
              state === "revealed" && "border-2 border-[#e4664c] bg-transparent",
            )}
            style={position(mask)}
          >
            {state === "target" ? "?" : null}
          </div>
        ),
      )}

      {edit ? (
        <div
          role="application"
          aria-label={label}
          className="absolute inset-0 cursor-crosshair touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => setDrag(null)}
        >
          {edit.masks.map((mask, index) => {
            const selected = edit.selectedId === mask.id;
            return (
              <button
                key={mask.id}
                type="button"
                aria-label={edit.maskName(index)}
                aria-pressed={selected}
                onClick={() => edit.onSelect(mask.id)}
                onKeyDown={(event) => onMaskKey(event, mask)}
                className={cn(
                  "absolute flex items-center justify-center rounded-[3px] border bg-[#f3c96b]/80 text-[11px] font-bold text-[#5c3b06]",
                  selected
                    ? "z-10 border-2 border-[#9a2f1d] ring-2 ring-[#e4664c]/40"
                    : "border-[#b9852a]",
                )}
                style={position(mask)}
              >
                {index + 1}
              </button>
            );
          })}
          {draft ? (
            <div
              aria-hidden="true"
              className="absolute border-2 border-dashed border-[#9a2f1d] bg-[#e4664c]/20"
              style={position(draft)}
            />
          ) : null}
        </div>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );
}
