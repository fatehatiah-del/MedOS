import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { ClinicalSearch } from "@/features/clinical-search/clinical-search";
import { toSearchItems } from "@/features/clinical-search/logic";
import { getWorkspace } from "@/server/workspace";

export const metadata: Metadata = { title: "Clinical search" };

/**
 * Search every Study Guide section, MCQ, Question Bank item and flashcard of
 * the semester, filtered by organ system, mastery, difficulty, language and
 * bookmarks. The catalogue loads once; searching then happens in the browser.
 */
export default async function ClinicalSearchPage() {
  const { scope, semester } = await getWorkspace();
  const [courses, catalogue] = await Promise.all([scope.courses.list(), scope.studyCatalog.list()]);
  const semesterCourses = courses.filter((course) => course.semesterId === semester.id);
  const inSemester = new Set(semesterCourses.map((course) => course.id));
  const items = toSearchItems(catalogue.filter((item) => inSemester.has(item.courseId)));

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Breadcrumbs items={[{ label: "Search", href: "/search" }, { label: "Clinical" }]} />
        <PageHeader
          title="Clinical search"
          description="Every study item of the semester, filtered by organ system, mastery, difficulty, language and bookmarks. Organ systems and languages are read from each item's words, not assigned by hand."
        />
      </div>
      <ClinicalSearch
        items={items}
        courses={semesterCourses.map((course) => ({ id: course.id, name: course.name }))}
      />
    </div>
  );
}
