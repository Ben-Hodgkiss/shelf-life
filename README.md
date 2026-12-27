# Shelf Life

A household recipe finder for a shelf of cookbooks. Type in what needs using up and it shows which recipes use it, with the book and page number.

It runs as a Claude artifact: a single web page with a small database, both hosted on claude.ai.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page itself |
| `styles.css` | How it looks |
| `js/` | How it works, laid out below |
| `words.json` | Which foods count as which, so "cheese" also finds feta |
| `logo.svg` | The logo. It is also drawn inline in `index.html` |
| `thumb.png` | Preview picture for the artifact |
| `tests/` | Automated tests, using made-up books and recipes |

Everything else in the top folder is settings for the checks. None of it goes to the live app.

## How the code is laid out

| Folder | Job | May use |
| --- | --- | --- |
| `js/lib` | Rules with no screen: words, foods, search, recipe IDs | Only itself |
| `js/services` | Claude, the database and the scan log | `lib` |
| `js/scan` | Finding pages in pictures and film, and checking what was read | `lib`, `services`, and `ui` to show progress |
| `js/ui` | One file for each screen or part of one. `views.js` moves between them | Everything |

`js/main.js` starts the app. Values that several files share are in `js/lib/state.js`. The linter enforces the first two rows.

The browser loads these files directly, so there is still no build step.

## Checking changes

You need [Node.js](https://nodejs.org) 22 or later.

```
npm install
npx playwright install chromium webkit
npm test
```

That runs the linter, the formatter and all the tests. GitHub runs the same checks on every pull request. `npm run format` tidies the layout of the code, and `npm start` serves the page, but it cannot show recipes outside Claude.

## Where the recipes are

Not here. Recipes live in the artifact's database and must never be committed, because most come from published books and recipe cards. That includes backups, scans, videos and test data made from real recipes. `.gitignore` blocks the usual ones.

| Collection | Holds |
| --- | --- |
| `books` | One document per book: title, series, type, spine colour, a to-do note |
| `batches` | Recipes, one document per scan or edit. Each recipe has an ID that never changes, and tags |
| `marks` | What the household says about a recipe, by its ID: favourite, not for us, tags added or taken off. Saves who by as an ID, never a name |
| `originals` | Copies of scans from before they were corrected by hand |
| `scans` | A log of each scan: counts, page numbers and errors, never pictures |

## Use of Claude

Models are set in the `models` table in `js/services/claude.js`. Claude reads index pages, recipe cards and handwriting, chooses tags for new recipes from a fixed list, and suggests meals. Search and finding pages in a video use no AI.

## Planned

- "Use up the rest" and in season

## Licences

The code is under the MIT licence in `LICENSE`. The food data is not.

`words.json` is adapted from the [Open Food Facts](https://world.openfoodfacts.org) ingredients taxonomy, and is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
