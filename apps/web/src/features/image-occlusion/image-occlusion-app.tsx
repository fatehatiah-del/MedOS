"use client";

import type { ReviewRating } from "@medos/fsrs";
import { Button, Notice, Surface } from "@medos/ui";
import { HardDrive, Upload } from "lucide-react";
import { type ChangeEvent, useId, useMemo, useState, useSyncExternalStore } from "react";

import { useLocale, useT } from "@/i18n/locale";

import { DIAGRAMS, findDiagram, presetMasks } from "./diagrams";
import { DiagramSvg } from "./diagram-svg";
import { type EditorValue, OcclusionEditor } from "./editor";
import { newId } from "./ids";
import {
  type OcclusionImage as Image,
  type OcclusionSet,
  createSet,
  rateMask,
  setCounts,
  updateSet,
} from "./model";
import { OcclusionStudy } from "./study-runner";
import {
  MAX_UPLOAD_BYTES,
  type OcclusionStore,
  UPLOAD_TYPES,
  checkUpload,
  createOcclusionStore,
  formatBytes,
} from "./storage";

/*
 * The image occlusion workspace: the user's sets, the bundled diagrams, an
 * upload, the editor and a study session, all on one page. Sets are saved in
 * this browser only.
 */

type View =
  | { kind: "list" }
  | { kind: "new"; image: Image; initial: EditorValue }
  | { kind: "edit"; setId: string }
  | { kind: "study"; setId: string };

