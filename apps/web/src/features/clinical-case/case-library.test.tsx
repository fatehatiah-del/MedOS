import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as DownloadFile from "@/lib/download-file";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CaseLibrary } from "./case-library";
import { CaseRunner } from "./case-runner";
import { parseCaseFile } from "./case-file";
import { caseFileJson } from "./fixtures";
import { createCaseStore } from "./storage";

const download = vi.hoisted(() => vi.fn());
vi.mock("@/lib/download-file", async (original) => ({
  ...(await original<typeof DownloadFile>()),
  downloadTextFile: download,
}));

afterEach(() => {
  window.localStorage.clear();
  download.mockReset();
  vi.useRealTimers();
});

function upload(text: string) {
  const input = screen.getByLabelText("Import a case file (JSON)");
  fireEvent.change(input, {
    target: { files: [new File([text], "cases.json", { type: "application/json" })] },
  });
}

describe("the case library", () => {
  it("imports a case file, practises a case and saves the summary", async () => {
    const user = userEvent.setup();
    const store = createCaseStore();
    render(<CaseLibrary store={store} />);
    expect(screen.getByText("No cases yet")).toBeInTheDocument();

    upload(JSON.stringify(caseFileJson()));
    expect(await screen.findByText("Imported 2 cases.")).toBeInTheDocument();
    expect(screen.getByText("OSCE · 8 min · 5 points")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Practise Synthetic station" }));
    expect(screen.getByText("Stem text for the synthetic station.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "History" })).toHaveFocus();
    expect(screen.getByText("History information.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Your answer"), "My answer");
    await user.click(screen.getByRole("button", { name: "Show a hint (2 left)" }));
    expect(screen.getByText("History hint one.")).toBeInTheDocument();
    expect(screen.queryByText("History hint two.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show model answer" }));
    expect(screen.getByText("History point A.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next stage" }));
    expect(screen.getByRole("heading", { name: "Focused examination" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Previous stage" }));
    expect(screen.getByLabelText("Your answer")).toHaveValue("My answer");
    await user.click(screen.getByRole("button", { name: "Next stage" }));
    await user.click(screen.getByRole("button", { name: "Next stage" }));
    await user.click(screen.getByRole("button", { name: "Finish and mark" }));

    await user.click(screen.getByRole("checkbox", { name: /Criterion one/ }));
    expect(screen.getByText("2 of 5 points (40%)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "See the summary" }));

    expect(screen.getByRole("heading", { name: "Summary" })).toHaveFocus();
    expect(screen.getByText("2/5 (40%)")).toBeInTheDocument();
    expect(screen.getByText("Not met")).toBeInTheDocument();
    expect(store.get().attempts).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Save as Markdown" }));
    expect(download).toHaveBeenCalledWith(
      "synthetic-station-summary.md",
      expect.stringContaining("- [x] Criterion one (2)"),
      "text/markdown",
    );
    await user.click(screen.getByRole("button", { name: "Save as JSON" }));
    const json = JSON.parse(download.mock.calls[1]?.[1] as string);
    expect(json).toMatchObject({ format: "medos-case-attempt", caseId: "synthetic-station" });

    await user.click(screen.getByRole("button", { name: "Back to cases" }));
    expect(screen.getByText("Last: 40%")).toBeInTheDocument();
  });

  it("refuses an invalid file and says why", async () => {
    render(<CaseLibrary store={createCaseStore()} />);
    upload(JSON.stringify(caseFileJson({ source: "" })));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("This case file was not imported.")).toBeInTheDocument();
    expect(within(alert).getByText("cases[0].source: write some text")).toBeInTheDocument();
    expect(screen.getByText("No cases yet")).toBeInTheDocument();
  });

  it("removes a case after confirmation", async () => {
    const user = userEvent.setup();
    const store = createCaseStore();
    const parsed = parseCaseFile(caseFileJson());
    if (!parsed.ok) throw new Error("fixture");
    store.importCases(parsed.cases);
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    render(<CaseLibrary store={store} />);
    await user.click(screen.getByRole("button", { name: "Remove Practice only" }));
    expect(screen.getByText("Practice only")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove Practice only" }));
    await waitFor(() => expect(screen.queryByText("Practice only")).not.toBeInTheDocument());
    confirm.mockRestore();
  });
});

describe("an OSCE station", () => {
  it("runs on a clock, hides model answers, and goes to marking when time runs out", () => {
    vi.useFakeTimers();
    const parsed = parseCaseFile(caseFileJson());
    if (!parsed.ok) throw new Error("fixture");
    const station = parsed.cases[0]!;
    let now = Date.UTC(2026, 11, 25, 9, 0, 0);
    const onComplete = vi.fn();
    render(
      <CaseRunner
        clinicalCase={station}
        mode="osce"
        onExit={() => {}}
        onComplete={onComplete}
        now={() => now}
      />,
    );
    expect(screen.getByRole("timer", { name: "Time left" })).toHaveTextContent("8:00");
    expect(screen.queryByRole("button", { name: "Show model answer" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Previous stage" })).not.toBeInTheDocument();

    act(() => {
      now += 90_000;
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole("timer", { name: "Time left" })).toHaveTextContent("6:30");

    act(() => {
      now += 7 * 60_000;
      vi.advanceTimersByTime(1000);
    });
    expect(
      screen.getByRole("heading", { name: "Time is up. Mark the station" }),
    ).toBeInTheDocument();
    expect(screen.getByText("History point A.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "See the summary" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0]?.[0]).toMatchObject({
      endReason: "time-up",
      elapsedSeconds: 480,
    });
    expect(screen.getByText("8:00 (time ran out)")).toBeInTheDocument();
  });
});
