import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";

import { PatternPractice } from "@/features/ecg-practice/pattern-practice";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Pattern Practice" };

export default async function PatternPracticePage() {
  await requireUser();
  return (
    <div className="space-y-8">
      <PageHeader
        title="Pattern Practice"
        description="Learn to recognise ECG patterns, read every ECG the same systematic way, and quiz yourself. Scores stay in this browser."
      />
      <PatternPractice />
    </div>
  );
}
