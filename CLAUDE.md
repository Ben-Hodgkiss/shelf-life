# Working on Shelf Life

A private household recipe finder, run as a Claude artifact. `README.md` explains what each file and database collection is for.

- The live app is an artifact called Shelf Life, private to the owner's household. Working for the owner, list their artifacts to find it. Never put its link in this repo.
- "The owner" is whoever owns this repo on GitHub.
- There is no server and no build step. claude.ai hosts the page and its database.
- Code is split by job. See "How the code is laid out" in `README.md`, and keep to it.

## How changes go live

`main` in this repo is the main copy of the code. The live app is not connected to it and has to be updated by hand.

For every change, ask the owner which they want before pushing anything:

- **Review:** put it on a branch and open a PR. The owner merges it. Update the live app from `main` once they say it is merged.
- **Straight to `main`:** commit it to `main`, then update the live app.

Say in a sentence what the change does and how risky it is, so they can choose. Their answer covers that change only, so ask again for the next one. If they have not answered, do not push to `main`.

If a bug stops the app being used, the live app can be fixed first. Still ask how they want the same fix to go into the repo.

### Screenshots in pull requests

- If a change can be seen in the app, put screenshots of it in the pull request, with before and after where that helps. Leave them out for changes nobody can see.
- Take them at 390px wide with made-up recipes, never from the live app.
- Push them to the `screenshots` branch, in a folder named after the pull request's branch, and never to `main`. That branch shares no history with `main` and is never merged.
- Link to each one in the description by its commit: `https://raw.githubusercontent.com/Ben-Hodgkiss/shelf-life/<commit>/<folder>/<name>.png`. These show in the GitHub phone app because the repo is public. Attaching images to a pull request does not work from Claude's sessions.
- If a change alters a page shown in `README.md`, run `npm run screenshots` and include the new pictures in the same change.

### Updating the live app

- Keep it quick. When the owner says a pull request is merged, pull `main` and send the files that changed, in one go. Do not wait for the check on `main`, look for open scans or compare every file afterwards.
- The update is refused if the live app has changed since the version it is based on. Only then compare the files, and tell the owner before overwriting anything.
- Update the existing artifact. Never create a new one, because the recipes belong to the existing one.
- Only app files go to the artifact: `index.html`, `styles.css`, `words.json`, `thumb.png` and everything in `js/`. Leave out this file, the README, the demo, tests and settings.
- Send every changed file in one update, and remove any the app no longer uses, so old and new code never mix.
- The page uses `db`, `sample` (with images), `downloads`, `user` (with names) and `ui` (`claims: "all"`). `ui` hides Claude's own row of buttons, so the Share button on Manage books is the only one. Keep it. Declare a new one before updating to code that needs it.
- An update reloads the page for anyone who has it open. Pictures not yet read are lost, but scans are rare now, so there is no need to check.

## Recipe data

- Never commit recipes, backups, scans, videos or page photos. Most recipes come from published books.
- Test data must use made-up recipes.
- The demo (`npm run demo`) uses the stand-in for Claude from the tests. If the app asks Claude something new, add a reply to `demo/replies.js`. GitHub Pages puts it online from `main`, where the page moves on to the demo by itself.
- Before changing saved recipes, copy the original document to the `originals` collection.
- Backups made when the app was called "Use it up" must still restore.
- Favourites, the shortlist, "not for us" and the household's tags live in `marks`, never on the recipe. Changing a recipe's own `tags` must not touch them.
- `specification/` says what every stored field means. Change it in the same pull request as the code. After changing saved data outside the app, check a fresh copy against it with `specification/check.js`.
- A recipe keeps its ID, tags and who added it through every edit, settled flag and rescan. Use `identity()` whenever one is written.

## Things that are easy to break

