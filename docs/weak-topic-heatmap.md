# Weak-topic heatmap

Smart Study opens with a table of weak areas: one row per course, one column per organ system, each
cell a band from the user's own evidence. A cell links to Smart Study narrowed to that course and
system: `/smart-study?course=<slug>&system=<organ system>`.

## Evidence

The heatmap reads the same inputs as the Smart Study queue (`SmartStudyOverview.items`), so the two
agree:

- **MCQ answers by topic.** A topic is placed in an organ system by its name with the shared
  keyword taxonomy (`ORGAN_SYSTEMS`, `organSystemOf`). Answers without a topic are left out, as in
  the mastery view, so no answer is counted twice.
- **Flashcards by lecture.** Learnt cards whose recall now is below the target (FSRS), overdue cards
  and lapses. A lecture is placed by its title.

Organ systems without evidence in any course, and courses without evidence, are not shown.

## Bands

Stated thresholds (`HEATMAP_RULES`), never a score:

| Band            | MCQ                                  | Flashcards                                  |
| --------------- | ------------------------------------ | ------------------------------------------- |
| Weak            | under 70% correct, 5 or more answers | 25% or more of 5+ learnt cards below target |
| Developing      | between weak and secure              | between weak and secure                     |
| Secure          | 85% or more, 10 or more answers      | under 10% below target                      |
| Too little data | fewer than 5 answers                 | fewer than 5 learnt cards                   |

A cell is weak when either kind of evidence is weak, and secure only when every kind with enough
data is secure.

## Smart Study filter

`?course=&system=` keeps the queue entries of that course whose topic or lecture the same rule
places in that system. An unknown system name is ignored. PR #15 adds `?course=&topic=&lecture=`
(`features/smart-study/filter.ts`) with the same meaning for `course`; once both are merged,
`system` becomes one more field of that filter.

## Accessibility

The heatmap is a table with row and column headers. Each cell writes its band (colour is never the
only cue) and its link's name carries the course, system, evidence and destination in words. Empty
cells say "No data" to screen readers. The table scrolls with the keyboard on narrow screens.

Code: `packages/study-engine/src/weak-topic-heatmap.ts` (pure) and
`apps/web/src/features/weak-topic-heatmap/`, `apps/web/src/features/smart-study/system-filter.ts`.
