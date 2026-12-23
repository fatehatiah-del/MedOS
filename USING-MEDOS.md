# Using MedOS on your own

This guide is for using MedOS day to day, without any development help. MedOS is not finished
(see "What is not built yet"), but everything listed under "What you can do" works and is tested.

## Start and stop

**Start:** double-click **MedOS** on your Desktop (or `Start MedOS.cmd` in
`C:\Users\fateh\Documents\MedOs`). A black window opens and, after about 10 seconds, your browser
opens MedOS at **http://localhost:3000**. The first page load after starting can take up to a
minute while MedOS prepares itself; later pages are quick.

Each start first brings your database up to date with the installed version of MedOS (after an
update this adds what the new version needs; otherwise it takes a moment and changes nothing). If it
says the database could not be updated, MedOS is probably already open in another black window:
close that one and start again.

**Keep the black window open** while you use MedOS. **To stop MedOS**, close that window.

**Sign in** with fatehatiah@gmail.com and your password (or Google, if you set it up). Everything is
stored on this computer only.

MedOS runs on this computer, so it is not reachable from your phone or another computer yet; that
comes once you deploy it (see `docs/deployment.md`).

## What you can do

| Where                                       | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Courses** → a course → a lecture          | Everything for a lecture in one place, and **Mark lecture complete** (only you ever complete a lecture).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Lecture → **Open Study Guide**              | Read the guide with contents, figures and tables. Select text to Highlight, Add note, Bookmark, Review later or Create flashcard. Reading progress is shown; it never completes the lecture.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Study Guide → **Open notebook** (Alt+N)     | Your own notes for the lecture, beside the guide in the same fonts: headings, fonts and sizes, text colour, highlights, alignment, sub/superscript, lists, checklists, tables (merge cells), boxes (Exam trap, Clinical link…), **formulas** (Σ button, or type `$$x^2$$`; click one to edit) and **images** (image button, paste or drag in). **Dictation**: click the mic button to talk and click it again (or press Esc) to stop; say “comma”, “full stop”, “new line”, “new paragraph” (Chrome or Edge, needs the microphone allowed). **Autocorrect** fixes misspelt words as you type (the key next to the right one, swapped or missing letters, a missed space, “the the”) and fast-typing punctuation (a space before a comma, a missing space after one, “,,”, double spaces, “dont” → don’t) and leaves your course's terms and abbreviations alone; press Backspace straight after a correction to put your word back, and it is remembered. No red underlines while it is on (More → Autocorrect). Saved automatically. Select guide text → **To notebook** to quote it. Drag the pane's edge to resize; the expand button opens it full page. |
| Sidebar → **Notebooks**                     | Every lecture notebook with notes in it, by course, week and lecture. Notebooks are included in Export.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Lecture → **Open lecture**                  | The original lecture PDF, or a PowerPoint lecture shown as PDF (synced from a computer with PowerPoint): pages, zoom, fullscreen, page bookmarks, notes and Review later, resume where you left off, download.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Lecture → **Practise MCQ**                  | Learn mode (answer and explanation after each question), Exam mode (timed, results at the end), USMLE mode. **Review later** marks a question after you answer it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Lecture → **Practise recall**               | Question Bank: think or type your answer, reveal the model answer, rate Again / Hard / Good / Easy. **Review later** marks a question after you reveal it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Lecture → **Open deck** / **Flashcards**    | Write flashcards (or create them from Study Guide text), then **Review** one course at a time. Scheduling is automatic (FSRS).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Sidebar → **Review**                        | Everything you marked: Review later, Notes, Highlights, Bookmarks, by course. **Open** goes to the exact place; **Done** clears a Review later item.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Sidebar → **Question Bank**, **Flashcards** | All your banks and decks by course.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Sidebar → **Settings** → Export and backup  | Download everything you made or recorded: **Everything (.zip)**, or JSON, CSV, Markdown (your notes to read) or an Anki file. See "Your data and backups" below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Top right → theme                           | Light, dark or system theme.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Keyboard shortcuts are shown under each practice screen (for example A–D to answer, Space to show a
flashcard's answer, 1–4 to rate).

## What is not built yet

All 22 phases in `BUILD_PLAN.md` are built. MedOS is ready to be put online, but it is not online
yet: that is a step you take when you choose, following `docs/deployment.md` (a database, a file
bucket and a host; `npm run db:transfer` brings your existing history across). Until then it
runs on this computer only. In **Settings**, study availability and Sync are shown but not
editable there yet (set your study time on the **Study Plan** page). There is no AI, by design,
until a provider is configured.

## Your data and backups

- Your study data (progress, notes, highlights, answers, cards, reviews) is in
  `C:\Users\fateh\Documents\MedOs\.medos\pgdata`.
- Copies of your imported files and their images are in `C:\Users\fateh\Documents\MedOs\.medos\objects`.
- **Never delete the `.medos` folder.** Your study folder (`Downloads\S5`) is only ever read; MedOS
  never changes it.

**Backups made so far** (one before each upgrade) are in `.medos\backups`, for example
`pgdata-before-phase12`.

**To export your data** (any time, while MedOS runs): **Settings → Export and backup →
Everything (.zip)**. The zip holds a `README.txt` explaining each file; the JSON file is the
complete record, the `csv` folder opens in Excel, `medos-notes.md` is your notes and highlights to
read, and `flashcards-anki.txt` imports into Anki (File → Import). Each item names the course, week,
lecture and file it came from. Only the flashcards in the JSON file can be loaded back
(**Settings → Export and backup → Restore flashcards from a JSON backup**, with their schedule and
review history); everything else is a copy to keep or use elsewhere, so for a full restore keep the
database backups below. Cards from Anki or a CSV file go in from a deck's page (**Import cards**).

**To make your own backup:** stop MedOS (close the black window), then copy the folder
`.medos\pgdata` to somewhere safe (for example `.medos\backups\pgdata-my-backup-<date>`, or a USB
stick). Copying while MedOS runs may give an unusable copy.

**To restore a backup:** stop MedOS, rename `.medos\pgdata` to `.medos\pgdata-old`, copy the backup
folder to `.medos\pgdata`, and start MedOS. Anything you did after that backup is not in it.

## Importing new material (when you decide to)

You decided to wait with new files until deployment. When you want to import them anyway (for
example the Pathophysiology Anemias files now in `Downloads\S5\Pathophysiology\w1`):

1. Stop MedOS (close the black window): the import needs the database to itself.
2. Open **Command Prompt**, then run:

   ```
   cd /d C:\Users\fateh\Documents\MedOs
   npm run medos-sync -- sync --dry-run --source "C:\Users\fateh\Downloads\S5" --user fatehatiah@gmail.com
   ```

   This **only shows** what would happen. Read it.

3. If it looks right, run the same command without `--dry-run`. New files are copied into MedOS and
   read (Study Guides, quizzes, question banks, PDFs). Nothing in your S5 folder is changed, and
   nothing you already did in MedOS is lost.
4. Start MedOS again.

Folder layout MedOS understands: `S5\<course>\w<week>\[lecture-1\]<files>`, for example
`S5\Pharma\w2\Pharmacology_StudyGuide.docx`. More detail: `docs/sync.md`.

### Giving friends the same material

1. On Vercel (project `med-os` → Settings → Environment Variables), add your friends' emails to
   `AUTH_ALLOWED_EMAILS`, separated by commas, keeping yours. Redeploy, then they sign up.
2. The **Publish to MedOS** button copies your material into the friends listed in
   `bb-pipeline\src\sync_check.py` (`FRIENDS`) after each publish; ones not signed up yet are skipped. To do it by hand (with the same database settings as the publish):

   ```
   npm run medos-sync -- mirror --from fatehatiah@gmail.com --to <friend emails, comma-separated> --skip-missing --dry-run
   npm run medos-sync -- mirror --from fatehatiah@gmail.com --to <friend emails, comma-separated> --skip-missing
   ```

Friends get their own copy: their progress, notes and renames are theirs, and they never see yours.

## Troubleshooting

| Problem                                            | What to do                                                                                                                    |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| "The embedded database is open in another process" | MedOS is already running (or an import is). Close the other black window, then try again.                                     |
| The browser shows "can't reach this page"          | MedOS is still starting. Wait 10–20 seconds and reload. If the black window shows an error, close and restart it.             |
| It says port 3000 is in use                        | MedOS is probably already running in another window: use that one, or close it and start again.                               |
| A page shows "Something went wrong"                | Reload the page. If it keeps happening, stop and start MedOS.                                                                 |
| You forgot your password                           | There is no password reset yet (MedOS has no email). Sign in with Google if it is set up; otherwise it needs a technical fix. |
| "Node.js is not installed"                         | Install Node.js 22 or newer from https://nodejs.org, then start MedOS again.                                                  |

## For a developer picking this up

Read `README.md`, `CLAUDE.md` (the specification) and `BUILD_PLAN.md` (the phases). Phases 0–12 are
complete and committed; each phase has a document in `docs/`. `npm run validate` runs every check.
