"use client";

import { cn } from "@medos/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useId } from "react";

import { CourseMark } from "@/components/course-mark";
import {
  type NavCourse,
  PRIMARY_NAV,
  SETTINGS_NAV,
  activeHref,
  courseHref,
} from "@/config/navigation";
import { LanguageToggle } from "@/i18n/language-toggle";
import { navLabel, useT } from "@/i18n/locale";

interface NavLinkProps {
  href: string;
  label: string;
  icon: ReactNode;
  active: boolean;
  /** Shown as a native tooltip when labels are visually hidden. */
  showTitle: boolean;
  onNavigate?: () => void;
}

function NavLink({ href, label, icon, active, showTitle, onNavigate }: NavLinkProps) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={showTitle ? label : undefined}
      className={cn(
        "flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium transition-[color,background-color,box-shadow] duration-150 rail:justify-center rail:px-0",
        active
          ? "bg-surface text-fg shadow-xs ring-1 ring-border [&_svg]:text-accent"
          : "text-fg-muted hover:bg-hover hover:text-fg",
      )}
    >
      <span className="flex size-5 shrink-0 items-center justify-center [&_svg]:size-[17px]">
        {icon}
      </span>
      <span className="truncate rail:sr-only">{label}</span>
    </Link>
  );
}

export interface SidebarNavProps {
  /** The signed-in user's courses, in display order. */
  courses: readonly NavCourse[];
  /** True when labels are collapsed to an icon rail. */
  collapsed?: boolean;
  /** Called after a link is activated, e.g. to close the mobile drawer. */
  onNavigate?: () => void;
  /** Accessible name; must be unique when several navigations are rendered. Defaults to "Main". */
  label?: string;
  /** Control shown beside Settings in the pinned footer, e.g. the collapse toggle. */
  footerAction?: ReactNode;
}

/**
 * Primary destinations and course shortcuts scroll if the window is short;
 * Settings stays pinned at the bottom.
 */
export function SidebarNav({
  courses,
  collapsed = false,
  onNavigate,
  label,
  footerAction,
}: SidebarNavProps) {
  const t = useT();
  const pathname = usePathname();
  const coursesLabelId = useId();
  const current = activeHref(pathname, [
    ...PRIMARY_NAV.map((item) => item.href),
    ...courses.map((course) => courseHref(course.slug)),
    SETTINGS_NAV.href,
  ]);
  const shared = { showTitle: collapsed, onNavigate };

  return (
    <nav aria-label={label ?? t("nav.main")} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 pt-2 pb-3">
        <ul className="space-y-0.5">
          {PRIMARY_NAV.map(({ href, label: itemLabel, icon: Icon }) => (
            <li key={href}>
              <NavLink
                href={href}
                label={navLabel(t, href, itemLabel)}
                icon={<Icon aria-hidden="true" strokeWidth={1.75} />}
                active={current === href}
                {...shared}
              />
            </li>
          ))}
        </ul>

        <div>
          <p
            id={coursesLabelId}
            className="px-2.5 pb-1.5 text-[12px] font-medium text-fg-subtle rail:sr-only"
          >
            {t("nav.coursesHeading")}
          </p>
          <div aria-hidden="true" className="mx-2 mb-3 hidden h-px bg-border rail:block" />
          <ul aria-labelledby={coursesLabelId} className="space-y-0.5">
            {courses.map((course) => {
              const href = courseHref(course.slug);
              return (
                <li key={course.slug}>
                  <NavLink
                    href={href}
                    label={course.shortName}
                    icon={<CourseMark token={course.colorToken} />}
                    active={current === href}
                    {...shared}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 px-3 py-3 rail:flex-col rail:gap-0.5">
        <ul className="min-w-0 flex-1 rail:w-full">
          <li>
            <NavLink
              href={SETTINGS_NAV.href}
              label={navLabel(t, SETTINGS_NAV.href, SETTINGS_NAV.label)}
              icon={<SETTINGS_NAV.icon aria-hidden="true" strokeWidth={1.75} />}
              active={current === SETTINGS_NAV.href}
              {...shared}
            />
          </li>
        </ul>
        <LanguageToggle className="rail:hidden" />
        {footerAction}
      </div>
    </nav>
  );
}
