import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ExamCountdown } from "./exam-countdown";
import { STORAGE_KEY, createCountdownStore, parseState } from "./storage";

/*
 * The countdown page end to end in the DOM, with an in-memory store: add an
 * exam, read its pacing and today's load, update progress, remove it.
 */

const TODAY = "2027-01-04";

function setup() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } as unknown as Storage;
  const store = createCountdownStore(() => storage);
  const user = userEvent.setup();
  render(<ExamCountdown today={TODAY} store={store} />);
  return { user, saved: () => parseState(data.get(STORAGE_KEY) ?? null) };
}

async function addPharmacology(user: ReturnType<typeof userEvent.setup>) {
  const form = screen.getByRole("form", { name: "Add an exam" });
  await user.type(within(form).getByLabelText("Exam"), "Pharmacology I final");
  await user.selectOptions(within(form).getByLabelText("Course"), "pharmacology");
  await user.type(within(form).getByLabelText("Date"), "2027-01-18");
  const set = async (label: string, value: string) => {
    const input = within(form).getByLabelText(label);
    await user.clear(input);
    await user.type(input, value);
  };
  await set("Topics in scope", "24");
  await set("New cards left", "300");
  await set("Reviews due now", "70");
  await user.click(within(form).getByRole("button", { name: "Add exam" }));
}

describe("ExamCountdown", () => {
  it("starts empty", () => {
    setup();
    expect(screen.getByText("No exams yet")).toBeInTheDocument();
    expect(screen.getByText("No exam work is scheduled for today.")).toBeInTheDocument();
  });

  it("adds an exam, paces it and shows today's load against available time", async () => {
    const { user, saved } = setup();
    await addPharmacology(user);

    expect(screen.getByRole("heading", { name: "Pharmacology I final" })).toBeInTheDocument();
    expect(screen.getByText("14 days")).toBeInTheDocument();
    const pacing = screen.getByTestId("exam-pacing");
    expect(within(pacing).getByText("Topics / day").nextSibling).toHaveTextContent("2");
    expect(within(pacing).getByText("New cards / day").nextSibling).toHaveTextContent("25");
    expect(within(pacing).getByText("Reviews / day").nextSibling).toHaveTextContent("5");
    expect(screen.getByText(/First pass done by Friday, 15 January/)).toBeInTheDocument();
    expect(
      screen.getByText(/Review only from Saturday, 16 January \(2 days\)/),
    ).toBeInTheDocument();
    expect(screen.getByTestId("today-total")).toHaveTextContent(
      "About 2h 26m of 2h 30m available today.",
    );
    expect(screen.queryByText("Over today’s study time.")).not.toBeInTheDocument();

    expect(saved().exams).toHaveLength(1);
    expect(saved().exams[0]).toMatchObject({
      courseId: "pharmacology",
      date: "2027-01-18",
      topicsTotal: 24,
    });
  });

  it("warns when the paced load is more than the time available", async () => {
    const { user } = setup();
    await addPharmacology(user);
    await user.click(screen.getByText("Update progress"));
    const scope = screen.getByLabelText("Topics in scope", { selector: "[id$='-total']" });
    await user.clear(scope);
    await user.type(scope, "48");
    expect(screen.getByText("Over today’s study time.")).toBeInTheDocument();
  });

  it("validates the form", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Add exam" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Give the exam a name.");
    await user.type(screen.getByLabelText("Exam"), "Anatomy");
    await user.click(screen.getByRole("button", { name: "Add exam" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose the exam date.");
  });

  it("removes an exam", async () => {
    const { user, saved } = setup();
    await addPharmacology(user);
    await user.click(screen.getByRole("button", { name: "Remove Pharmacology I final" }));
    expect(screen.getByText("No exams yet")).toBeInTheDocument();
    expect(saved().exams).toEqual([]);
  });
});
