"use client";

import { Surface } from "@medos/ui";
import { ImageIcon } from "lucide-react";
import Link from "next/link";

import { useT } from "@/i18n/locale";

/** The entry point to image occlusion from the Flashcards page. */
export function ImageOcclusionLink() {
  const t = useT();
  return (
    <Link href="/flashcards/image-occlusion" className="block">
      <Surface
        padding="md"
        className="flex items-center gap-3 transition-colors duration-150 hover:bg-subtle/60"
      >
        <ImageIcon aria-hidden="true" className="size-5 shrink-0 text-accent" strokeWidth={1.75} />
        <span className="min-w-0">
          <span className="block text-[15px] font-medium text-fg">{t("io.link")}</span>
          <span className="block text-[13px] text-fg-muted">{t("io.linkHint")}</span>
        </span>
      </Surface>
    </Link>
  );
}
