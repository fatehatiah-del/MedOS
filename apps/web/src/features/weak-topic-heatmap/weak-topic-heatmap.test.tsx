import { type QueueItemInput, weakTopicHeatmap } from "@medos/study-engine";
import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { localeStore } from "@/i18n/locale";

import { WeakTopicHeatmapView } from "./weak-topic-heatmap";

/*
 * The heatmap in the DOM: a table of courses by organ systems, each cell with
 * evidence a link into Smart Study for that area, its band written out and
 * its evidence in the link's name.
 */

const courses = [
  { id: "c-pharm", slug: "pharmacology", shortName: "Pharm" },
  { id: "c-path", slug: "pathology", shortName: "Path" },
];

const items: QueueItemInput[] = [
  {
    key: "topic:c-pharm|antiarrhythmics",
    kind: "topic",
    label: "Antiarrhythmics",
    courseId: "c-pharm",
    lectureId: null,
    cards: null,
    mcq: { answered: 10, correct: 4, repeatedErrors: 2 },
  },
  {
    key: "lecture:l1",
    kind: "lecture",
    label: "Lecture 2: Asthma",
    courseId: "c-pharm",
    lectureId: "l1",
    cards: { learnt: 20, belowTarget: 1, overdue: 0, lapses: 1, maxOverdueDays: 0 },
    mcq: null,
  },
];

afterEach(() => act(() => localeStore.set("en")));

describe("WeakTopicHeatmapView", () => {
  it("draws courses by organ systems with linked, labelled cells", () => {
    render(
      <WeakTopicHeatmapView
        heatmap={weakTopicHeatmap(items, ["c-pharm", "c-path"])}
        courses={courses}
      />,
    );
    const table = screen.getByRole("table", { name: "Weakness by course and organ system" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Course", "Cardiovascular", "Respiratory"]);
    expect(
      within(table)
        .getAllByRole("rowheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Pharm"]);
    const weak = within(table).getByRole("link", { name: /^Weak 40% MCQ Pharm, Cardiovascular\./ });
    expect(weak).toHaveAttribute("href", "/smart-study?course=pharmacology&system=Cardiovascular");
    expect(weak).toHaveAccessibleName(
      "Weak 40% MCQ Pharm, Cardiovascular. MCQ 4/10 correct (40%), 6 missed. Most missed: Antiarrhythmics. Open in Smart Study.",
    );
    const secure = within(table).getByRole("link", {
      name: /^Secure 5% fading Pharm, Respiratory\./,
    });
    expect(secure).toHaveAttribute("href", "/smart-study?course=pharmacology&system=Respiratory");
    expect(screen.getByText("1 weak area")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Weak areas table" })).toHaveAttribute(
      "tabindex",
      "0",
    );
  });

  it("writes out empty cells for screen readers instead of leaving them blank", () => {
    render(
      <WeakTopicHeatmapView
        heatmap={weakTopicHeatmap(
          [
            items[0]!,
            {
              ...items[1]!,
              key: "lecture:l2",
              courseId: "c-path",
            },
          ],
          ["c-pharm", "c-path"],
        )}
        courses={courses}
      />,
    );
    expect(screen.getAllByText("No data")).toHaveLength(2);
  });

  it("explains an empty heatmap", () => {
    render(<WeakTopicHeatmapView heatmap={weakTopicHeatmap([], ["c-pharm"])} courses={courses} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText(/Nothing to show yet/)).toBeInTheDocument();
  });

  it("switches to German", () => {
    render(
      <WeakTopicHeatmapView heatmap={weakTopicHeatmap(items, ["c-pharm"])} courses={courses} />,
    );
    act(() => localeStore.set("de"));
    expect(
      screen.getByRole("heading", { name: "Schwachstellen nach Organsystem" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Herz-Kreislauf-System" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Schwach 40 % MCQ/ })).toBeInTheDocument();
  });
});
