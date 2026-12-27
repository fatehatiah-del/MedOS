# Readiness dashboard

`/readiness` (sidebar: **Readiness**) answers "how ready does my recorded study say I am, and what
should I practise next?". Like [statistics](statistics.md), it is built only from what you have done
in MedOS: nothing is estimated or AI-generated, and every number shows the counts behind it.

## What it shows

| Section               | Shows                                                                                          |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| Readiness             | The semester's readiness index and each of its components, with their counts and rules.        |
| Weak areas to drill   | The weakness engine's items (see [statistics](statistics.md)) with a link to practise each.    |
| Daily review activity | A heatmap of the last 26 weeks: flashcard reviews, MCQ answers and recall ratings per day.     |
| By specialty          | Each course: its readiness index, MCQ accuracy, 30-day retention, overdue cards, lectures.     |
| By organ system       | MCQ accuracy grouped by organ system, then topic, weakest first, each topic with a drill link. |

Days are campus days (Europe/Berlin), Monday first. A heatmap square's shade steps in quarters of
the busiest day in the window.

## The readiness index

The index is the plain average of the components below that have enough data. A component without
enough data says "Not enough data" and is left out of the average, never counted as zero. With fewer
than three measured components there is no index.

| Component           | Value                                                                    | Minimum data |
| ------------------- | ------------------------------------------------------------------------ | ------------ |
| Lectures completed  | Lectures you marked complete, out of all lectures                        | 1 lecture    |
| MCQ accuracy        | MCQ answers correct                                                      | 10 answers   |
| Flashcard retention | Flashcard reviews in the last 30 days not rated Again                    | 10 reviews   |
| Active recall       | Rated Question Bank items whose latest rating is Good or Easy            | 5 items      |
| Reviews on time     | Reviewed flashcards that are not yet due                                 | 1 card       |
| Consistency         | Days in the last 14 with a flashcard review, MCQ answer or recall rating | none         |

Bands: under 50 **Low**, 50 to 74 **Building**, 75 and above **Strong**.

The index summarises recorded study. It is not a prediction of an exam result. It goes beyond the
specification's "no mastery score" line (§28) because it was asked for; it stays transparent by
showing every component, its counts and its rule.

## Drilling a weak area

- A weak lecture, or a weak topic that belongs to one lecture, links to that lecture, where its MCQ,
  Question Bank and flashcards are.
- A weak topic across lectures, or a concept you marked difficult, links to the course's flashcard
  review.
- In **By organ system**, each topic links to the lecture with the most wrong answers on it.

## Organ systems

Topics are matched to organ systems by keyword stems at the start of a word in the quiz's own topic
name; a topic that matches none is "General and unclassified". The list and stems are the same as
the clinical analytics in the open analytics change (PR #5); once both are merged, the readiness
module should use that module's `organSystemOf` instead of its own copy.

## Code

- Rules: `packages/study-engine/src/readiness.ts` (heatmap, organ systems, readiness index).
- Data: `packages/database/src/access/readiness.ts` (`scope.readiness.overview()`), read-only.
- Screen: `apps/web/src/app/(app)/readiness/page.tsx`, `apps/web/src/features/readiness/`.
