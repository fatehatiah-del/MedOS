# Smart Study: FSRS retention and forecast, the weak-topic queue, clinical search

Three tools for exam revision, all computed from your own activity. None of them changes imported
material, and flashcard review stays one course at a time.

| Where              | What                                                                 |
| ------------------ | -------------------------------------------------------------------- |
| `/smart-study`     | What to revise next, the 14-day review forecast, your target recall. |
| `/search/clinical` | Every study item, searched as you type and filtered by facets.       |

`/smart-study?course=<slug>&topic=<topic>` (or `&lecture=<id>`) narrows the queue to one weak area;
the [Readiness](readiness.md) dashboard's Drill links open it this way. Topics are compared ignoring
case and spacing, a lecture filter keeps the lecture and topics drawn only from it, and **Show
everything** clears the filter (`apps/web/src/features/smart-study/filter.ts`).

## FSRS: memory, retention and forecast (`packages/fsrs`)

MedOS schedules with FSRS through `ts-fsrs` 5.4 (FSRS-6 parameters, no fuzz). FSRS-4.5 and FSRS-5
are the same model with the forgetting curve's decay fixed at 0.5; FSRS-6 learns it (default
0.1542). `memory.ts` writes the model out as formulas:

- **Retrievability** `R(t, S) = (1 + F·t/S)^(−d)`, `F = 0.9^(−1/d) − 1`, so `R(S, S) = 90 %`.
- **Interval for a target** `I(r, S) = S/F · (r^(−1/d) − 1)`; at `r = 0.9` it is `S`.
- **Stability** S (days to 90 %) and **difficulty** D (1–10) are updated by ts-fsrs on each rating.

Tests check these against ts-fsrs's own curve.

**Desired retention** is a per-user setting (`flashcard_settings.desired_retention`, migration
0018), 70–97 %, whole percent, 90 % without a choice. `review()` and `previewDue()` take
`{ desiredRetention }`; rating a card and the interval labels on the rating buttons use the
user's setting. A new target changes no stored card: each card is spaced for it the next time it
is rated. Stability and difficulty do not depend on the target, only the next due date does.

**Forecast** (`forecast.ts`): learnt cards overdue now, due on each of the next 14 days (days
start at midnight in the semester's time zone, so a daylight-saving day is still one day), due
later, the mean chance of recall now, and how many cards are below the target. New cards are
counted apart: they enter through the daily new-card limit.

## The weak-topic queue (`packages/study-engine/src/smart-queue.ts`)

Items are lectures (cards and all their MCQ answers) and MCQ topics. An item enters only when a
rule in `QUEUE_RULES` is met, and it shows exactly the facts that met it:

| Signal           | Rule                                                           |
| ---------------- | -------------------------------------------------------------- |
| Overdue cards    | at least one learnt card is due                                |
| Fading memory    | ≥ 25 % of a lecture's learnt cards (≥ 3) are below your target |
| Flashcard lapses | ≥ 3                                                            |
| MCQ accuracy     | below 75 % over ≥ 3 answers                                    |
| Repeated errors  | a question answered wrong at least twice                       |

The order comes from the published weights in `QUEUE_WEIGHTS` (out of 100), raised by up to half
when the course's exam is within 21 days (a course exam from the calendar, else the final
examination period). The number orders the list; it is never shown as a score. Each entry links to
its course's review session (cards) and its lecture.

## Clinical search (`packages/study-engine/src/clinical-search.ts`)

The server builds a catalogue once per page load (`scope.studyCatalog.list()`): Study Guide
sections, MCQ questions, Question Bank items and flashcards, with text clipped to 2,000 characters.
The browser searches it on every keystroke without a request.

- **Full text**: every word must appear in the title or text. Text is folded (case, accents,
  ß → ss) so "Schilddrüse" and "schilddruse" match, and a word may be part of a German compound
  ("insuffizienz" finds "Herzinsuffizienz"). Title matches rank first.
- **Facets**: course, type, organ system, mastery, difficulty, language, bookmarked. Within a facet
  any chosen value matches; across facets all must. Counts show what each value would add.

| Facet        | Source                                                                                                                                                                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organ system | Keyword beginnings in the item's text, English and German (`CLINICAL_SYSTEMS` in `organ-systems.ts`, which rolls each facet up to a grouped system with `CLINICAL_SYSTEM_GROUPS`). A search aid, not a clinical classification. Items may have several or none. |
| Language     | English and German function words; for German also umlauts, ß and endings such as -ung.                                                                                                                                                                         |
| Difficulty   | Cards: FSRS difficulty (< 4 easy, < 7 medium). MCQ: your share correct (≥ 80 % easy, ≥ 50 % medium). Question Bank: your latest rating. Study Guide: none.                                                                                                      |
| Mastery      | Cards: new; learning steps; review below 80 % recall now = shaky; stable ≥ 21 days = mastered. MCQ: last answer wrong = shaky; ≥ 2 right at ≥ 80 % = mastered. Question Bank: Again/Hard = shaky, Good = learning, Easy = mastered.                             |
| Bookmarked   | Study Guide sections you bookmarked. MCQs, Question Bank items and cards have no bookmarks.                                                                                                                                                                     |

## Not yet

- The retention setting is not in the JSON export yet.
- Undoing a rating (open PR #5) replays history at the default target; after a target change it
  reports the history mismatch and keeps the rating.
- Clinical search loads the whole catalogue; for a much larger library, page it on the server.
