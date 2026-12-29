"use client";

import type { SystemLabel } from "@medos/study-engine";
import { EmptyState } from "@medos/ui";
import { Target } from "lucide-react";
import Link from "next/link";

import { useT } from "@/i18n/locale";

import { SYSTEM_KEYS } from "../weak-topic-heatmap/labels";
import { systemFilterHref } from "./system-filter";

/** "Showing only Pharm · Cardiovascular", with the way back to the whole queue. */
export function SystemFilterNotice({
  courseName,
  system,
}: {
  courseName: string | null;
  system: SystemLabel | null;
}) {
  const t = useT();
  const area = [courseName, system ? t(SYSTEM_KEYS[system]) : null].filter(Boolean).join(" · ");
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px] text-fg-muted">
      <span>{t("weak.filter.showing", { area })}</span>
      <Link href={systemFilterHref()} className="text-accent hover:underline">
        {t("weak.filter.clear")}
      </Link>
    </p>
  );
}

/** The queue is empty for the chosen area. */
export function SystemFilterEmpty() {
  const t = useT();
  return (
    <EmptyState
      icon={<Target />}
      title={t("weak.filter.emptyTitle")}
      description={t("weak.filter.emptyBody")}
    />
  );
}
