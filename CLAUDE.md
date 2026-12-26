# Working on Shelf Life

A private household recipe finder, run as a Claude artifact. `README.md` explains what each file and database collection is for.

- Live app: https://claude.ai/artifact/N6hvD6J5r7cVQJM1YruPZ9
- There is no server and no build step. claude.ai hosts the page and its database.

## How changes go live

`main` in this repo is the main copy of the code. The live app is not connected to it and has to be updated by hand.

For every change, ask Ben which he wants before pushing anything:

- **Review:** put it on a branch and open a PR. Ben merges it. Update the live app from `main` once he says it is merged.
- **Straight to `main`:** commit it to `main`, then update the live app.

Say in a sentence what the change does and how risky it is, so he can choose. His answer covers that change only, so ask again for the next one. If he has not answered, do not push to `main`.

If a bug stops the app being used, the live app can be fixed first. Still ask how he wants the same fix to go into the repo.

### Updating the live app

- Before the first change in a session, compare the live `index.html` and `words.json` with `main`. If they differ, tell Ben before overwriting anything.
- Update the existing artifact. Never create a new one, because the recipes belong to the existing one.
- Only app files go to the artifact: `index.html`, `words.json`, `thumb.png` and any file the page loads. Leave out this file, the README and tests.
- An update reloads the page for anyone who has it open. Pictures not yet read are lost, so check nobody is part way through a scan.

## Recipe data

- Never commit recipes, backups, scans, videos or page photos. Most recipes come from published books.
- Test data must use made-up recipes.
- Before changing saved recipes, copy the original document to the `originals` collection.
- Backups made when the app was called "Use it up" must still restore.

## Things that are easy to break

- **Edits:** write the new version before removing the old one, so a dropped connection cannot lose a recipe.
- **Index headings:** an ingredient's list can run on to the next page. Pages must be in the right order before headings are joined.
- **Neighbouring index pages** share many recipes. That does not make them duplicates.
- **iPhone video** is unreliable, so `film()` tries several ways to open a file. Keep them all.
- **Text from scans, the database or Claude** is never markup. Escape it with `esc()`.
- **`claude.hot`** keeps an unsaved review when the page reloads. Add any new review state to it.

## Testing

There are no tests in the repo yet. Until there are, check changes in a real browser at 390px wide with a stand-in for `window.claude`. Cover search, scanning, review, save, edit, and backup and restore.

## Decisions

- No redesign features until all the books are scanned.
- First step of the redesign: split `index.html` into plain script files by job, with ESLint, Prettier and tests, and no change in behaviour.
- Next: give each recipe a fixed ID and convert existing data. Favourites and tags depend on it.
- Cheaper models for simple jobs. See the `AI` table in `index.html`.
- Plain UK English in the app.
