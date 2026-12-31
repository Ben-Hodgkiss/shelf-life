import { expect, test as base } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { checkData } from '../../specification/check.js';
import { library } from './recipes.js';

export { expect };
export const fixture = (name) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));

// Opens the app with made-up books, and fails the test if the page throws an error or saves something odd
export const test = base.extend({
  app: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.route('**/*googleapis*/**', (r) => r.fulfill({ contentType: 'text/css', body: '' }));
    const app = {
      page,
      errors,
      // for a test that stores something wrong on purpose
      oddData: false,
      opened: false,
      async open(seed = library(), hot = null) {
        await page.addInitScript(
          ([s, h]) => Object.assign(window, { SEED: s, HOT: h }),
          [seed, hot],
        );
        await page.addInitScript({
          path: fileURLToPath(new URL('fake-claude.js', import.meta.url)),
        });
        await page.goto('/');
        app.opened = true;
        await expect(page.locator('#notice')).toBeHidden();
      },
      // Look for ingredients from the home page, starting afresh
      async search(ingredients) {
        await app.home();
        await page.fill('#ingredient-search', ingredients);
        await page.press('#ingredient-search', 'Enter');
        await expect(page.locator('#results')).toBeVisible();
      },
      async home() {
        // The first tap goes back to a search in hand, and the next one starts afresh
        for (let taps = 0; taps < 2 && (await page.locator('#home').isHidden()); taps++)
          await page.click('#menu [data-find]');
        await expect(page.locator('#home')).toBeVisible();
      },
      // To the Shortlist or Favourites page
      async go(view) {
        await page.click(`#menu [data-view="${view}"]`);
        await expect(page.locator('#' + view)).toBeVisible();
      },
      async manage() {
        await page.click('[data-view="manage"]:visible');
        await expect(page.locator('#manage')).toBeVisible();
      },
      async scan(book) {
        await app.manage();
        await page.click('#scan');
        await page.selectOption('#scan-book', book);
      },
      async edit(title) {
        await page.click(`#result-list .recipe-row:has-text("${title}")`);
        await page.click('#card-edit');
      },
      titles: () => page.locator('#result-list .recipe-row strong').allTextContents(),
      // Claude's replies, one for each picture in turn
      replies: (list) =>
        page.evaluate((l) => {
          let n = 0;
          fake.answer = () => l[n++] || { recipes: [], pages: [''] };
        }, list),
      async read(files, replies) {
        await app.replies(replies);
        await page.setInputFiles('#picture-files', files.map(fixture));
        await page.click('#read-pictures');
        await expect(page.locator('#scan-status')).toContainText(/^Found|could not/, {
          timeout: 60000,
        });
      },
      stored: () =>
        page.evaluate(() =>
          Object.values(fake.db.batches).flatMap((b) =>
            b.recipes.map((r) => ({ ...r, book: b.book })),
          ),
        ),
    };
    await use(app);
    expect(errors).toEqual([]);
    // Whatever the test did, all that is stored must match the specification
    if (app.opened && !app.oddData)
      expect(checkData(await page.evaluate(() => fake.db))).toEqual([]);
  },
});
