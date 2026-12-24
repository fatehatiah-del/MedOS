# Exam simulation

A timed exam across every lecture of a course, built from the course's imported MCQ quizzes.
`CLAUDE.md` §11 (Exam Mode) and §24 (Exam Planning) are the specification; this file describes
what was built. The per-quiz Learn, Exam and USMLE modes are unchanged (see `mcq.md`).

## Where it is

| Address                     | Shows                                                     |
| --------------------------- | --------------------------------------------------------- |
| `/courses/<course>/exam`    | Setting up an exam, the exam in progress, or its results. |
| `/api/study-decks/<course>` | The course's study deck (JSON), which the page loads.     |

The course page shows **Exam simulation** in its header when at least one lecture has a quiz.

## Setting up

- **Lectures:** all lectures with a quiz, or the ones ticked.
- **Number of questions:** any number up to what is available, with shortcuts (20, 40, 60, 100, all).
- **Time limit:** 90 seconds a question (as the lecture Exam mode), a total in minutes (1–600), or
  untimed.
- **Shuffle** across lectures (on by default); otherwise course order.

Questions come only from the imported quizzes; nothing is generated.

## During the exam

One question at a time, with the lecture it comes from, a navigator (answered, unanswered,
flagged), previous and next, and keys: A–D or 1–4 to choose, F to flag, ← → to move.

- **Countdown:** from an absolute deadline, so a reload or a closed tab does not stop the clock.
  Spoken warnings at five minutes and one minute; at zero the exam is submitted. An exam whose time
  ran out while the page was closed is submitted when the page opens again.
- **Review flagged:** a drawer listing the flagged questions (or the unanswered ones), each a link
  back to the question, with **Submit exam** at the end. Submitting with flagged or unanswered
  questions offers **Review first**.
- Progress is saved on this device after every change. If the browser refuses (storage full or
  disabled) the page says so.

## Results

- The score of scored questions (an unanswered question counts as not correct; a question whose
  source states no answer is not scored), answered and flagged counts, and the time taken.
- **Domain breakdown:** the score by lecture ("Week 3 · Lecture 1 · …") and by topic.
- **Weak topics:** topics with at least two scored questions below 70%, weakest first (weak
  lectures when no topic is weak). **Drill weak topics** starts a new exam on those topics: the
  questions missed in this exam first, then the rest of those topics, shuffled; 10, 20 or 40
  questions, untimed or timed.
- **Question review:** missed, flagged or all questions, with the correct answer, the source's
  explanation, why the other options are wrong and its reference.
- The last ten results of each course are listed on this device.

## How it works

`src/features/exam-simulation/`:

| File                                                                                  | Does                                                                                        |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `deck.ts`                                                                             | The deck format; builds it from the course's quizzes.                                       |
| `course-deck.ts`                                                                      | Loads a deck through the user's scope; the API response (401, 404, private JSON).           |
| `engine.ts`                                                                           | Pure: question selection, the exam's state, the timer, marking, domains, weak areas, drill. |
| `storage.ts`                                                                          | The exam in progress and the history on this device, as an external store.                  |
| `exam-simulation.tsx`, `setup-form.tsx`, `runner.tsx`, `countdown.tsx`, `results.tsx` | The page.                                                                                   |

**Marking happens on the device.** The lecture MCQ modes mark answers on the server; a simulation
has to keep working offline, so the deck carries the answer key. The key travels apart from the
questions (`answers`, not inside each question), and the exam screens never read it: only marking
and the results do. Marking follows the server's rules (`isCorrect`).

**Simulations are kept on this device only.** They do not create MCQ sessions or attempts, so they
do not change lecture completion, MCQ statistics or the weakness engine. Recording a finished
simulation as server-side attempts is a possible follow-up.

The deck is built per request from the quizzes as they are now (no copy is stored on the server).
A quiz whose file changed after it was read is counted in `outdatedQuizzes` and the page asks for a
sync.
