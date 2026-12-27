import {
  Calculator,
  CalendarClock,
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardCheck,
  Gauge,
  Headphones,
  HeartPulse,
  Layers,
  LibraryBig,
  ListChecks,
  type LucideIcon,
  MessageCircleQuestionMark,
  NotebookPen,
  RotateCcw,
  Search,
  Settings,
  Stethoscope,
  Sun,
  Target,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const PRIMARY_NAV: readonly NavItem[] = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/courses", label: "Courses", icon: LibraryBig },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/study-plan", label: "Study Plan", icon: ListChecks },
  { href: "/exam-countdown", label: "Exam Countdown", icon: CalendarClock },
  { href: "/review", label: "Review", icon: RotateCcw },
  { href: "/question-bank", label: "Question Bank", icon: MessageCircleQuestionMark },
  { href: "/flashcards", label: "Flashcards", icon: Layers },
  { href: "/smart-study", label: "Smart Study", icon: Target },
  { href: "/notebooks", label: "Notebooks", icon: NotebookPen },
  { href: "/clinical-reasoning", label: "Clinical Reasoning", icon: Stethoscope },
  { href: "/podcasts", label: "Podcasts", icon: Headphones },
  { href: "/pattern-practice", label: "Pattern Practice", icon: HeartPulse },
  { href: "/search", label: "Search", icon: Search },
  { href: "/statistics", label: "Statistics", icon: ChartNoAxesColumn },
  { href: "/readiness", label: "Readiness", icon: Gauge },
  { href: "/calculators", label: "Calculators", icon: Calculator },
  { href: "/cases", label: "Clinical Cases", icon: ClipboardCheck },
];

export const SETTINGS_NAV: NavItem = { href: "/settings", label: "Settings", icon: Settings };

export const HOME_HREF = "/today";

/** A course as navigation needs it. Built from the signed-in user's courses. */
export interface NavCourse {
  slug: string;
  shortName: string;
  colorToken: string | null;
}

/** Courses are addressed by their slug, which is stable and URL-safe. */
export function courseHref(courseSlug: string): string {
  return `/courses/${courseSlug}`;
}

/**
 * The navigation entry that best matches `pathname`: the longest href that is
 * the path itself or one of its ancestors. On `/courses/pharmacology` the
 * course shortcut wins over the generic "Courses" entry.
 */
export function activeHref(pathname: string, hrefs: readonly string[]): string | null {
  let best: string | null = null;
  for (const href of hrefs) {
    const matches = pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (best === null || href.length > best.length)) best = href;
  }
  return best;
}
