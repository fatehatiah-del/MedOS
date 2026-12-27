import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";

import { campusToday } from "@/features/calendar/load";
import { ExamCountdown } from "@/features/exam-countdown/exam-countdown";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Exam Countdown" };

/** Days left to each exam and the daily pace that covers its scope in time. */
export default async function ExamCountdownPage() {
  // The page holds no server data, but every private page checks the session itself.
  await requireUser();
  return (
    <div className="space-y-10">
      <PageHeader
        title="Exam Countdown"
        description="Add your exam dates and what is left to study. MedOS spreads the work over the days until each exam and keeps the last days for review."
      />
      <ExamCountdown today={campusToday()} />
    </div>
  );
}
