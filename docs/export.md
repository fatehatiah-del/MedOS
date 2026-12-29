# Export and backup

Your data in open formats (specification §37, BUILD_PLAN Phase 20). **Settings → Export and backup**
downloads it; nothing in the export needs MedOS to be read.

| Download          | File                                   | What it is                                                                    |
| ----------------- | -------------------------------------- | ----------------------------------------------------------------------------- |
| Everything (.zip) | `medos-export-YYYY-MM-DD.zip`          | All of the below, plus a `README.txt` explaining each file.                   |
| JSON              | `medos-export-YYYY-MM-DD.json`         | Every record, exactly as stored. The complete, lossless export.               |
| CSV (.zip)        | `medos-export-YYYY-MM-DD-csv.zip`      | One spreadsheet per kind of record, under `csv/`.                             |
| Markdown          | `medos-export-YYYY-MM-DD.md`           | Highlights, notes, bookmarks, Review Later questions and flashcards, to read. |
| Anki (.txt)       | `medos-flashcards-anki-YYYY-MM-DD.txt` | Flashcards for Anki's File → Import.                                          |

Each is a `GET /api/export?format=all|json|csv|markdown|anki`. Signed out it answers 401; an unknown
format is a 400. The response is an attachment, `Cache-Control: private, no-store`, never sniffed,
and holds only the signed-in user's data: the snapshot is read through their user scope.

## What is exported

- the course outline (semester → course → week → lecture) with lecture completion;
- highlights, notes, bookmarks and Review Later marks on Study Guides (the passage, the text around
  it, the section) and on lecture PDF pages (the page);
- flashcard decks, cards (with the Study Guide section and passage a card was made from), each
  card's FSRS state, and the full review history. Deleted cards are kept, with `deletedAt`, so their
  reviews still make sense; the Markdown and Anki files leave them out;
- MCQ sessions and every attempt, with the question as the quiz states it (stem, options, correct
  option, topic, slide reference), the option chosen and whether it was right;
- Question Bank attempts with the question, the source's model answer, what you typed and your
  rating; Review Later questions with their note;
- Study Guide reading progress and the last page of each lecture PDF;
- study sessions (activity, times, active seconds);
- calendar events and exams, with their time zone;
- daily plans and their items, your study availability, and difficult concepts.

**Not exported:** sign-in sessions and accounts, sync bookkeeping, the search index (rebuilt from the
rest), and the original files: they are in your own study folder, and the export names each one
with its SHA-256.

## Provenance

Every item that belongs to a lecture carries a `source`:

```json
{
  "courseId": "…",
  "course": "Pharmacology I",
  "courseSlug": "pharmacology",
  "week": 3,
  "lectureId": "…",
  "lecture": 2,
  "lectureTitle": "GPCR signalling",
  "resourceId": "…",
  "resourceKind": "study-guide",
  "file": "StudyGuide.docx",
  "fileContentHash": "<sha-256 of the file>"
}
```

So a flashcard reads Study Guide section → `StudyGuide.docx` → lecture → week → course, and an MCQ
attempt `Quiz.html` → lecture → week → course. Course-level items (a course deck, a session without
a lecture, an exam) have the course and nulls below it. In the CSV files the same appears as the
`course`, `week`, `lecture`, `lecture_title` and `file` columns.

A question that is no longer in its file after a re-import is found by its fingerprint if it moved;
if it is gone, the attempt is exported with `question: null` and its key and fingerprint, never
matched to a different question. A parsed file that cannot be read is treated the same way: the
export never fails because of one.

## Format

`medos-export.json` starts with `"format": "medos-export"` and `"schemaVersion": 1`. Instants are ISO
8601 in UTC, calendar dates `YYYY-MM-DD`, ids the database's UUIDs (so a review still points at its
card and an attempt at its session). The types are in `packages/export/src/snapshot.ts`; removing or
renaming a field is a new schema version.

CSV follows RFC 4180: comma-separated, CRLF line ends, a header row, fields quoted when they contain
a comma, quote or line break, UTF-8 with a byte order mark so Excel reads accents. A text cell that
starts with `=`, `+`, `-`, `@`, tab or carriage return is prefixed with `'` so a spreadsheet shows it
instead of running it as a formula. Numbers are never changed; the JSON is unaltered.

## Anki

`flashcards-anki.txt` is Anki's "Notes in Plain Text" with header lines, so the import needs no
settings (Anki 2.1.55 or later): tab-separated, HTML fields, the Basic note type.

- Deck: `MedOS::<course>::<deck>`, so courses stay separate decks.
- Tags: `MedOS::<course-slug>::week-<n>::lecture-<n>`, plus `MedOS::from-study-guide` for cards made
  from a Study Guide.
