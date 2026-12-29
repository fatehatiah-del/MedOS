# Study streak calendar

Statistics → Semester shows the last 12 weeks of study as a calendar: one square per day, a column
per week, Monday at the top, with the current and the longest streak.

- **What counts.** Minutes of finished timed study per day (the same sessions as the study timer,
  sent by the server as `ProgressSummary.studyDays`), plus minutes logged by hand on this device for
  study without the timer. A day with at least one minute is a study day, as in the server's own
  streak. Not having studied yet today does not break the current streak.
- **Longest streak** is counted over every day stored, not only the 12 weeks shown.
- **Shades** come from fixed bands, so a square means the same in every week: none, 1–29 min,
  30–59 min, 1–2 h, 2 h or more (`STUDY_MINUTE_BANDS`).
- **Storage.** The calendar keeps its data in this browser's local storage
  (`medos.study-calendar.v1`), so it still shows the last known weeks offline. Each visit replaces the
  timer days with the server's totals (a deleted session disappears, nothing is counted twice);
  hand-logged minutes stay on this device only and are never sent anywhere. Damaged or foreign data
  falls back to an empty calendar.
- **Accessibility.** The squares are a table: every day's date and minutes are text for screen
  readers, the shades are never the only cue, and the calendar scrolls with the keyboard on narrow
  screens. The form for logging minutes reports errors in words linked to the field.

Code: `packages/study-engine/src/study-calendar.ts` (calendar and streak math, pure) and
`apps/web/src/features/study-calendar/` (storage and view). The 26-week heatmap on Readiness is a
different measure: graded events (reviews and answers) per day, not study minutes.
