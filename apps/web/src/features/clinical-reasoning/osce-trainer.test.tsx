import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HistoryStore, OsceSession } from "./osce-history";
import { OsceTrainer } from "./osce-trainer";
import { OSCE_STATIONS } from "./osce-stations";

const MIN = 60_000;

function memoryStore(initial: OsceSession[] = [], ok = true) {
  let saved = initial;
  const store: HistoryStore & { saved: () => OsceSession[] } = {
    read: () => saved,
    write: (sessions) => {
      if (ok) saved = [...sessions];
      return ok;
    },
    saved: () => saved,
  };
  return store;
}

describe("OsceTrainer", () => {
  let now = 0;
  const clock = () => now;

  beforeEach(() => {
    vi.useFakeTimers();
    now = 1_000_000;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function advance(ms: number) {
    act(() => {
      now += ms;
      vi.advanceTimersByTime(250);
    });
  }

  it("counts down through the three phases and stops at 0:00", () => {
    render(<OsceTrainer language="en" clock={clock} store={memoryStore()} />);
    expect(screen.getByTestId("osce-clock")).toHaveTextContent("8:00");
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Ready");

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Now: History");
    expect(screen.getByTestId("osce-announcement")).toHaveTextContent("History: 2 min");

    advance(2 * MIN);
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Now: Examination");
    expect(screen.getByTestId("osce-clock")).toHaveTextContent("6:00");
    expect(screen.getByTestId("osce-announcement")).toHaveTextContent("Examination: 4 min");

    advance(4 * MIN);
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Now: Management");

    advance(3 * MIN);
    expect(screen.getByTestId("osce-clock")).toHaveTextContent("0:00");
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Time is up");
    expect(screen.queryByRole("button", { name: "Pause" })).not.toBeInTheDocument();
  });

  it("pauses without losing time and can end early", () => {
    render(<OsceTrainer language="en" clock={clock} store={memoryStore()} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(30_000);
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Paused");
    act(() => {
      now += 5 * MIN;
    });
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(screen.getByTestId("osce-clock")).toHaveTextContent("7:30");
    fireEvent.click(screen.getByRole("button", { name: "End station" }));
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Station ended");
  });

  it("scores ticked checklist items by weight and domain", () => {
    render(<OsceTrainer language="en" clock={clock} store={memoryStore()} />);
    const station = OSCE_STATIONS[0]!;
    const possible = station.items.reduce((sum, item) => sum + item.weight, 0);
    expect(screen.getByText(`0 / ${possible} points`)).toBeInTheDocument();

    const ecg = station.items.find((item) => item.id === "ecg-first")!;
    fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(ecg.label.en.slice(0, 20)) }));
    expect(screen.getByText(`${ecg.weight} / ${possible} points`)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Management" })).toHaveAttribute(
      "aria-valuenow",
      expect.any(String),
    );
  });

  it("saves a session to history, updates it on a second save, and reports a failed write", () => {
    const store = memoryStore();
    const { unmount } = render(<OsceTrainer language="en" clock={clock} store={store} />);
    const save = screen.getByRole("button", { name: "Save session" });
    expect(save).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(MIN);
    fireEvent.click(screen.getAllByRole("checkbox")[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Save session" }));
    expect(screen.getByText("Session saved in this browser.")).toBeInTheDocument();
    expect(store.saved()).toHaveLength(1);
    expect(store.saved()[0]).toMatchObject({ stationId: "chest-pain", elapsedMs: MIN });
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Station ended");

    fireEvent.click(screen.getAllByRole("checkbox")[1]!);
    fireEvent.click(screen.getByRole("button", { name: "Save session" }));
    expect(store.saved()).toHaveLength(1);
    expect(store.saved()[0]!.checkedItemIds).toHaveLength(2);
    expect(within(screen.getByTestId("osce-history")).getAllByRole("listitem")).toHaveLength(1);
    unmount();

    render(<OsceTrainer language="en" clock={clock} store={memoryStore([], false)} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Save session" }));
    expect(screen.getByText(/did not allow the session to be stored/)).toBeInTheDocument();
  });

  it("exports history as JSON and clears it after a confirming second click", () => {
    const saved: OsceSession = {
      id: "s1",
      stationId: "headache",
      completedAt: "2026-12-26T10:00:00.000Z",
      elapsedMs: 8 * MIN,
      checkedItemIds: [],
      earned: 0,
      possible: 10,
      percent: 0,
      byDomain: [],
    };
    const store = memoryStore([saved]);
    const createObjectURL = vi.fn(() => "blob:osce");
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<OsceTrainer language="en" clock={clock} store={store} />);
    expect(
      within(screen.getByTestId("osce-history")).getByText("Sudden headache"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Export JSON" }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:osce");

    fireEvent.click(screen.getByRole("button", { name: "Clear history" }));
    expect(store.saved()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Confirm: delete all saved sessions" }));
    expect(store.saved()).toHaveLength(0);
    expect(screen.getByText("No saved sessions yet.")).toBeInTheDocument();
    click.mockRestore();
  });

  it("locks the station picker while a station runs and resets cleanly", () => {
    render(<OsceTrainer language="de" clock={clock} store={memoryStore()} />);
    const picker = screen.getByRole("combobox", { name: "Station" });
    fireEvent.change(picker, { target: { value: "breathlessness" } });
    expect(screen.getByText(OSCE_STATIONS[3]!.brief.de)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(picker).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Zurücksetzen" }));
    expect(picker).toBeEnabled();
    expect(screen.getByTestId("osce-status")).toHaveTextContent("Bereit");
  });
});