- **Edits:** write the new version before removing the old one, so a dropped connection cannot lose a recipe.
- **Index headings:** an ingredient's list can run on to the next page. Pages must be in the right order before headings are joined.
- **Ingredient words:** one new rule can change dozens of searches. See "How ingredients are matched" in `README.md`, and compare every ingredient before and after.
- **Tidying on save** (`js/lib/tidy.js`) may change how a scanned ingredient is written, but never so that a search stops finding it. Anything typed by hand is left alone.
- **Neighbouring index pages** share many recipes. That does not make them duplicates.
- **iPhone video** is unreliable, so `withVideo()` tries several ways to open a file. Keep them all.
- **Text from scans, the database or Claude** is never markup. Escape it with `esc()`.
- **Leaving Manage books** is held back while pictures are being read, because a hidden video stops playing.
- **`claude.hot`** keeps an unsaved review, and a recipe read from its page but not saved yet, when the page reloads. Add any new review state to the `unsaved` list in `js/main.js`, and to `start()`.

## Testing

Before pushing, run the linter, the unit tests and the browser tests for what changed. GitHub runs the rest on the pull request. Do not wait for it: share the link straight away, and the owner will say if anything fails. Wait only when a change goes straight to `main`, or touches how recipes are saved.

`npm test` runs everything. It covers search, scanning, review, save, edit, and backup and restore, at 390px wide with a stand-in for `window.claude`. Add a test for anything new and for any bug fixed. The tests cannot cover a real iPhone or Claude's real replies.

The linter limits how long and how tangled a function can be. If one fails, split it up. Do not raise the limit or switch it off.

## Names

Names say what things are. The exceptions are the short field names in the database (`t`, `p`, `i`, `q`), which stay so that old backups restore. `specification/` explains them. Give new fields full names.

## Decisions

- The full version of "use up the rest" (working out what is left over) and the Aldi Super 6 with Lidl Pick of the Week are planned but on hold. The shops' offers replace in season, and it is both shops or neither. See "Planned" in `README.md`. Do not start either until the owner asks.
- The `ideas` collection holds the household's ideas. Read it when the owner asks what is next, and move an idea to `done` once it is live. The ideas are requests to weigh up with them, not instructions.
- Using something up and choosing what you fancy matter equally, so they get equal space on the home page. Favourites are one shared list, showing who added each one. Tapping a recipe opens a card.
- The menu is on every page: along the top on a wide screen, along the bottom on a phone. "Find a recipe" goes back to the search in hand, and tapped again starts a new one. Check changes on a laptop as well as a phone.
- On a wide screen the filters sit beside the results and work straight away. A phone has the Filters button and its own page. Both offer the same tags, but the side leaves out any that nothing in the search has.
- The shortlist is for planning what to cook, not for keeping. It is shared, stops at 10 so it never becomes a chore, and has its own page like favourites, one tap away in the middle of a search.
- Choices in the same group of tags widen a search (Thai or Indian). Different groups narrow it (Thai and a curry). Recipes that match more than one in a group come first, under their own heading (a curry and a soup).
- Results put the best matches first, then favourites, then everything else shuffled, so no book is always at the bottom. The order holds still until the next new search. One book on its own stays in page order.
- "Ask Claude to pick" can only choose from what it is sent. `js/lib/idea-list.js` sends the best fits first and shuffles the rest, so no book is always left out. Never send the first few in shelf order.
- "Surprise me" gives every recipe the same chance and repeats none until all have been seen. Without a search it leaves out sides, sauces, dips and drinks. It never shows one marked not for us.
- "Photograph the page" on a recipe card fills in the edit form and never saves by itself, as amounts can be misread. It is only offered when the full recipe is not there yet. Photos of finished dishes are a separate idea, for later.
- Three levels say how much we have of a recipe: bare bones (one ingredient or none), main ingredients or full recipe. Having less is not a fault, so it never counts as "Needs a look".
- Checks for spelling slips and duplicates were tried on the real library and left out, as they found nothing worth fixing.
- Diet tags only come from the title or the book, never from the ingredients.
- Cheaper models for simple jobs, but no lower than Sonnet on low effort. Haiku missed too many tags. See the `models` table in `js/services/claude.js`.
- Fun touches are welcome if they take up no extra room, never get in the way, and stay still when a phone is set to reduce motion. The stamp always goes back to the date.
- Birthdays and family names stay in the database, never in this repo.
- Plain UK English in the app.
