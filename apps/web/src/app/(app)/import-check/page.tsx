import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";

import { ImportCheckPanel } from "@/features/import-check/import-check-panel";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Check a deck file" };

export default async function ImportCheckPage() {
  await requireUser();
  return (
    <div className="space-y-8">
      <PageHeader
        title="Check a deck file"
        description="Validate a MedOS deck file (flashcards and multiple-choice questions) and preview it before importing. Every problem is listed with its line and column."
      />
      <ImportCheckPanel />
    </div>
  );
}
