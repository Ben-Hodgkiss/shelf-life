# Shelf Life

A household recipe finder for a shelf of cookbooks. Type in what needs using up and it shows which recipes use it, with the book and page number.

It runs as a Claude artifact: a single web page with a small database, both hosted on claude.ai.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole app: styles, markup and script |
| `words.json` | Which foods count as which, so "cheese" also finds feta |
| `logo.svg` | The logo. It is also drawn inline in `index.html` |
| `thumb.png` | Preview picture for the artifact |

## Where the recipes are

Not here. Recipes live in the artifact's database and must never be committed, because most come from published books and recipe cards. That includes backups, scans, videos and test data made from real recipes. `.gitignore` blocks the usual ones.

| Collection | Holds |
| --- | --- |
| `books` | One document per book: title, series, type, spine colour, a to-do note |
| `batches` | Recipes, one document per scan or edit |
| `originals` | Copies of scans from before they were corrected by hand |
| `scans` | A log of each scan: counts, page numbers and errors, never pictures |

## Use of Claude

Models are set in the `AI` table in `index.html`. Claude reads index pages, recipe cards and handwriting, and suggests meals. Search and finding pages in a video use no AI.

## Planned

- Give each recipe a fixed ID and convert existing data
- Make finding recipes the main page, and move adding books to its own page
- Favourites, categories and tags, "use up the rest", in season
- Split `index.html` into readable files
- Add automated tests that use made-up recipes

## Licences

The code is under the MIT licence in `LICENSE`. The food data is not.

`words.json` is adapted from the [Open Food Facts](https://world.openfoodfacts.org) ingredients taxonomy, and is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
