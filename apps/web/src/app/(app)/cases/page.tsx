import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";

import { CaseLibrary } from "@/features/clinical-case/case-library";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Clinical cases" };

/** Clinical case vignettes and OSCE stations imported from the user's own case files. */
export default async function CasesPage() {
  // The page holds no server data, but every private page checks the session itself.
  await requireUser();
  return (
    <div className="space-y-8">
      <PageHeader
        title="Clinical cases"
        description="Work through a case from history to management, with hints when you need them, or run it as a timed OSCE station and mark it against its rubric."
      />
      <CaseLibrary />
    </div>
  );
}
