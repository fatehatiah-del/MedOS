import type { ReviewRating } from "@medos/fsrs";

/*
 * The keyboard-first study session's shortcuts, as data: which key does what,
 * in which state. Kept apart from the screen so every rule can be tested.
 *
 * - Space or Enter shows the answer; 1–4 rate it (Again, Hard, Good, Easy).
 * - F flags the card; U or Ctrl/⌘+Z undoes the last rating; ? or H opens
 *   the shortcut help, and Escape (or ? or H again) closes it.
 * - Keys typed into a field, or with Alt, are never taken, nor is Ctrl/⌘
 *   with anything but Z, so browser shortcuts keep working.
 * - While the help is open, only the keys that close it act.
 */

export type SessionCommand =
  | { type: "flip" }
  | { type: "rate"; rating: ReviewRating }
  | { type: "flag" }
  | { type: "undo" }
  | { type: "help" }
  | { type: "close-help" };

export interface KeyInput {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** True when the key was pressed in a text field, select or editable area. */
  inField?: boolean;
}

export interface KeyContext {
  /** Whether the answer is showing. */
  shown: boolean;
  helpOpen: boolean;
}

export const RATING_KEYS: readonly { key: string; rating: ReviewRating; label: string }[] = [
  { key: "1", rating: "again", label: "Again" },
  { key: "2", rating: "hard", label: "Hard" },
  { key: "3", rating: "good", label: "Good" },
  { key: "4", rating: "easy", label: "Easy" },
];

/** The shortcuts as the help lists them. */
export const SHORTCUTS: readonly { keys: readonly string[]; action: string }[] = [
  { keys: ["Space", "Enter"], action: "Show the answer" },
  ...RATING_KEYS.map(({ key, label }) => ({ keys: [key], action: `Rate ${label}` })),
  { keys: ["F"], action: "Flag or unflag the card" },
  { keys: ["U", "Ctrl+Z"], action: "Undo the last rating" },
  { keys: ["?", "H"], action: "Show or hide these shortcuts" },
  { keys: ["Esc"], action: "Close the shortcuts" },
];

const isHelpKey = (key: string) => key === "?" || key === "h" || key === "H";

/** What a key press does in the session, or null when it is not a shortcut here. */
export function commandFor(input: KeyInput, context: KeyContext): SessionCommand | null {
  if (input.inField || input.altKey) return null;
  const command = input.ctrlKey || input.metaKey;

  if (context.helpOpen) {
    if (!command && (input.key === "Escape" || isHelpKey(input.key))) return { type: "close-help" };
    return null;
  }
  if (command) {
    return input.key === "z" || input.key === "Z" ? { type: "undo" } : null;
  }
  if (isHelpKey(input.key)) return { type: "help" };
  if (input.key === "f" || input.key === "F") return { type: "flag" };
  if (input.key === "u" || input.key === "U") return { type: "undo" };
  if (!context.shown && (input.key === " " || input.key === "Enter")) return { type: "flip" };
  if (context.shown) {
    const choice = RATING_KEYS.find(({ key }) => key === input.key);
    if (choice) return { type: "rate", rating: choice.rating };
  }
  return null;
}

/** Whether a key press comes from somewhere the user is typing. */
export function typingIn(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element || typeof element.closest !== "function") return false;
  return element.isContentEditable || element.closest("input, textarea, select") !== null;
}
