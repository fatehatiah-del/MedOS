import { describe, expect, it } from "vitest";

import {
  MIN_MASK_SIZE,
  type Mask,
  clampRect,
  createSet,
  dueMaskIds,
  fromStored,
  intervalsFor,
  isUsableDrag,
  maskStates,
  nudge,
  rateMask,
  rectFromDrag,
  setCounts,
  toStored,
  updateSet,
  validateSet,
} from "./model";

const NOW = new Date("2026-12-01T09:00:00Z");
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

const mask = (id: string, label = id): Mask => ({ id, x: 0.1, y: 0.1, w: 0.2, h: 0.05, label });
const image = { kind: "bundled", diagramId: "heart-chambers-valves" } as const;

describe("mask geometry", () => {
  it("builds a rectangle from a drag in any direction", () => {
    expect(rectFromDrag({ x: 0.75, y: 0.5 }, { x: 0.25, y: 0.125 })).toEqual({
      x: 0.25,
      y: 0.125,
      w: 0.5,
      h: 0.375,
    });
    expect(rectFromDrag({ x: -1, y: 2 }, { x: 0.5, y: 0.5 })).toEqual({
      x: 0,
      y: 0.5,
      w: 0.5,
      h: 0.5,
    });
  });

  it("ignores clicks that draw no real area", () => {
    expect(isUsableDrag({ x: 0, y: 0, w: 0.001, h: 0.2 })).toBe(false);
    expect(isUsableDrag({ x: 0, y: 0, w: 0.05, h: 0.05 })).toBe(true);
  });

  it("keeps masks inside the image with a minimum size", () => {
    expect(clampRect({ x: 0.95, y: -0.2, w: 0.2, h: 0 })).toEqual({
      x: 0.8,
      y: 0,
      w: 0.2,
      h: MIN_MASK_SIZE,
    });
  });

  it("moves and resizes masks from the keyboard", () => {
    const rect = { x: 0.5, y: 0.5, w: 0.1, h: 0.1 };
    expect(nudge(rect, "ArrowRight").x).toBeCloseTo(0.51);
    expect(nudge(rect, "ArrowUp").y).toBeCloseTo(0.49);
    expect(nudge(rect, "ArrowDown", { resize: true }).h).toBeCloseTo(0.11);
    expect(nudge({ x: 0, y: 0, w: 0.1, h: 0.1 }, "ArrowLeft").x).toBe(0);
  });
});

describe("occlusion sets", () => {
  it("gives every mask a new FSRS schedule, due now", () => {
    const set = createSet(
      { title: " Heart ", image, mode: "hide-all", masks: [mask("a"), mask("b")] },
      NOW,
      "s1",
    );
    expect(set.title).toBe("Heart");
    expect(Object.keys(set.schedules)).toEqual(["a", "b"]);
    expect(set.schedules.a?.state).toBe("new");
    expect(dueMaskIds(set, NOW)).toEqual(["a", "b"]);
    expect(setCounts(set, NOW)).toEqual({ total: 2, due: 2, fresh: 2 });
  });

  it("rates a mask with the shared FSRS scheduler", () => {
    const set = createSet(
      { title: "Heart", image, mode: "hide-all", masks: [mask("a"), mask("b")] },
      NOW,
      "s1",
    );
    const good = rateMask(set, "a", "good", NOW);
    expect(good.schedules.a?.reps).toBe(1);
    expect(Date.parse(good.schedules.a!.due)).toBeGreaterThan(NOW.getTime());
    expect(good.schedules.b).toEqual(set.schedules.b);
    expect(dueMaskIds(good, NOW)).toEqual(["b"]);

    const easy = rateMask(set, "a", "easy", NOW);
    expect(Date.parse(easy.schedules.a!.due)).toBeGreaterThan(Date.parse(good.schedules.a!.due));

    // Again on a new card brings it back within minutes.
    const again = rateMask(set, "a", "again", NOW);
    expect(Date.parse(again.schedules.a!.due) - NOW.getTime()).toBeLessThanOrEqual(20 * 60_000);
    expect(dueMaskIds(again, later(30))).toContain("a");
  });

  it("leaves the set unchanged for an unknown mask", () => {
    const set = createSet(
      { title: "Heart", image, mode: "hide-one", masks: [mask("a")] },
      NOW,
      "s1",
    );
    expect(rateMask(set, "missing", "good", NOW)).toBe(set);
  });

  it("orders due cards by how overdue they are", () => {
    let set = createSet(
      { title: "H", image, mode: "hide-one", masks: [mask("a"), mask("b")] },
      NOW,
      "s1",
    );
    set = rateMask(set, "b", "again", NOW);
    set = rateMask(set, "a", "again", later(1));
    expect(dueMaskIds(set, later(60))).toEqual(["b", "a"]);
  });

  it("keeps review history for masks that survive an edit", () => {
    let set = createSet(
      { title: "H", image, mode: "hide-one", masks: [mask("a"), mask("b")] },
      NOW,
      "s1",
    );
    set = rateMask(set, "a", "good", NOW);
    const edited = updateSet(
      set,
      { title: "Heart", mode: "hide-all", masks: [mask("a"), mask("c")] },
      later(5),
    );
    expect(edited.schedules.a).toEqual(set.schedules.a);
    expect(edited.schedules.b).toBeUndefined();
    expect(edited.schedules.c?.state).toBe("new");
    expect(edited.mode).toBe("hide-all");
    expect(edited.createdAt).toBe(set.createdAt);
  });

  it("round-trips schedules through storage form", () => {
    const set = rateMask(
      createSet({ title: "H", image, mode: "hide-one", masks: [mask("a")] }, NOW, "s1"),
      "a",
      "good",
      NOW,
    );
    const stored = set.schedules.a!;
    expect(toStored(fromStored(stored))).toEqual(stored);
  });

  it("shows interval labels for each rating", () => {
    const set = createSet({ title: "H", image, mode: "hide-one", masks: [mask("a")] }, NOW, "s1");
    const intervals = intervalsFor(set.schedules.a!, NOW);
    expect(Object.keys(intervals)).toEqual(["again", "hard", "good", "easy"]);
    expect(intervals.again).toMatch(/min$/);
  });

  it("says what is missing before a set can be saved", () => {
    expect(validateSet({ title: " ", masks: [mask("a")] })).toBe("title");
    expect(validateSet({ title: "H", masks: [] })).toBe("mask");
    expect(validateSet({ title: "H", masks: [mask("a", " ")] })).toBe("answer");
    expect(validateSet({ title: "H", masks: [{ ...mask("a", ""), labelId: "ra" }] })).toBeNull();
    expect(validateSet({ title: "H", masks: [mask("a")] })).toBeNull();
  });
});

describe("study display", () => {
  const masks = [mask("a"), mask("b"), mask("c")];

  it("hide one: covers only the asked label", () => {
    expect(maskStates("hide-one", masks, "b", false).map((m) => m.state)).toEqual([
      "visible",
      "target",
      "visible",
    ]);
  });

  it("hide all: covers every label and highlights the asked one", () => {
    expect(maskStates("hide-all", masks, "b", false).map((m) => m.state)).toEqual([
      "covered",
      "target",
      "covered",
    ]);
  });

  it("uncovers only the target on reveal", () => {
    expect(maskStates("hide-all", masks, "b", true).map((m) => m.state)).toEqual([
      "covered",
      "revealed",
      "covered",
    ]);
    expect(maskStates("hide-one", masks, "b", true)[1]?.state).toBe("revealed");
  });
});
