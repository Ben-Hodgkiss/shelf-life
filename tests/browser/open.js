import { expect, test as base } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { library } from './recipes.js';

export { expect };
export const fixture = (name) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));

// Opens the app with made-up books, and fails the test if the page throws an error
export const test = base.extend({
  app: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.route('**/*googleapis*/**', (r) => r.fulfill({ contentType: 'text/css', body: '' }));
    const app = {
      page,
      errors,
      async open(seed = library(), hot = null) {
        await page.addInitScript(
          ([s, h]) => Object.assign(window, { SEED: s, HOT: h }),
          [seed, hot],
        );
        await page.addInitScript({
          path: fileURLToPath(new URL('fake-claude.js', import.meta.url)),
        });
        await page.goto('/');
        await expect(page.locator('#head')).not.toHaveText(/Opening|^$/);
        await expect(page.locator('#shelf button').first()).toBeVisible();
      },
      async search(...ingredients) {
        for (const i of ingredients) {
          await page.fill('#q', i);
          await page.press('#q', 'Enter');
        }
      },
      titles: () => page.locator('#res .r strong').allTextContents(),
      // Claude's replies, one for each picture in turn
      replies: (list) =>
        page.evaluate((l) => {
          let n = 0;
          fake.answer = () => l[n++] || { recipes: [], pages: [''] };
        }, list),
      async read(files, replies) {
        await app.replies(replies);
        await page.setInputFiles('#files', files.map(fixture));
        await page.click('#read');
        await expect(page.locator('#st')).toContainText(/^Found|could not/, { timeout: 60000 });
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
  },
});
