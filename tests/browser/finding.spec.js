import { expect, test } from './open.js';
import { library } from './recipes.js';

test('searching shows recipes with the book and page', async ({ app }) => {
  await app.open();
  await expect(app.page.locator('#head')).toHaveText('7 recipes ready to search');
  await app.search('cheese');
  expect(await app.titles()).toEqual(['Lighthouse feta pie', 'Postman’s cheddar toast']);
  await expect(app.page.locator('#res .r').first()).toContainText('The Pond Street Cookbook');
  await expect(app.page.locator('#res .pg').first()).toContainText('12');
});

test('several ingredients put the best match first, and can be removed', async ({ app }) => {
  await app.open();
  await app.search('feta, courgette');
  await expect(app.page.locator('#head')).toHaveText('1 recipe uses everything');
  expect((await app.titles())[0]).toBe('Lighthouse feta pie');
  await app.page.click('#chips button:has-text("feta")');
  await expect(app.page.locator('#head')).toHaveText('2 recipes');
});

test('plurals find the same recipes', async ({ app }) => {
  await app.open();
  await app.search('pies');
  expect(await app.titles()).toEqual(['Lighthouse feta pie']);
});

test('tapping a book shows what is in it', async ({ app }) => {
  await app.open();
  await app.page.click('[data-b="attic"]');
  expect((await app.titles()).sort()).toEqual(['Button soup', 'Umbrella noodles']);
});

test('a whole recipe opens in full', async ({ app }) => {
  await app.open();
  await app.search('egg');
  await app.page.click('text=Open recipe');
  await expect(app.page.locator('#vd')).toContainText('By Grandad');
  await expect(app.page.locator('#vs li')).toHaveText(['Stir', 'Bake']);
});

test('meal ideas only name recipes from the list', async ({ app }) => {
  await app.open();
  await app.search('courgette');
  await app.replies([
    {
      picks: [
        { n: 1, why: 'Uses the lot.' },
        { n: 99, why: 'Not real.' },
      ],
      own: [{ title: 'Fritters', how: 'Fry.' }],
    },
  ]);
  await app.page.click('#askb');
  await expect(app.page.locator('#out')).toContainText('Uses the lot.');
  await expect(app.page.locator('#out')).not.toContainText('Not real.');
});

test('text in the database is never treated as markup', async ({ app }) => {
  const seed = library();
  const bad = '<img src=x onerror="window.hacked=1">';
  seed.books.attic.full = seed.books.attic.short = seed.books.attic.todo = bad;
  seed.batches.b2.recipes[0] = {
    id: 'r1',
    t: 'Noodles ' + bad,
    p: bad,
    i: ['noodles', bad],
    look: [bad],
  };
  await app.open(seed);
  await app.search('noodles');
  await app.page.click('[data-b="attic"]');
  await app.page.click('#meth button:has-text("Needs a look")');
  await expect(app.page.locator('#res')).toContainText('<img');
  expect(await app.page.locator('main img, #shelf img').count()).toBe(0);
  expect(await app.page.evaluate(() => window.hacked)).toBeUndefined();
});

test('nothing is wider than a phone screen', async ({ app }) => {
  await app.open();
  await app.search('cheese');
  expect(await app.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );
});

test('no button is squeezed narrower than its words', async ({ app }) => {
  await app.open();
  await app.search('cheese');
  await app.page.click('#wl summary');
  const squeezed = await app.page.evaluate(() =>
    [...document.querySelectorAll('button:not(#shelf button)')]
      .filter((b) => {
        const words = document.createRange();
        words.selectNodeContents(b);
        const style = getComputedStyle(b),
          room = b.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return b.offsetWidth && words.getBoundingClientRect().width > room + 1;
      })
      .map((b) => b.textContent),
  );
  expect(squeezed).toEqual([]);
});
