// @vitest-environment node
import { describe, expect, it } from "vitest";

import { SHORTCUTS, commandFor } from "./keymap";

const hidden = { shown: false, helpOpen: false };
const shown = { shown: true, helpOpen: false };
const help = { shown: true, helpOpen: true };

describe("commandFor", () => {
  it("shows the answer with Space or Enter, only while it is hidden", () => {
    expect(commandFor({ key: " " }, hidden)).toEqual({ type: "flip" });
    expect(commandFor({ key: "Enter" }, hidden)).toEqual({ type: "flip" });
    expect(commandFor({ key: " " }, shown)).toBeNull();
  });

  it("rates 1–4 only once the answer shows", () => {
    expect(commandFor({ key: "1" }, shown)).toEqual({ type: "rate", rating: "again" });
    expect(commandFor({ key: "2" }, shown)).toEqual({ type: "rate", rating: "hard" });
    expect(commandFor({ key: "3" }, shown)).toEqual({ type: "rate", rating: "good" });
    expect(commandFor({ key: "4" }, shown)).toEqual({ type: "rate", rating: "easy" });
    expect(commandFor({ key: "3" }, hidden)).toBeNull();
    expect(commandFor({ key: "5" }, shown)).toBeNull();
  });

  it("flags, undoes and opens help in either state", () => {
    for (const context of [hidden, shown]) {
      expect(commandFor({ key: "f" }, context)).toEqual({ type: "flag" });
      expect(commandFor({ key: "F" }, context)).toEqual({ type: "flag" });
      expect(commandFor({ key: "u" }, context)).toEqual({ type: "undo" });
      expect(commandFor({ key: "z", ctrlKey: true }, context)).toEqual({ type: "undo" });
      expect(commandFor({ key: "z", metaKey: true }, context)).toEqual({ type: "undo" });
      expect(commandFor({ key: "?" }, context)).toEqual({ type: "help" });
      expect(commandFor({ key: "h" }, context)).toEqual({ type: "help" });
    }
  });

  it("leaves browser shortcuts and Alt combinations alone", () => {
    expect(commandFor({ key: "f", ctrlKey: true }, shown)).toBeNull();
    expect(commandFor({ key: "1", metaKey: true }, shown)).toBeNull();
    expect(commandFor({ key: "3", altKey: true }, shown)).toBeNull();
    expect(commandFor({ key: "Escape" }, shown)).toBeNull();
  });

  it("never takes keys typed into a field", () => {
    expect(commandFor({ key: "f", inField: true }, shown)).toBeNull();
    expect(commandFor({ key: " ", inField: true }, hidden)).toBeNull();
    expect(commandFor({ key: "z", ctrlKey: true, inField: true }, shown)).toBeNull();
  });

  it("only closes the help while it is open", () => {
    expect(commandFor({ key: "Escape" }, help)).toEqual({ type: "close-help" });
    expect(commandFor({ key: "?" }, help)).toEqual({ type: "close-help" });
    expect(commandFor({ key: "H" }, help)).toEqual({ type: "close-help" });
    expect(commandFor({ key: "3" }, help)).toBeNull();
    expect(commandFor({ key: "u" }, help)).toBeNull();
    expect(commandFor({ key: "z", ctrlKey: true }, help)).toBeNull();
  });

  it("lists every shortcut it handles in the help", () => {
    const keys = SHORTCUTS.flatMap((shortcut) => shortcut.keys);
    expect(keys).toEqual(
      expect.arrayContaining([
        "Space",
        "Enter",
        "1",
        "2",
        "3",
        "4",
        "F",
        "U",
        "Ctrl+Z",
        "?",
        "Esc",
      ]),
    );
  });
});
