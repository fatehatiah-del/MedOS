"use client";

import type { Locale } from "@/i18n/catalog";

import { DiagramSvg } from "./diagram-svg";
import { findDiagram } from "./diagrams";
import type { OcclusionImage as Image } from "./model";

/** The picture behind a set: a bundled diagram in `locale`, or the uploaded image. */
export function OcclusionImage({
  image,
  locale,
  alt,
}: {
  image: Image;
  locale: Locale;
  alt: string;
}) {
  if (image.kind === "upload") {
    // eslint-disable-next-line @next/next/no-img-element -- a local data: URL; next/image adds nothing here.
    return <img src={image.dataUrl} alt={alt} draggable={false} />;
  }
  const diagram = findDiagram(image.diagramId);
  return diagram ? <DiagramSvg diagram={diagram} locale={locale} title={alt} /> : null;
}

/** Width / height of a set's image, for laying masks over it. */
export function imageAspectRatio(image: Image): number {
  if (image.kind === "upload") return image.width / image.height;
  const diagram = findDiagram(image.diagramId);
  return diagram ? diagram.width / diagram.height : 4 / 3;
}
