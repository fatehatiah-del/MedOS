import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { localeStore } from "@/i18n/locale";

import { STORAGE_KEY, createCalendarStore, parseState } from "./storage";
import { StudyStreakCalendar } from "./study-calendar";

/*
 * The streak calendar in the DOM with an in-memory store: server days fill
 * the calendar and streaks, hand-logged minutes add to them, and every day
 * is readable as text in a table.
 */

const TODAY = "2026-12-29"; // a Tuesday

function setup(
  serverDays = [
    { date: "2026-12-27" as const, minutes: 40 },
    { date: "2026-12-28" as const, minutes: 75 },
  ],
) {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } as unknown as Storage;
  const store = createCalendarStore(() => storage);
  const user = userEvent.setup();
  render(<StudyStreakCalendar today={TODAY} serverDays={serverDays} store={store} />);
  return { user, saved: () => parseState(data.get(STORAGE_KEY) ?? null) };
}

afterEach(() => act(() => localeStore.set("en")));

describe("StudyStreakCalendar", () => {
  it("shows the streaks from the server's days and keeps them in local storage", () => {
    const { saved } = setup();
    expect(screen.getByRole("heading", { name: "Study streak calendar" })).toBeInTheDocument();
    const current = screen.getByText("Current streak").parentElement!;
    expect(within(current).getByText("2 days")).toBeInTheDocument();
    expect(within(current).getByText("Study today to keep it going")).toBeInTheDocument();
    expect(saved().entries).toHaveLength(2);
  });

  it("reads every day of the twelve weeks as text in a table", () => {
    setup();
    const table = screen.getByRole("table", {
      name: "Minutes of study per day from 12 October to 3 January",
    });
    expect(within(table).getAllByRole("row")).toHaveLength(8); // week headings + 7 weekdays
    expect(within(table).getAllByRole("columnheader")).toHaveLength(12);
    expect(within(table).getByText("Monday, 28 December 2026: 1 h 15 min")).toBeInTheDocument();
    expect(
      within(table).getByText("Tuesday, 29 December 2026 (today): no study"),
    ).toBeInTheDocument();
    expect(
      within(table).getByText("Wednesday, 30 December 2026: still to come"),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Study calendar" })).toHaveAttribute("tabindex", "0");
  });

  it("adds hand-logged minutes to today and continues the streak", async () => {
    const { user, saved } = setup();
    await user.type(screen.getByLabelText("Minutes"), "25");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Added 25 min on Tuesday, 29 December 2026.",
    );
    const current = screen.getByText("Current streak").parentElement!;
    expect(within(current).getByText("3 days")).toBeInTheDocument();
    expect(within(current).getByText("Including today")).toBeInTheDocument();
    expect(saved().entries.filter((entry) => entry.source === "manual")).toHaveLength(1);

    await user.click(
      screen.getByRole("button", { name: "Remove 25 min on Tuesday, 29 December 2026" }),
    );
    expect(within(current).getByText("2 days")).toBeInTheDocument();
  });

  it("explains invalid input and links the message to the field", async () => {
    const { user } = setup([]);
    await user.click(screen.getByRole("button", { name: "Add" }));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Enter whole minutes from 1 to 1440.");
    const minutes = screen.getByLabelText("Minutes");
    expect(minutes).toHaveAttribute("aria-invalid", "true");
    expect(minutes.getAttribute("aria-describedby")).toBe(alert.id);
    expect(screen.getAllByText("No streak yet")).toHaveLength(2);
  });

  it("switches to German", () => {
    setup();
    act(() => localeStore.set("de"));
    expect(screen.getByRole("heading", { name: "Lernserien-Kalender" })).toBeInTheDocument();
    expect(screen.getByText("Montag, 28. Dezember 2026: 1 Std. 15 Min.")).toBeInTheDocument();
    expect(screen.getByLabelText("Minuten")).toBeInTheDocument();
  });
});
