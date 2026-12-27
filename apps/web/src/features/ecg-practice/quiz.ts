import { seededRandom } from "./waveform";

/*
 * Quiz logic for pattern practice. It works on any set of items with an id
 * and a category, so an imaging set can use it later alongside the ECG set.
 */

export interface QuizItem {
  id: string;
  category: string;
}

export interface QuizQuestion {
  /** The item shown. */
  answerId: string;
  /** Answer choices, ids, in display order; one of them is `answerId`. */
  options: string[];
}

export const OPTIONS_PER_QUESTION = 4;

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * A quiz of `length` questions. Each item appears at most once until every
 * item has appeared. Distractors come from the same category first, since
 * telling Mobitz I from Mobitz II is the useful skill, then from the rest.
 */
export function buildQuiz(
  items: readonly QuizItem[],
  length: number,
  seed: number,
): QuizQuestion[] {
  if (items.length < 2) throw new Error("A quiz needs at least two items.");
  const random = seededRandom(seed);
  const order: QuizItem[] = [];
  while (order.length < length) order.push(...shuffle(items, random));
  const optionCount = Math.min(OPTIONS_PER_QUESTION, items.length);

  return order.slice(0, length).map((item) => {
    const others = items.filter((other) => other.id !== item.id);
    const same = shuffle(
      others.filter((other) => other.category === item.category),
      random,
    );
    const rest = shuffle(
      others.filter((other) => other.category !== item.category),
      random,
    );
    const distractors = [...same, ...rest].slice(0, optionCount - 1).map((other) => other.id);
    return { answerId: item.id, options: shuffle([item.id, ...distractors], random) };
  });
}

export interface QuizAnswer {
  itemId: string;
  chosenId: string;
  correct: boolean;
}

export function answerQuestion(question: QuizQuestion, chosenId: string): QuizAnswer {
  if (!question.options.includes(chosenId)) {
    throw new Error(`"${chosenId}" is not one of this question's options.`);
  }
  return { itemId: question.answerId, chosenId, correct: chosenId === question.answerId };
}

/** One finished quiz, as kept in the score history. */
export interface QuizResult {
  /** Which practice set: "ecg" for now. */
  set: string;
  finishedAt: string;
  total: number;
  correct: number;
  answers: { itemId: string; correct: boolean }[];
}

export function quizResult(set: string, answers: readonly QuizAnswer[], now: Date): QuizResult {
  return {
    set,
    finishedAt: now.toISOString(),
    total: answers.length,
    correct: answers.filter((answer) => answer.correct).length,
    answers: answers.map(({ itemId, correct }) => ({ itemId, correct })),
  };
}

export interface ItemAccuracy {
  itemId: string;
  seen: number;
  correct: number;
}

/** How often each item was answered correctly across the history, weakest first. */
export function itemAccuracy(history: readonly QuizResult[]): ItemAccuracy[] {
  const byItem = new Map<string, ItemAccuracy>();
  for (const result of history) {
    for (const answer of result.answers) {
      const entry = byItem.get(answer.itemId) ?? { itemId: answer.itemId, seen: 0, correct: 0 };
      entry.seen += 1;
      if (answer.correct) entry.correct += 1;
      byItem.set(answer.itemId, entry);
    }
  }
  return [...byItem.values()].sort(
    (a, b) =>
      a.correct / a.seen - b.correct / b.seen ||
      b.seen - a.seen ||
      a.itemId.localeCompare(b.itemId),
  );
}

/** Percentage, rounded; 0 for an empty quiz. */
export function percent(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((correct / total) * 100);
}
