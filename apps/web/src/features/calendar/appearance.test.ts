// @vitest-environment node
import { describe, expect, it } from "vitest";

import { allDayClasses, courseColor, eventClasses, eventDescription } from "./appearance";
import type { DisplayEvent } from "./load";

function event(overrides: Partial<DisplayEvent> = {}): DisplayEvent {
  return {
    id: "e-1",
    title: "Lecture",
    type: "lecture",
    typeLabel: "Lecture",
    origin: "university",
    imported: true,
    examKind: null,
    allDay: false,
    date: "2026-10-05",
    endDate: "2026-10-05",
    startMinutes: 540,
    endMinutes: 600,
    start: "09:00",
    end: "10:00",
    location: null,
    notes: null,
    studentGroup: null,
    course: null,
    ...overrides,
  } as DisplayEvent;
}

describe("courseColor", () => {
  it("uses a known course's colour variable and falls back for anything else", () => {
    expect(courseColor("pharmacology")).toEqual({ "--event-color": "var(--course-pharmacology)" });
    expect(courseColor("not-a-course")).toEqual({ "--event-color": "var(--color-fg-subtle)" });
    expect(courseColor(null)).toEqual({ "--event-color": "var(--color-fg-subtle)" });
  });
});

describe("eventClasses", () => {
  it("marks every kind of exam as danger, whoever made it", () => {
    const danger = /border-l-danger/;
    expect(eventClasses(event({ examKind: "final" }))).toMatch(danger);
    expect(eventClasses(event({ type: "exam" }))).toMatch(danger);
    expect(eventClasses(event({ type: "midterm", origin: "personal" }))).toMatch(danger);
  });

  it("fills university events with the course colour and dashes the user's own", () => {
    expect(eventClasses(event())).toContain("var(--event-color)");
    expect(eventClasses(event({ origin: "personal" }))).toContain("border-dashed");
  });
});

describe("allDayClasses", () => {
  it("tells personal, holiday, exam and other all-day items apart", () => {
    expect(allDayClasses({ origin: "personal", type: "holiday" })).toContain("border-dashed");
    expect(allDayClasses({ origin: "university", type: "holiday" })).toContain("bg-warning-soft");
    expect(allDayClasses({ origin: "university", type: "exam" })).toContain("bg-danger-soft");
    expect(allDayClasses({ origin: "university", type: "midterm" })).toContain("bg-danger-soft");
    expect(allDayClasses({ origin: "university", type: "lecture" })).toContain("bg-accent-soft");
  });
});

describe("eventDescription", () => {
  it("reads a timed university event with its course, room and group", () => {
    const course = {
      id: "c-1",
      slug: "pharmacology",
      name: "Pharmacology I",
      shortName: "Pharma",
      colorToken: "pharmacology",
    };
    expect(eventDescription(event({ course, location: "2.14", studentGroup: "A" }))).toBe(
      "Lecture, Lecture, 09:00 to 10:00, Pharmacology I, room 2.14, group A",
    );
  });

  it("does not repeat a course name that is already the title, and names the user's own events", () => {
    const course = {
      id: "c-1",
      slug: "pharmacology",
      name: "Pharmacology I",
      shortName: "Pharma",
      colorToken: null,
    };
    expect(
      eventDescription(
        event({
          title: "Pharmacology I",
          allDay: true,
          course,
          origin: "personal",
          typeLabel: "Study",
        }),
      ),
    ).toBe("Pharmacology I, Study, all day, your event");
  });
});
