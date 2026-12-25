# Clinical cases and OSCE stations

`/cases` runs clinical case vignettes stage by stage, as practice or as a timed
OSCE station. MedOS ships no cases and writes no medical content: every case
comes from a JSON file the user writes from their own handouts, station sheets
or notes, and every case names its source.

Code: `apps/web/src/features/clinical-case/`.

## Case file format (version 1)

```json
{
  "format": "medos-clinical-cases",
  "version": 1,
  "cases": [
    {
      "id": "week-6-station-1",
      "title": "<title from your handout>",
      "course": "communication-skills",
      "source": "<where the case comes from, e.g. Week 6 OSCE handout>",
      "stem": "<the scenario as written in the source>",
      "stages": [
        {
          "kind": "history",
          "title": "<optional, defaults to the stage name>",
          "prompt": "<what the student is asked to do>",
          "information": "<optional: findings given on entering the stage>",
          "hints": ["<optional, revealed one at a time>"],
          "modelAnswer": ["<the points a good answer covers>"]
        }
      ],
      "osce": {
        "minutes": 8,
        "passPercent": 60,
        "rubric": [
          {
            "id": "introduces",
            "criterion": "<marking criterion>",
            "points": 2,
            "stage": "history"
          }
        ]
      }
    }
  ]
}
```

- `kind` is one of `history`, `examination`, `diagnostics`, `differential`, `management`.
  Stages run in the order listed.
- `id` and `course` are slugs (lowercase letters, digits, hyphens). `course` is optional.
- `source` is required. `osce` is optional; without it a case is practice only.
- `passPercent` is optional. MedOS shows pass or fail only when the source gives a pass mark.
- Rubric `points` are whole numbers from 1 to 20 (default 1); `id` defaults to `item-N`;
  `stage` is optional and must name a stage the case has.
- A file is accepted whole or not at all; every problem is reported with its path,
  such as `cases[0].stages[1].modelAnswer`.

## Modes

- **Practice**: untimed. Move back and forth, reveal hints one at a time, and show each
  stage's model answer when ready.
- **OSCE station**: counts down from `minutes`, moves forward only, and keeps model
  answers hidden. When the last stage is done, the station is ended early, or time runs
  out (the station then ends at its deadline), answers lock and the rubric is marked
  by the student or a peer examiner, with the model answers and the student's answers
  side by side.

The summary shows time per stage, hints used and the rubric score, and can be saved
as Markdown or JSON (`medos-case-attempt`, version 1).

## Storage

Imported cases and the last 50 attempts are kept in this browser (localStorage) and
are validated again on every read. Nothing is sent to the server. Removing a case
removes its attempts. Server-side storage and sync across devices are possible follow-ups.
