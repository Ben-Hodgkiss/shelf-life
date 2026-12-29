# Specification

What is stored in Shelf Life's database, one file for each collection. It is the short version of [digital-land/specification](https://github.com/digital-land/specification/tree/main/content), with fields described where they are used, as there are only a few.

| Collection | Holds | In a backup |
| --- | --- | --- |
| [books](books.md) | The books on the shelf | Yes |
| [batches](batches.md) | The recipes, one document for each scan or edit | Yes |
| [marks](marks.md) | What the household says about a recipe | Yes |
| [ideas](ideas.md) | What we would like the app to do | Yes |
| [settings](settings.md) | Odds and ends, such as birthdays | Yes |
| [originals](originals.md) | Copies from before recipes were corrected by hand | No |
| [scans](scans.md) | A log of each scan, never pictures or recipes | No |

No real recipes, names or birthdays belong here. Examples must be made up.

## Keeping it right

Change the specification in the same pull request as the code. Three things check it:

- Every browser test checks all that the app saved against these files, and fails on a field that is missing, unknown or the wrong type.
- A unit test checks that each collection the code uses has a file, and that each file is in the table above.
- `npm run check-data -- backup.json` checks a real backup. It says where a problem is, never what the recipe says. Keep backups out of the repo.

## How the files are written

The part between the `---` lines describes the collection. `key` is what each document's ID is.

Tables under "Fields" are the document itself. Tables under any other heading are something inside it, used by putting the heading's name in the "Type" column.

| Type | Means |
| --- | --- |
| `text` | Words, never blank |
| `text or blank` | Words, or `""` |
| `number` | Any number |
| `yes or no` | `true` or `false` |
| `date` | Milliseconds since 1970, as `Date.now()` gives |
| `person` | The ID claude.ai gives someone, never their name |
| `person or blank` | The same, or `""` if nobody in particular |
| `recipe ID` | `r` and seven letters or numbers |
| `one of: a, b` | One of these words |
| `list of x` | Any number of `x`, in order |
| `map of x` | `x` under names that can be anything |
| `x or nothing` | `x`, or `null` |
| `anything` | Not checked |

"Needed" is `yes` if every document must have the field. Where it is `no`, the description says what it means to leave it out.
