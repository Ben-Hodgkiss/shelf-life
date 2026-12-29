# Shelf Life

A household recipe finder for a shelf of cookbooks. Type in what needs using up and it shows which recipes use it, with the book and page number.

It runs as a Claude artifact: a single web page with a small database, both hosted on claude.ai.

**[Try the demo](https://ben-hodgkiss.github.io/shelf-life/)**, with made-up books and recipes. There is nothing to install and no account needed.

| Find something to cook | See what uses it | Open a recipe | Look after the books |
| --- | --- | --- | --- |
| ![Home page, with a shelf of books, a box for what needs using up, and kinds of food to pick from](docs/home.png) | ![Five recipes that use feta, each with its book and page number](docs/results.png) | ![A recipe card, showing its page, main ingredients and tags](docs/recipe.png) | ![Manage books, with buttons to scan or type in recipes and a list of books](docs/manage.png) |

The books and recipes in these pictures are made up.

## Run the demo on your own computer

You need [Node.js](https://nodejs.org) 22 or later. There is nothing else to install.

```
npm run demo
```

Then open <http://localhost:8765/demo.html>. It is the real app with a shelf of made-up books. It needs no Claude account, and nothing leaves your computer except a request to Google for the fonts.

- Searching, tags, favourites, the shortlist, recipe cards and editing all work. Changes are lost when you reload the page.
- Claude is not used. Scanning, tags for new recipes and meal ideas give ready-made replies, whatever picture you choose.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page itself |
| `styles.css` | How it looks |
| `js/` | How it works, laid out below |
| `words.json` | Which foods count as which, so "cheese" also finds feta |
| `logo.svg` | The logo. It is also drawn inline in `index.html` |
| `thumb.png` | Preview picture for the artifact |
| `icon.png` | The logo as a phone icon. The app does not use it |
| `tests/` | Automated tests, using made-up books and recipes |
| `demo.html`, `demo/` | The demo: made-up books and recipes, and replies in place of Claude's |
| `docs/` | The pictures in this file. `npm run screenshots` takes them again |

Everything else in the top folder is settings for the checks. None of it goes to the live app, and nor do the demo, tests or pictures.

## How the code is laid out

| Folder | Job | May use |
| --- | --- | --- |
| `js/lib` | Rules with no screen: words, foods, search, recipe IDs | Only itself |
| `js/services` | Claude, the database and the scan log | `lib` |
| `js/scan` | Finding pages in pictures and film, and checking what was read | `lib`, `services`, and `ui` to show progress |
| `js/ui` | One file for each screen or part of one. `views.js` moves between them | Everything |

`js/main.js` starts the app. Values that several files share are in `js/lib/state.js`. The linter enforces the first two rows, and stops any function getting too long or tangled.

The browser loads these files directly, so there is still no build step.

## Checking changes

You need [Node.js](https://nodejs.org) 22 or later.

```
npm install
npx playwright install chromium webkit
npm test
```

That runs the linter, the formatter and all the tests. GitHub runs the same checks on every pull request. `npm run format` tidies the layout of the code, and `npm run demo` opens the app with made-up recipes. The real ones only show inside Claude.

## How ingredients are matched

`words.json` is a borrowed list of foods and which are kinds of others, so leave it as it is. Our own changes sit on top:

| To | Change |
| --- | --- |
| Treat one word, two words and a hyphen as the same ("sundried", "sun-dried") | `oneOrTwo` in `js/lib/text.js` |
| Accept another spelling, or a slip in what is typed ("chili", "brocolli") | `spellings` in `js/lib/text.js` |
| Give one food several names ("cream cheese", "soft cheese") | `sameFood` in `js/lib/foods.js` |
| Add a kind of food (tacos count as wraps) | `homeCooking` in `js/lib/foods.js` |
| Break a link in `words.json` that does not help (peppercorns are not peppers) | `unlinked` in `js/lib/foods.js` |
| Show one food below another as a close match (passata for tinned tomatoes) | `closeTo` in `js/lib/foods.js` |
| Keep apart foods that share a word (cherry tomatoes are not cherries) | `notThese` in `js/lib/foods.js` |
| Leave out a dish or a heading that is not an ingredient when a scan is saved | `dishes` and `notFood` in `js/lib/tidy.js` |

Add each new one to `tests/unit/foods.test.js`. One change can affect many searches, so compare results before and after.

## Where the recipes are

Not here. Recipes live in the artifact's database and must never be committed, because most come from published books and recipe cards. That includes backups, scans, videos and test data made from real recipes. `.gitignore` blocks the usual ones.

The [specification](specification/README.md) says what each collection holds and what every field means. `npm run check-data -- backup.json` checks a backup against it.

## How much we have, and what needs a look

These are different things, and kept apart:

- **How much we have** is one of three levels: bare bones, main ingredients or full recipe. Most books only give us an index, so having less is not a fault. See `js/lib/quality.js`.
- **Needs a look** is for something that is probably wrong, such as a missing page number or a word that could not be read. See `js/lib/flags.js`. Saying one is fine settles it until there is more wrong than there was.

Neither level nor most reasons are stored. They are worked out each time, so they are always up to date.

Claude chooses tags, then `js/lib/sure-tags.js` checks them. It adds a main ingredient that was missed, and takes off a diet that the title or the book does not back up.

## Use of Claude

Models are set in the `models` table in `js/services/claude.js`. Claude reads index pages, recipe cards, handwriting and single recipe pages photographed from a recipe's card, chooses tags for new recipes from a fixed list, and suggests meals. Search and finding pages in a video use no AI.

Photos are only ever held in memory while they are read. They go to Claude and are then dropped. Only the text is saved, once someone has checked it.

## Planned

The list of ideas is on the Ideas page in the app, where either of us can add to it. This holds the detail for the ones we have looked into. Nothing here is being built yet.

- **Use up the rest, the full version:** work out what a recipe will leave over, and suggest what to cook next. The simple version is built: tap an ingredient on a recipe card to see what else uses it.
- **Aldi Super 6 and Lidl Pick of the Week:** show the fruit and veg on offer at each, with the dates, and the recipes that use them. Build both or neither. This replaces the earlier idea of showing what is in season.

### Aldi Super 6: what we know so far

Needed a few days ahead, to plan the week's meals. The dates must always be shown, taken from Aldi and never guessed.

- **Where it is:** Aldi's "next week" leaflet, linked from <https://www.aldi.co.uk/specialbuys/leaflet>. In the week 53 leaflet, page 2 had all six items, their prices, the dates (27 December to 13 January) and when the next offers start (Thursday 14 January).
- **Not enough on its own:** <https://www.aldi.co.uk/super-6> shows only the current list, with no dates.
- **How often:** Aldi says every two weeks, but the length and start day vary around Christmas. Go by the printed dates, not a pattern.
- **Reading it:** the leaflet is pictures and needs a real browser. The app cannot read other websites, so a scheduled task would have to save the list to the database.
- **Prices** can vary by store, and Scotland has its own leaflet.

### Lidl Pick of the Week: what we know so far

Checked on 28 December 2026.

- **How often:** weekly, usually Thursday to Wednesday.
- **When it appears:** the list for Thursday 31 December was already up on Monday 28 December.
- **Where it is:** on Lidl's website, such as <https://www.lidl.co.uk/c/store/pick-of-the-week/a10089584>. Lidl uses the same addresses again for later weeks, so always check the dates on the page.
- **Reading it:** the items, prices and dates are text, not pictures, but they only load in a real browser and as the page is scrolled.
- **What to leave out:** it can include meat and poultry, and some items are listed twice, once for Scotland with different dates. Use the England and Wales ones.
- **Prices:** the ones seen all needed Lidl Plus.

### Before building either

Still to find out:

- which day Aldi's next leaflet appears, and whether it always has the Super 6 when a new one starts that week
- whether a scheduled task can open both shops' pages and save to the database without being approved each time
- how to find the address of Lidl's next list each week
- whether adding a screenshot by hand is needed as a backup

## Licences

The code is under the MIT licence in `LICENSE`. The food data is not.

`words.json` is adapted from the [Open Food Facts](https://world.openfoodfacts.org) ingredients taxonomy, and is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
