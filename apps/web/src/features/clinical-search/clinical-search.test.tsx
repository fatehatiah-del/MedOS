import { type StudyItem, classifyOrganSystems, detectLanguages } from "@medos/study-engine";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ClinicalSearch } from "./clinical-search";
import type { ClinicalSearchItem } from "./logic";

/* Instant search and facets as the user drives them, with no server round trip. */

function item(overrides: Partial<StudyItem> & Pick<StudyItem, "id" | "title">): ClinicalSearchItem {
  const words = `${overrides.title} ${overrides.text ?? ""}`;
  return {
    kind: "mcq",
    text: "",
    courseId: "pharma",
    lectureId: "l1",
    href: `/item/${overrides.id}`,
    organSystems: classifyOrganSystems(words),
    languages: detectLanguages(words),
    difficulty: null,
    mastery: null,
    bookmarked: false,
    context: "Pharma · Week 1",
    ...overrides,
  };
}

const items = [
  item({
    id: "sg1",
    kind: "study-guide",
    title: "Heart failure",
    text: "Beta blockers reduce mortality in heart failure.",
    bookmarked: true,
  }),
  item({ id: "q1", title: "First line in hypertension?", text: "Thiazide", mastery: "shaky" }),
  item({
    id: "c1",
    kind: "flashcard",
    title: "Niereninsuffizienz: Therapie",
    text: "Diuretika für die Behandlung",
    mastery: "mastered",
  }),
  item({ id: "m1", title: "Pneumonia empirics", text: "Amoxicillin", courseId: "micro" }),
];
const courses = [
  { id: "pharma", name: "Pharmacology I" },
  { id: "micro", name: "Medical Microbiology I" },
];

const titles = () =>
  within(screen.getByRole("list"))
    .queryAllByRole("link")
    .map((link) => link.querySelector("p")?.textContent);

describe("ClinicalSearch", () => {
  it("lists everything, then narrows on every keystroke", async () => {
    const user = userEvent.setup();
    render(<ClinicalSearch items={items} courses={courses} />);
    expect(screen.getByRole("status")).toHaveTextContent("4 items");
    await user.type(screen.getByLabelText("Search study items"), "heart");
    expect(titles()).toEqual(["Heart failure"]);
    expect(screen.getByRole("link", { name: /Heart failure/ })).toHaveAttribute(
      "href",
      "/item/sg1",
    );
    await user.clear(screen.getByLabelText("Search study items"));
    await user.type(screen.getByLabelText("Search study items"), "insuffizienz");
    expect(titles()).toEqual(["Niereninsuffizienz: Therapie"]);
    await user.type(screen.getByLabelText("Search study items"), " zzz");
    expect(screen.getByRole("status")).toHaveTextContent("No study items match.");
  });

  it("filters by organ system, course, mastery, language and bookmarks, with counts", async () => {
    const user = userEvent.setup();
    render(<ClinicalSearch items={items} courses={courses} />);
    const systems = screen.getByRole("group", { name: "Organ system" });
    const cardio = within(systems).getByRole("checkbox", { name: /Cardiovascular/ });
    expect(cardio.closest("label")).toHaveTextContent("2");
    await user.click(cardio);
    expect(titles()).toEqual(["Heart failure", "First line in hypertension?"]);

    await user.click(
      within(screen.getByRole("group", { name: "Mastery" })).getByRole("checkbox", {
        name: /Shaky/,
      }),
    );
    expect(titles()).toEqual(["First line in hypertension?"]);

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("status")).toHaveTextContent("4 items");

    await user.click(
      within(screen.getByRole("group", { name: "Course" })).getByRole("checkbox", {
        name: /Microbiology/,
      }),
    );
    expect(titles()).toEqual(["Pneumonia empirics"]);
    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    await user.click(
      within(screen.getByRole("group", { name: "Language" })).getByRole("checkbox", {
        name: /Deutsch/,
      }),
    );
    expect(titles()).toEqual(["Niereninsuffizienz: Therapie"]);
    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    await user.click(screen.getByRole("checkbox", { name: /Bookmarked only/ }));
    expect(titles()).toEqual(["Heart failure"]);
  });

  it("hides facet values no item has", () => {
    render(<ClinicalSearch items={items} courses={courses} />);
    expect(screen.queryByRole("checkbox", { name: /Skin/ })).toBeNull();
    expect(screen.getByRole("checkbox", { name: /Renal/ })).toBeInTheDocument();
  });
});
