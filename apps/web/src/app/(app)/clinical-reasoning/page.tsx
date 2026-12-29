import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";

import { ClinicalReasoning } from "@/features/clinical-reasoning/clinical-reasoning";
import { isReasoningTool } from "@/features/clinical-reasoning/tools";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Clinical Reasoning" };

interface ClinicalReasoningPageProps {
  searchParams: Promise<{ tool?: string | string[] }>;
}

/** Differential diagnosis practice, an 8-minute OSCE station with examiner checklist and a branching case simulator. */
export default async function ClinicalReasoningPage({ searchParams }: ClinicalReasoningPageProps) {
  // The page holds no server data, but every private page checks the session itself.
  await requireUser();
  const query = (await searchParams).tool;
  const requested = Array.isArray(query) ? query[0] : query;
  return (
    <div className="space-y-8">
      <PageHeader
        title="Clinical Reasoning"
        description="Spot the red flags, rank the differentials and choose the first test, run an 8-minute OSCE station against a weighted checklist, or work a branching case from presenting complaint to management."
      />
      <ClinicalReasoning initialTool={isReasoningTool(requested) ? requested : "ddx"} />
    </div>
  );
}