- GUID: the card's MedOS id, so importing a newer export updates the same notes.

Scheduling is not carried into Anki (it starts the cards as new); the full FSRS state and review log
are in the JSON for a future two-way sync.

## Anki package (.apkg), one deck

Each deck page has **Export for Anki (.apkg)**: `GET /api/flashcards/decks/<deckId>/apkg`, the
signed-in user's own deck only (401 signed out, 404 for any other deck), private and never cached.

The package is a zip of `collection.anki2` (Anki's legacy collection, schema 11, which Anki 2.1
and later import) and an empty `media` list. It brings its own note type, so nothing needs setting
up in Anki first:

- Note type **MedOS EN/DE**, fields `Front`, `Back`, `Front DE`, `Back DE`, `Source`. The card shows
  the German field under the English one when it has text.
- English and German: lines of a card side that start with `DE:` (or `Deutsch:`) go to the DE
  field, lines starting `EN:` (or `English:`) to the main field, markers removed; an unmarked line
  belongs with the line above. A side without any `DE:` line is copied unchanged, and a side that is
  only German stays in the main field. Nothing is translated or dropped.
- Deck `MedOS::<course>::<deck>`, tags and GUID as in the text export above, so a newer package
  updates the same notes. The note type and deck ids are fixed, so re-importing reuses them.
- Cards start as new in Anki; FSRS state and history stay in MedOS and the JSON export.

There is no SQLite library in the dependencies, so `packages/export/src/sqlite-writer.ts` writes the
database file itself (rowid tables, interior pages and overflow chains, no indexes), following the
published SQLite file format. Its tests open every file it writes with SQLite (`node:sqlite`) and
run `PRAGMA integrity_check`. An import into Anki itself has not been tested in CI.

## Import and restore

Two ways back in, both for flashcards only, both safe to repeat:

- **Anki or CSV into a deck** (deck page → Import cards). Reads Anki's "Notes in Plain Text"
  (headers, HTML fields, `#deck column`, `#tags column`, `#guid column`) or any tab-, semicolon- or
  comma-separated file with front and back first, with CSV quoting. HTML becomes plain text;
  pictures and sounds are reported and left out. Cards start as new (Anki's scheduling is not in
  the file). A card whose text is already in the deck is left alone; a card whose GUID is a card of
  that deck (MedOS's own Anki export) updates its text. Limits: 5 MB, 5,000 cards, 5,000 characters
  a side. Code: `packages/export/src/anki-import.ts`.
- **JSON backup** (Settings → Export and backup → Restore flashcards). The whole file is checked
  first, field by field, against version 1 of the format (unknown, missing or mistyped fields, ids
  repeated, a card without its deck, a review without its card, an answer without its session),
  with up to 25 problems listed by path. Then decks, cards (with FSRS state) and reviews are
  restored: a deck goes to the same deck if it is still there, else the lecture's deck (course
  slug, week, lecture number), else a course deck of the same name. Items keep their ids, so a
  second run copies nothing, and a card already here is replaced only by a newer one from the
  backup. Study Guide cards are relinked to the guide by its content hash, or come back as manual
  cards. A deck whose course is not in MedOS yet is skipped and named. Notes, answers, sessions and
  the rest stay in the file and are listed as not restored. Code:
  `apps/web/src/features/import/backup-schema.ts` (validation, loaded in the browser on demand),
  `packages/database/src/access/flashcard-transfer.ts` (writes, one transaction per batch).

The browser sends both in batches under the 1 MB Server Function limit, and the server checks each
batch again.

## Code

| Where                                             | What                                                              |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| `packages/database/src/access/export.ts`          | `scope.export.snapshot()`: the user's records as one snapshot.    |
| `packages/export/src/snapshot.ts`                 | The format's types and version.                                   |
| `packages/export/src/{csv,markdown,anki}.ts`      | The writers. Pure functions of a snapshot.                        |
| `packages/export/src/archive.ts`                  | `exportFile(snapshot, kind)`: the download, zipped with `fflate`. |
| `apps/web/src/features/export/export-response.ts` | The private response; `app/api/export/route.ts` calls it.         |

Tests: `packages/export/src/export.test.ts` (escaping, formula guard, CSV read back with a strict
RFC 4180 reader, Anki lines, Markdown grouping, zip contents),
`packages/database/src/access/export.test.ts` (another user's data never appears, provenance,
questions read from the file or left out once gone, JSON round trip),
`apps/web/src/features/export/export-response.test.ts` (401, 400, headers) and
`apps/web/e2e/export.spec.ts` (every download from Settings, parsed).
