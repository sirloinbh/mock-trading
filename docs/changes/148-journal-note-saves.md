# #148 Stop journal note saves from losing or overwriting text

## Why

Each save sent both notes from the row on screen, so a second note saved while the first was still on its way erased the first. Text typed during a running save was never sent although the field said "Saved", and a field never followed a newer note that a refetch brought.

## Changes

- `frontend/src/mock-journal.tsx`: the PATCH body holds only the edited note. `InlineNote` keeps the text the server is known to have, saves again when the text changed during a save, shows "Saved" only when both match, and takes a newer note from the server while there is no unsaved edit.
- `frontend/src/mock-journal.test.tsx`: the pinned body has one field. New tests: a second note saved during the first save, typing during a save, and a refetch with different notes.

## Decision

When a refetch brings a different note while the field has an unsaved edit, the edit stays and wins on the next blur. Undoing the edit shows the newer note.

## Check

The journal test file, ESLint and typecheck ran locally; CI runs the full check. The layout did not change, so there was no separate look in a browser.
