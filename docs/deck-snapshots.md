# Deck snapshots

Each deck has a Snapshots page (`/flashcards/<course>/decks/<deck>/snapshots`) for
versioned copies of its cards, so a big edit can be compared and undone.

Code: `apps/web/src/features/deck-snapshot/`.

## Snapshot format (version 1)

```json
{
  "format": "medos-deck-snapshot",
  "version": 1,
  "createdAt": "2026-12-25T09:00:00.000Z",
  "deck": { "id": "<deck uuid>", "name": "<deck name>", "course": "<course slug>" },
  "cards": [{ "id": "<card uuid>", "front": "...", "back": "..." }],
  "checksum": "sha256-<hex>"
}
```

The checksum is SHA-256 over the canonical JSON (keys sorted at every level) of all
fields except `checksum`. Any change to the file, including the deck name, makes it
fail verification. Snapshots hold card text only: scheduling and review history stay
on the server and a restore never rewrites them.

## Versions

"Take a snapshot" reads the deck from the server and keeps it as the next numbered
version in this browser (the last 10 per deck). Each version can be downloaded as a
JSON file. If the browser's storage is full, the snapshot is downloaded instead.

## Compare and restore

Restoring from a version or an imported file first verifies the checksum, then reads
the deck again and shows:

- **changed**: cards in both whose text differs. Restoring puts the snapshot's text back
  and keeps the card's schedule and history.
- **not in the deck**: cards that were deleted. Restoring adds them as new cards with a
  fresh schedule; the old card's history stays where it was. A card that an earlier
  restore already added back (same text, new id) counts as present.
- **new since, kept**: cards added after the snapshot. A restore never deletes cards.

Each card can be ticked or unticked. A snapshot from another deck can be restored too;
its cards are added as new cards.

Restores are conflict-safe. The preview records a fingerprint of the deck (SHA-256 of
its card ids and text); the server refuses the restore if the deck changed since,
including from another tab or device, and nothing is written. Before a restore that
rewrites cards, the deck as it is is kept as a new version, so the restore can be undone.
Large restores go in batches of up to 200 cards; each batch returns the deck's new
fingerprint for the next. Batches are not one database transaction: if one fails, the
message says how many cards were restored before it.

This is separate from the account-wide JSON backup and restore that PR #5 adds.
