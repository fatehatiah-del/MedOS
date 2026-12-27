import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { localeStore } from "@/i18n/locale";

import { OcclusionEditor } from "./editor";
import { ImageOcclusionApp } from "./image-occlusion-app";
import { OCCLUSION_STORAGE_KEY, createOcclusionStore, parseSets } from "./storage";

const NOW = new Date("2026-12-01T09:00:00Z");

function memoryBackend() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

afterEach(() => {
  act(() => localeStore.set("en"));
  window.localStorage.clear();
});

describe("image occlusion workspace", () => {
  it("creates a set from a bundled diagram, studies it and saves the ratings", async () => {
    const user = userEvent.setup();
    const backend = memoryBackend();
    render(<ImageOcclusionApp store={createOcclusionStore(backend)} now={() => NOW} />);

    expect(screen.getByText(/No image occlusion sets yet/)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Use this diagram: Heart: chambers and valves" }),
    );

    // The editor opens with one mask per label.
    expect(screen.getByLabelText("Set name")).toHaveValue("Heart: chambers and valves");
    expect(screen.getAllByRole("button", { name: /^Mask \d+$/ })).toHaveLength(14);
    await user.click(screen.getByRole("button", { name: "Save set" }));

    const yours = screen.getByRole("heading", { name: "Your sets" }).closest("section")!;
    expect(within(yours).getByText("Heart: chambers and valves")).toBeInTheDocument();
    expect(within(yours).getByText(/14 cards · 14 due · 14 new/)).toBeInTheDocument();
    expect(parseSets(backend.data.get(OCCLUSION_STORAGE_KEY) ?? null)).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Study: Heart: chambers and valves" }));
    expect(screen.getByRole("heading", { name: "Which label is hidden?" })).toBeInTheDocument();
    // Hide all, guess one: one highlighted target, every other label covered.
    expect(screen.getAllByTestId("mask-target")).toHaveLength(1);
    expect(screen.getAllByTestId("mask-covered")).toHaveLength(13);

    await user.click(screen.getByRole("button", { name: "Show answer" }));
    expect(screen.getByTestId("io-answer")).toHaveTextContent("Right atrium");
    expect(screen.getAllByTestId("mask-revealed")).toHaveLength(1);

    const ratings = screen.getByRole("group", { name: "Rate your recall" });
    await user.click(within(ratings).getByRole("button", { name: /Easy/ }));
    expect(screen.getByText("1 reviewed · 13 to go")).toBeInTheDocument();

    const saved = parseSets(backend.data.get(OCCLUSION_STORAGE_KEY) ?? null)[0]!;
    const reviewed = Object.values(saved.schedules).filter((schedule) => schedule.reps === 1);
    expect(reviewed).toHaveLength(1);
    expect(Date.parse(reviewed[0]!.due)).toBeGreaterThan(NOW.getTime());

    // The next card answers in German once the interface language changes.
    act(() => localeStore.set("de"));
    await user.click(screen.getByRole("button", { name: "Antwort zeigen" }));
    expect(screen.getByTestId("io-answer")).toHaveTextContent("Linker Vorhof");
  });

  it("brings back a card rated Again within the session", async () => {
    const user = userEvent.setup();
    render(<ImageOcclusionApp store={createOcclusionStore(memoryBackend())} now={() => NOW} />);
    await user.click(screen.getByRole("button", { name: "Use this diagram: Lumbar spine levels" }));
    await user.click(screen.getByRole("button", { name: "Save set" }));
    await user.click(screen.getByRole("button", { name: "Study: Lumbar spine levels" }));

    await user.keyboard(" ");
    expect(screen.getByTestId("io-answer")).toHaveTextContent("T12");
    await user.keyboard("1");
    expect(screen.getByText("1 reviewed · 15 to go")).toBeInTheDocument();
  });

  it("shows the [VERIFY] mark on answers whose level varies", async () => {
    const user = userEvent.setup();
    render(<ImageOcclusionApp store={createOcclusionStore(memoryBackend())} now={() => NOW} />);
    await user.click(screen.getByRole("button", { name: "Use this diagram: Lumbar spine levels" }));
    const masks = screen.getByRole("heading", { name: /Masks/ }).closest("section")!;
    expect(within(masks).getByText("Conus medullaris (≈ L1–L2)")).toBeInTheDocument();
    expect(within(masks).getAllByText("[VERIFY]")).toHaveLength(3);
  });
});

describe("occlusion editor", () => {
  const image = {
    kind: "upload",
    dataUrl: "data:image/png;base64,iVBORw0KGgo=",
    name: "x.png",
    width: 400,
    height: 300,
  } as const;

  it("asks for a mask and an answer before saving, then saves them", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <OcclusionEditor
        image={image}
        initial={{ title: "My slide", mode: "hide-one", masks: [] }}
        onSave={onSave}
        onCancel={() => {}}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Save set" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Draw at least one mask before saving.");

    await user.click(screen.getByRole("button", { name: "Add mask" }));
    await user.click(screen.getByRole("button", { name: "Save set" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Give every mask an answer before saving.");

    await user.type(screen.getByLabelText("Answer for mask 1"), "Aorta");
    // Arrow keys move the selected mask.
    screen.getByRole("button", { name: "Mask 1" }).focus();
    await user.keyboard("{ArrowRight}");
    await user.click(screen.getByRole("button", { name: "Save set" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    const value = onSave.mock.calls[0]![0];
    expect(value.title).toBe("My slide");
    expect(value.mode).toBe("hide-one");
    expect(value.masks).toHaveLength(1);
    expect(value.masks[0].label).toBe("Aorta");
    expect(value.masks[0].x).toBeCloseTo(0.41);
  });

  it("removes a mask", async () => {
    const user = userEvent.setup();
    render(
      <OcclusionEditor
        image={image}
        initial={{
          title: "S",
          mode: "hide-all",
          masks: [{ id: "m1", x: 0.1, y: 0.1, w: 0.1, h: 0.1, label: "A" }],
        }}
        onSave={() => {}}
        onCancel={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Remove mask 1" }));
    expect(screen.getByText("No masks yet.")).toBeInTheDocument();
  });
});
