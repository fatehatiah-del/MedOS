# Clinical reasoning: differential diagnosis trainer, OSCE station and case simulator

`/clinical-reasoning` holds three practice tools behind one page, with an English/German
switch. `?tool=osce` opens the OSCE tab directly and `?tool=simulator` opens the branching
case simulator, described in [case-simulator.md](case-simulator.md).

Code: `apps/web/src/features/clinical-reasoning/`.

## Where the content comes from

MedOS normally ships no medical content of its own (CLAUDE.md §30, §31). This feature is an
explicit exception the user asked for: twelve vignettes and four OSCE stations written by
Claude for practice. The UI labels them as written by Claude and not taken from the user's
lectures, and the university's own material and mark sheets take priority.

- Every vignette lists the sources its teaching points rest on (`sources.ts`), each with the
  date it was read. No citation is given that was not read.
- Every figure in the teaching text (a threshold, a time window, a dose) carries `[VERIFY]`,
  shown as a badge, so it is checked against the guideline the student is taught. A test
  fails if a figure in the teaching text has no marker, or if the English and German text
  carry a different number of markers.
- The German text is Claude's translation and has not been reviewed by a native speaker;
  the German UI says so.

## Differential diagnosis trainer

Twelve vignettes, two each in cardiology, neurology, gastroenterology, pulmonology,
nephrology and acute surgery. For each the student:

1. ticks the must-not-miss red flags among the findings,
2. ranks three differentials, most likely first,
3. chooses the first-line workup.

Marking (`ddx-logic.ts`):

| Part          | Weight | Rule                                                                                      |
| ------------- | ------ | ----------------------------------------------------------------------------------------- |
| Red flags     | 35 %   | (red flags ticked − non-red-flags ticked) / red flags, never below 0                      |
| Differentials | 40 %   | 2 points for a diagnosis in the key's position, 1 for a key diagnosis elsewhere, out of 6 |
| Workup        | 25 %   | All or nothing                                                                            |

Leaving a must-not-miss diagnosis from the key out of the top three is called out
separately. Feedback explains every finding, both the chosen and the first-line workup,
and adds clinical pearls and sources. Answers are kept in memory for the visit only.

## OSCE 8-minute station

- **Clock** (`osce-timer.ts`): 2 minutes history, 4 minutes examination, 2 minutes
  management. Time comes from timestamps, so a background tab does not drift. Start, pause,
  resume, end early and reset; the station ends itself at 8:00. Each phase has its own
  colour, and phase changes are announced to screen readers.
- **Checklist** (`osce-stations.ts`): four sample stations (chest pain, abdominal pain,
  headache, breathlessness). Each item has a phase, a domain (communication, history,
  examination, clinical reasoning, management, professionalism and safety) and a weight from
  1 to 3. The score updates as items are ticked, overall and by domain (`osce-grading.ts`).
- **History** (`osce-history.ts`): saving ends the station and stores the attempt in this
  browser's localStorage (`medos.osce-sessions.v1`, newest 50). Saving again after more ticks
  updates the same entry. Entries are validated on every read; invalid ones are dropped. If
  the browser refuses to store, the page says so. Nothing is sent to the server.
- **Export**: JSON file `medos-osce-sessions-YYYY-MM-DD.json`:

```json
{
  "format": "medos-osce-sessions",
  "version": 1,
  "exportedAt": "2026-12-26T12:00:00.000Z",
  "sessions": [
    {
      "id": "…",
      "stationId": "chest-pain",
      "completedAt": "…",
      "elapsedMs": 412000,
      "checkedItemIds": ["introduce", "consent"],
      "earned": 3,
      "possible": 32,
      "percent": 9.4,
      "byDomain": [{ "key": "communication", "earned": 1, "possible": 5, "percent": 20 }]
    }
  ]
}
```

## Relation to other features

The Clinical Cases runner (`/cases`, separate branch) runs the user's own case files with a
single countdown. This page is the fixed 2/4/2 station format with bundled practice content,
a weighted domain breakdown and saved history. The two can later share a timer.
