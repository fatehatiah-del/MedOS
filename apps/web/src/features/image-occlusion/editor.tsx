"use client";

import { Button, Input, cn } from "@medos/ui";
import { Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";

import type { MessageKey } from "@/i18n/catalog";
import { useLocale, useT } from "@/i18n/locale";

import { findDiagram, maskAnswer } from "./diagrams";
import { newId } from "./ids";
import {
  type Mask,
  OCCLUSION_MODES,
  type OcclusionImage as Image,
  type OcclusionMode,
  type Rect,
  type SetProblem,
  clampRect,
  validateSet,
} from "./model";
import { OcclusionCanvas } from "./occlusion-canvas";
import { OcclusionImage, imageAspectRatio } from "./occlusion-image";

/*
 * Draw and name masks over an image. Bundled diagrams arrive with one mask
 * per label already placed; their answers follow the interface language, so
 * they are not edited here.
 */

const PROBLEM_KEYS: Record<SetProblem, MessageKey> = {
  title: "io.needsTitle",
  mask: "io.needsMask",
  answer: "io.needsAnswer",
};

export interface EditorValue {
  title: string;
  mode: OcclusionMode;
  masks: Mask[];
}

export function OcclusionEditor({
  image,
  initial,
  onSave,
  onCancel,
  saveError,
}: {
  image: Image;
  initial: EditorValue;
  onSave: (value: EditorValue) => void;
  onCancel: () => void;
  saveError?: string | null;
}) {
  const t = useT();
  const locale = useLocale();
  const ids = useId();
  const [title, setTitle] = useState(initial.title);
  const [mode, setMode] = useState<OcclusionMode>(initial.mode);
  const [masks, setMasks] = useState<Mask[]>(initial.masks);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [problem, setProblem] = useState<SetProblem | null>(null);
  const diagram = image.kind === "bundled" ? findDiagram(image.diagramId) : undefined;

  const addMask = (rect: Rect) => {
    const mask: Mask = { id: newId(), ...clampRect(rect), label: "" };
    setMasks((current) => [...current, mask]);
    setSelectedId(mask.id);
  };
  const changeMask = (id: string, change: Partial<Mask>) =>
    setMasks((current) => current.map((mask) => (mask.id === id ? { ...mask, ...change } : mask)));
  const removeMask = (id: string) => {
    setMasks((current) => current.filter((mask) => mask.id !== id));
    setSelectedId((current) => (current === id ? null : current));
  };

  const save = () => {
    const found = validateSet({ title, masks });
    setProblem(found);
    if (!found) onSave({ title, mode, masks });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 @2xl:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={`${ids}-title`} className="block text-sm font-medium text-fg">
            {t("io.setTitle")}
          </label>
          <Input
            id={`${ids}-title`}
            value={title}
            maxLength={300}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-fg">{t("io.mode")}</legend>
          <div className="space-y-1">
            {OCCLUSION_MODES.map((option) => (
              <label key={option} className="flex items-start gap-2 text-[13.5px] text-fg">
                <input
                  type="radio"
                  name={`${ids}-mode`}
                  value={option}
                  checked={mode === option}
                  onChange={() => setMode(option)}
                  className="mt-1"
                />
                <span>
                  {t(`io.mode.${option}`)}
                  <span className="block text-[12.5px] text-fg-muted">
                    {t(`io.mode.${option}.hint`)}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="space-y-2">
        <p id={`${ids}-hint`} className="text-[13px] text-fg-muted">
          {t("io.masksHint")}
        </p>
        <OcclusionCanvas
          image={<OcclusionImage image={image} locale={locale} alt={t("io.imageAlt", { title })} />}
          aspectRatio={imageAspectRatio(image)}
          label={t("io.canvas")}
          edit={{
            masks,
            selectedId,
            onSelect: setSelectedId,
            onDraw: addMask,
            onChange: (id, rect) => changeMask(id, rect),
            maskName: (index) => t("io.mask", { number: index + 1 }),
          }}
        />
        <Button
          variant="secondary"
          size="sm"
          onClick={() => addMask({ x: 0.4, y: 0.45, w: 0.2, h: 0.06 })}
        >
          <Plus aria-hidden="true" />
          {t("io.addMask")}
        </Button>
      </div>

      <section aria-labelledby={`${ids}-masks`} className="space-y-2">
        <h2 id={`${ids}-masks`} className="text-sm font-semibold text-fg">
          {t("io.masks")} <span className="font-normal text-fg-subtle">({masks.length})</span>
        </h2>
        {masks.length === 0 ? (
          <p className="text-[13px] text-fg-subtle">{t("io.noMasks")}</p>
        ) : (
          <ol className="space-y-1.5">
            {masks.map((mask, index) => {
              const bundled = mask.labelId ? maskAnswer(diagram, mask, locale) : null;
              return (
                <li
                  key={mask.id}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-2 py-1.5",
                    selectedId === mask.id ? "border-accent/60 bg-subtle" : "border-border",
                  )}
                >
                  <span className="w-6 shrink-0 text-center text-[12.5px] font-semibold text-fg-muted tabular-nums">
                    {index + 1}
                  </span>
                  {bundled ? (
                    <span className="min-w-0 flex-1 truncate text-[13.5px] text-fg" lang={locale}>
                      {bundled.text}
                      {bundled.verify ? (
                        <span className="ml-1.5 text-[11.5px] font-semibold text-warning">
                          {t("io.verify")}
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    <Input
                      aria-label={t("io.maskAnswer", { number: index + 1 })}
                      value={mask.label}
                      maxLength={500}
                      onFocus={() => setSelectedId(mask.id)}
                      onChange={(event) => changeMask(mask.id, { label: event.target.value })}
                      className="h-8 flex-1"
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("io.removeMask", { number: index + 1 })}
                    onClick={() => removeMask(mask.id)}
                    className="size-8"
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {problem || saveError ? (
        <p role="alert" className="text-sm text-danger">
          {problem ? t(PROBLEM_KEYS[problem]) : saveError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={save}>
          {t("io.save")}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t("io.cancel")}
        </Button>
      </div>
    </div>
  );
}
