---
collection: originals
name: Originals
key: book ID and date
backup: no
---

Copies of [batches](batches.md) from before recipes were corrected by hand. They are only for putting something back, and the app never reads them. Add one before changing saved recipes outside the app, with an ID such as `gousto-2026-12-28`.

What is inside is however a batch looked on the day, so it is not checked.

## Fields

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `original_id` | text | no | ID of the batch this is a copy of. Left out on the first few |
| `book` | text | no | As in batches |
| `recipes` | list of anything | no | As in batches |
| `added` | date | no | As in batches |
| `refs` | map of anything | no | As in batches |
| `idx` | list of anything | no | As in batches |
| `batches` | map of anything | no | For a copy of the whole collection: every batch, by its ID. The fields above are then left out |
| `note` | text | no | Why the whole collection was copied |
| `part` | number | no | Which part this is, as the whole collection is too big for one document |
| `of` | number | no | How many parts there are |
