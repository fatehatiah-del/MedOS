# Exam countdown

`/exam-countdown` shows the days left to each exam and the daily pace that covers its scope in time.
Exam dates are entered by hand (`CLAUDE.md` §23); the Semester 5 final exam period is shown as a hint.
An exam can belong to one of the six courses or to anything else, such as a Semester 6 block.

For each exam the user enters the topics in scope, how many are already covered, the flashcards not
yet learned and the reviews due now. The planner (`apps/web/src/features/exam-countdown/logic.ts`)
is plain arithmetic:

- days left: from today to the exam; today counts, the exam day does not
- review-only days: the last `bufferDays` days before the exam (default 2), never all of them
- topics per day and new cards per day: what is left, divided by the learning days, rounded up
- reviews per day: the current backlog divided by all days left, rounded up
- time per day: from the user's own pace (minutes per topic, per new card, per review)

The pace settings are the user's estimates, not evidence-based constants, and the page says so.
Reviews of cards learned during the window are not forecast; the flashcard scheduler's daily due
count stays the authority for reviews.

"Today's exam load" adds every exam's targets for today and compares them with the time available
today (2.5 h on weekdays, 4 h at weekends by default, editable). A seven-day look-ahead shows the
same per day.

Everything is kept in this browser's local storage under `medos.exam-countdown.v1`, versioned and
validated on read; damaged data falls back to an empty plan. Nothing is sent to the server, so the
countdown does not sync between devices.
