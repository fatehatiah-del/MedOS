"use client";

import { PageHeader } from "@medos/ui";
import Link from "next/link";

import { useT } from "@/i18n/locale";

import { ImageOcclusionApp } from "./image-occlusion-app";

export function ImageOcclusionPage() {
  const t = useT();
  return (
    <div className="space-y-8">
      <PageHeader
        title={t("io.title")}
        description={t("io.description")}
        actions={
          <Link
            href="/flashcards"
            className="text-[13.5px] font-medium text-accent hover:underline"
          >
            {t("nav.flashcards")}
          </Link>
        }
      />
      <ImageOcclusionApp />
    </div>
  );
}
