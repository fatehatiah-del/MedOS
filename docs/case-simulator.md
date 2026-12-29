# Branching clinical case simulator

The third tab on `/clinical-reasoning` (`?tool=simulator`). A case walks one decision at a
time from the presenting complaint to management, scores each step, explains every choice,
and lets some choices send the case down a branch where the patient deteriorates before the
case rejoins the main path.

Code: `apps/web/src/features/case-simulator/`.

## How a case works

- A case is a graph of steps (`types.ts`). Each step belongs to one of seven stages, in
  this order: presenting complaint, history, examination, labs and imaging, differential,
  diagnosis, management.
- A step is single choice (radio) or multiple choice (checkboxes, with a pick limit). New
  information for the step (results, what happened since) is shown above the question.
- Each option carries points: positive for good choices, zero for neutral ones, negative
  for unhelpful ones. Options that could harm the patient are flagged `harmful` and called
  out in the feedback and the summary.
- A single-choice option may name a `next` step, which is how branches work. Multiple-choice
  steps never branch.

## Scoring

`engine.ts` is a pure reducer (`toggle`, `submit`, `continue`, `restart`), tested without a
browser.

- A step's maximum is its best option (single choice) or its best options up to the pick
  limit (multiple choice). The score is the sum of the chosen options, kept between zero
  and that maximum.
- Each step is marked best answer, partly right or missed, with the feedback for every
  chosen option and every scoring option that was left out, plus a teaching point.
- The summary gives the total for the route taken (a branch adds its own steps to the
  total), the number of harmful choices, points by stage, whether the run left the main
  path, the final diagnosis and the key points.
- The latest and best percentage per case are kept on this device in `localStorage`
  (`medos-case-simulator-results`) and the best is shown beside each case in the list.

`validateSimCase` checks a case's structure: unique ids, links that resolve, no loops, every
step reachable, at least two options and one scoring option per step, and every route
visiting all seven stages in order. The seed cases are tested against it.

## Seed cases and provenance

Six cases ship with the simulator (`cases.ts`), one per specialty: diabetic ketoacidosis,
meningococcal meningitis, anaphylaxis, acute appendicitis, iron deficiency anaemia from a
caecal cancer, and paracetamol overdose. None repeats a DDx trainer vignette.

- They were written by Claude for practice and are not taken from the user's lectures
  (CLAUDE.md §31, §48). The UI says so on every case.
- **They have not been checked against a source or by a clinician.** Each case is marked
  `review: "unverified"` and shows a VERIFY badge, and no citation is attached, because none
  was read for them. A case should only be switched to `"verified"` once someone has checked
  it, at which point its sources can be listed the way `clinical-reasoning/sources.ts` does.
- Every figure in the teaching text (a dose, a threshold, a time window) carries `[VERIFY]`,
  rendered as a badge. Tests fail if a figure in options, feedback, teaching points or key
  points has no marker, or if English and German carry a different number of markers.
- The German text is Claude's translation and has not been reviewed by a native speaker;
  the German UI says so.

## Relation to the other case tools

- **Clinical Cases runner** (`/cases`, `features/clinical-case/`): runs the user's own
  imported case files with free-text answers, hints, model answers and an OSCE rubric. It
  ships no content. The simulator is the opposite shape: bundled cases, fixed options,
  automatic per-step scoring and branches.
- **DDx trainer** (first tab): one screen per vignette (red flags, top three, first test).
  The simulator spreads the reasoning over seven stages and lets earlier choices change what
  happens next.
- **OSCE station** (second tab): timed history-taking against a checklist. The simulator is
  untimed.

The simulator reuses the clinical reasoning tools' English/German helpers and VERIFY badge
(`clinical-reasoning/bilingual.ts`, `verify-text.tsx`). Its interface text lives beside the
feature rather than in `i18n/catalog.ts`, like the other two tools on the page.