function readImage(file: File): Promise<Extract<Image, { kind: "upload" }>> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const probe = new window.Image();
      probe.onload = () =>
        resolve({
          kind: "upload",
          dataUrl,
          name: file.name,
          width: probe.naturalWidth || 800,
          height: probe.naturalHeight || 600,
        });
      probe.onerror = () => reject(new Error("unreadable"));
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ImageOcclusionApp({
  store: injected,
  now = () => new Date(),
}: {
  /** For tests; defaults to this browser's localStorage. */
  store?: OcclusionStore;
  now?: () => Date;
}) {
  const t = useT();
  const locale = useLocale();
  const uploadId = useId();
  const store = useMemo(() => injected ?? createOcclusionStore(), [injected]);
  // The server renders no sets: they exist only in this browser.
  const sets = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const [view, setView] = useState<View>({ kind: "list" });
  const [message, setMessage] = useState<string | null>(null);

  const persist = (next: readonly OcclusionSet[]): boolean => store.save(next);

  const startFromDiagram = (diagramId: string) => {
    const diagram = findDiagram(diagramId);
    if (!diagram) return;
    setMessage(null);
    setView({
      kind: "new",
      image: { kind: "bundled", diagramId },
      initial: { title: diagram.title[locale], mode: "hide-all", masks: presetMasks(diagram) },
    });
  };

  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = checkUpload(file);
    if (problem) {
      setMessage(
        problem === "size"
          ? t("io.uploadTooLarge", { size: formatBytes(MAX_UPLOAD_BYTES) })
          : t("io.uploadType"),
      );
      return;
    }
    try {
      const image = await readImage(file);
      setMessage(null);
      setView({
        kind: "new",
        image,
        initial: { title: file.name.replace(/\.[^.]+$/, ""), mode: "hide-one", masks: [] },
      });
    } catch {
      setMessage(t("io.uploadFailed"));
    }
  };

  const remove = (set: OcclusionSet) => {
    if (!window.confirm(t("io.deleteConfirm", { title: set.title }))) return;
    if (!persist(sets.filter((entry) => entry.id !== set.id))) setMessage(t("io.saveFailed"));
  };

  if (view.kind === "new" || view.kind === "edit") {
    const existing = view.kind === "edit" ? sets.find((set) => set.id === view.setId) : undefined;
    const image = view.kind === "new" ? view.image : existing?.image;
    if (!image) return null;
    const initial =
      view.kind === "new"
        ? view.initial
        : { title: existing!.title, mode: existing!.mode, masks: existing!.masks };
    return (
      <OcclusionEditor
        key={view.kind === "edit" ? view.setId : "new"}
        image={image}
        initial={initial}
        saveError={message}
        onCancel={() => {
          setMessage(null);
          setView({ kind: "list" });
        }}
        onSave={(value) => {
          const next = existing
            ? sets.map((set) => (set.id === existing.id ? updateSet(set, value, now()) : set))
            : [...sets, createSet({ ...value, image }, now(), newId())];
          if (persist(next)) {
            setMessage(null);
            setView({ kind: "list" });
          } else {
            setMessage(t("io.saveFailed"));
          }
        }}
      />
    );
  }

  if (view.kind === "study") {
    const set = sets.find((entry) => entry.id === view.setId);
    if (!set) return null;
    return (
      <OcclusionStudy
        key={set.id}
        set={set}
        now={now}
        onDone={() => setView({ kind: "list" })}
        onRate={(maskId: string, rating: ReviewRating) => {
          const all = store.getSnapshot();
          const latest = all.find((entry) => entry.id === set.id) ?? set;
          const updated = rateMask(latest, maskId, rating, now());
          return persist(all.map((entry) => (entry.id === set.id ? updated : entry)))
            ? updated
            : null;
        }}
      />
    );
  }

  const at = now();
  return (
    <div className="space-y-8">
      <Notice icon={<HardDrive />} title={t("io.title")}>
        {t("io.deviceNote")}
      </Notice>

      {message ? (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      ) : null}

      <section aria-labelledby="io-sets" className="space-y-3">
        <h2 id="io-sets" className="font-display text-[1.15rem] font-semibold text-fg">
          {t("io.yourSets")}
        </h2>
        {sets.length === 0 ? (
          <p className="text-[13.5px] text-fg-subtle">{t("io.noSets")}</p>
        ) : (
          <ul className="grid gap-2 @2xl:grid-cols-2">
            {sets.map((set) => {
              const counts = setCounts(set, at);
              return (
                <li key={set.id}>
                  <Surface padding="md" className="space-y-2">
                    <p className="text-[15px] font-medium text-fg">{set.title}</p>
                    <p className="text-[13px] text-fg-muted">
                      {t("io.counts", {
                        total: counts.total,
                        due: counts.due,
                        fresh: counts.fresh,
                      })}{" "}
                      · {t(`io.mode.${set.mode}`)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setView({ kind: "study", setId: set.id })}
                        aria-label={`${t("io.study")}: ${set.title}`}
                      >
                        {t("io.study")}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setView({ kind: "edit", setId: set.id })}
                        aria-label={`${t("io.edit")}: ${set.title}`}
                      >
                        {t("io.edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => remove(set)}
                        aria-label={`${t("io.delete")}: ${set.title}`}
                      >
                        {t("io.delete")}
                      </Button>
                    </div>
                  </Surface>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="io-new" className="space-y-3">
        <h2 id="io-new" className="font-display text-[1.15rem] font-semibold text-fg">
          {t("io.newSet")}
        </h2>
        <div className="space-y-1.5">
          <label
            htmlFor={uploadId}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-[13.5px] font-medium text-fg shadow-xs focus-within:ring-2 focus-within:ring-accent hover:bg-subtle"
          >
            <Upload aria-hidden="true" className="size-4" />
            {t("io.upload")}
            <input
              id={uploadId}
              type="file"
              accept={UPLOAD_TYPES.join(",")}
              onChange={onUpload}
              className="sr-only"
            />
          </label>
          <p className="text-[12.5px] text-fg-subtle">
            {t("io.uploadHint", { size: formatBytes(MAX_UPLOAD_BYTES) })}
          </p>
        </div>

        <h3 className="pt-2 text-sm font-semibold text-fg">{t("io.bundled")}</h3>
        <p className="text-[13px] text-fg-muted">
          {t("io.bundledNote")} {locale === "de" ? t("io.translationNote") : null}
        </p>
        <ul className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {DIAGRAMS.map((diagram) => (
            <li key={diagram.id}>
              <Surface padding="md" className="space-y-2">
                <div className="overflow-hidden rounded-md border border-border">
                  <DiagramSvg diagram={diagram} locale={locale} title={diagram.title[locale]} />
                </div>
                <p className="text-[14.5px] font-medium text-fg">{diagram.title[locale]}</p>
                <p className="text-[12.5px] text-fg-muted">{diagram.description[locale]}</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => startFromDiagram(diagram.id)}
                  aria-label={`${t("io.useDiagram")}: ${diagram.title[locale]}`}
                >
                  {t("io.useDiagram")}
                </Button>
              </Surface>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
