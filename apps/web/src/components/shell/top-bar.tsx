import { CURRENT_SEMESTER } from "@medos/shared";

import { ThemeMenu } from "@/components/theme/theme-menu";
import type { NavCourse } from "@/config/navigation";
import { AskAI } from "@/features/ai/ask-ai";
import { ClinicalReference } from "@/features/clinical-reference/clinical-reference";
import { CommandPalette } from "@/features/command-palette/command-palette";
import { TimerPill } from "@/features/timer/timer-pill";
import { getAIProvider } from "@/server/ai";
import { getCurrentUser } from "@/server/session";

import { AccountMenu } from "./account-menu";
import { Brand } from "./brand";
import { MobileNav } from "./mobile-nav";

export async function TopBar({ courses }: { courses: readonly NavCourse[] }) {
  // Display only. Access is decided by each page, not by this component.
  const user = await getCurrentUser();
  const ai = getAIProvider();

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-md sm:px-6 lg:top-0 lg:rounded-t-xl lg:px-6">
      <MobileNav courses={courses} />
      <div className="lg:hidden">
        <Brand />
      </div>

      <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:flex-1 lg:justify-between">
        <CommandPalette courses={courses} />
        <div className="flex items-center gap-2">
          {user ? <ClinicalReference /> : null}
          {user ? <AskAI configured={ai.configured} providerLabel={ai.label} /> : null}
          {user ? <TimerPill /> : null}
          <p className="mr-1 hidden text-[13px] text-fg-subtle xl:block">
            {CURRENT_SEMESTER.label} · {CURRENT_SEMESTER.name}
          </p>
          <ThemeMenu />
          {user ? <AccountMenu displayName={user.displayName} email={user.email} /> : null}
        </div>
      </div>
    </header>
  );
}
