---
collection: batches
name: Batches of recipes
key: random
backup: yes
---

Recipes, kept in the groups they were saved in: one document for each scan, and one for each edit. The app joins them into one list, in `js/lib/library.js`.

- An edit writes a new document, then takes the old copy out of its document. That can leave a document with no recipes in it, which does no harm.
- In one book, two recipes with the same title are treated as the same recipe.
- Favourites, "not for us" and the household's own tags are in [marks](marks.md), never here.

## Fields

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `book` | text | yes | ID of the [book](books.md) these are from |
| `recipes` | list of recipe | yes | The recipes |
| `added` | date | yes | When it was saved |
| `refs` | map of list of text | no | Ingredients whose index entry only gave page numbers, each with its pages. Every recipe on those pages gets the ingredient |
| `idx` | list of index page | no | The index pages this scan read, to spot missing ones and join lists that run over a page |
| `source` | text | no | Where it came from, if not a scan or typing. Only in old backups |

## recipe

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `id` | recipe ID | yes | Never changes, through edits, moves between books and scanning again. See `js/lib/identity.js` |
| `t` | text | yes | Title |
| `p` | text or blank | yes | Page. Blank for recipe cards and our own recipes |
| `q` | text or blank | no | The facing page, where the index gives both |
| `ps` | list of text | no | Pages, where someone has said a recipe really is on more than one |
| `i` | list of text | yes | Main ingredients, without amounts. This is what search uses |
| `tags` | list of text | no | Chosen by Claude from the fixed list in `js/lib/tags.js`. Left out until they have been chosen. Empty if none fit |
| `look` | list of text | no | Reasons it needs a look that only the scan could tell, such as a heading on a page not read yet. The app works out the rest for itself. On older copies it holds every reason |
| `accepted` | map of number | no | What someone has said is fine, as how many there were: `page`, `ingredients` and `method` for one that is missing, `unread` for words marked `[?]`. More than that and it needs a look again. Left out on older copies |
| `added` | history | no | Who first added it. Left out on copies from before this was kept |
| `completed` | history | no | Who added the full recipe, where at first there was only the index |
| `full` | full recipe | no | The whole recipe. Left out if we only have the index |

## full recipe

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `ing` | list of text | yes | Ingredients with amounts, one for each line. A line ending in a colon is a sub-heading |
| `steps` | list of text | yes | The method, one for each step |
| `serves` | text or blank | no | As written, such as `4` or `4-6` |
| `time` | text or blank | no | As written, such as `35 minutes` |
| `by` | text or blank | no | Who created it, for our own recipes |
| `tip` | text or blank | no | Tips and notes |

`[?]` in any of these is a word Claude could not read.

## history

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `how` | one of: index, card, photo, typed | yes | Scanned from an index, scanned as a whole recipe, photographed from its recipe card in the app, or typed in |
| `by` | person or blank | yes | Who |
| `at` | date | yes | When |

## How much we have

This is worked out by `js/lib/quality.js` and never stored.

| Level | Means |
| --- | --- |
| Full recipe | Ingredients with amounts, and a method |
| Main ingredients | At least two foods named in the title and `i` |
| Title only | One food or none |

## index page

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `n` | list of number | yes | Page numbers in the picture. Empty if none are printed |
| `first` | list of text | yes | Recipes at the top with no heading above them, as it is on the page before |
| `last` | text or blank | yes | The heading still open at the bottom |
| `from` | text or blank | yes | First heading, for putting pages in order |
| `to` | text or blank | yes | Last heading |
| `kind` | one of: index, contents | yes | What sort of page it is |
| `k` | text | yes | Which film or set of photos it came from |
