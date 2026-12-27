"use client";

import { Button, Dialog, DialogContent, DialogTitle, DialogTrigger } from "@medos/ui";
import { Menu } from "lucide-react";
import { useState } from "react";

import type { NavCourse } from "@/config/navigation";
import { useT } from "@/i18n/locale";

import { Brand } from "./brand";
import { SidebarNav } from "./sidebar-nav";

/** Navigation drawer for tablet and mobile widths. */
export function MobileNav({ courses }: { courses: readonly NavCourse[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("nav.open")} className="-ml-2 lg:hidden">
          <Menu aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent
        placement="left"
        closeLabel={t("nav.close")}
        aria-describedby={undefined}
        className="flex flex-col border-border bg-canvas"
      >
        <DialogTitle className="sr-only">{t("nav.title")}</DialogTitle>
        <div className="flex h-14 shrink-0 items-center px-5">
          <Brand onNavigate={close} />
        </div>
        <SidebarNav courses={courses} label={t("nav.mainMenu")} onNavigate={close} />
      </DialogContent>
    </Dialog>
  );
}
