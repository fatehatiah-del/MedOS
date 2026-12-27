import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";

import { CalculatorWorkbench } from "@/features/clinical-calculators/workbench";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Clinical Calculators" };

interface CalculatorsPageProps {
  searchParams: Promise<{ calc?: string | string[] }>;
}

/** Bedside scores with their formula, working, bilingual interpretation and sources. */
export default async function CalculatorsPage({ searchParams }: CalculatorsPageProps) {
  // The page holds no server data, but every private page checks the session itself.
  await requireUser();
  const query = (await searchParams).calc;
  const initialId = Array.isArray(query) ? query[0] : query;
  return (
    <div className="space-y-8">
      <PageHeader
        title="Clinical Calculators"
        description="Scores and formulas you meet on the wards and in exams, with the working shown and the source of every cut-off."
      />
      <CalculatorWorkbench {...(initialId ? { initialId } : {})} />
    </div>
  );
}
