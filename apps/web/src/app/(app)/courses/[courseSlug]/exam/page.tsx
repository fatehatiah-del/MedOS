import { PageHeader } from "@medos/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { CourseMark } from "@/components/course-mark";
import { ExamSimulation } from "@/features/exam-simulation/exam-simulation";
import { getWorkspace } from "@/server/workspace";

interface ExamPageProps {
  params: Promise<{ courseSlug: string }>;
}

async function loadCourse(courseSlug: string) {
  const { semester, scope } = await getWorkspace();
  const course = await scope.courses.getBySlug(semester.id, courseSlug);
  if (!course) notFound();
  return course;
}

export async function generateMetadata({ params }: ExamPageProps): Promise<Metadata> {
  const { courseSlug } = await params;
  const course = await loadCourse(courseSlug);
  return { title: `Exam simulation · ${course.shortName}` };
}

/**
 * A timed exam across every lecture of a course, built from its imported MCQs.
 * The questions load in the browser (from the network, or the offline copy),
 * so this page works without a connection once it has been opened online.
 */
export default async function ExamSimulationPage({ params }: ExamPageProps) {
  const { courseSlug } = await params;
  const course = await loadCourse(courseSlug);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { label: "Courses", href: "/courses" },
            { label: course.shortName, href: `/courses/${course.slug}` },
            { label: "Exam simulation" },
          ]}
        />
        <PageHeader
          eyebrow={
            <span className="flex items-center gap-2">
              <CourseMark token={course.colorToken} />
              {course.name}
            </span>
          }
          title="Exam simulation"
          description="A timed exam across the course's lectures, with a breakdown by lecture and topic and a drill on weak areas."
        />
      </div>
      <ExamSimulation courseSlug={course.slug} />
    </div>
  );
}
