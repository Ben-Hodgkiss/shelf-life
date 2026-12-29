import { expect, test } from './open.js';
import { library } from './recipes.js';

const title = (app) => app.page.locator('#card-title').textContent();

test('Surprise me shows each recipe once, leaving out sauces and ones not for us', async ({
  app,
}) => {
  const seed = library();
  seed.batches.b1.recipes[1].tags = ['Sauce or dip'];
  seed.marks = { r1pond03: { hide: { by: 'me', at: 1 } } };
  await app.open(seed);
  await app.page.click('#fancy >> text=Surprise me');
  const seen = [await title(app)];
  for (let i = 0; i < 4; i++) {
    await app.page.click('text=Another');
    seen.push(await title(app));
  }
  expect(seen.sort()).toEqual([
    'Button soup',
    'Grandad’s puddle cake',
    'Lighthouse feta pie',
    'Rocket-shaped courgettes',
    'Umbrella noodles',
  ]);
});

test('on the results, Surprise me only picks from what was found', async ({ app }) => {
  await app.open();
  await app.search('courgette');
  const found = (await app.titles()).sort();
  await app.page.click('#chips >> text=Surprise me');
  const seen = [await title(app)];
  await app.page.click('text=Another');
  seen.push(await title(app));
  expect(seen.sort()).toEqual(found);
  await app.page.click('#card-back');
  await expect(app.page.locator('#chips button').first()).toHaveText('courgette ×');
  await app.page.click('#result-list .recipe-row >> nth=0');
  await expect(app.page.locator('#card-another')).toBeHidden();
});

test('tapping an ingredient finds what else uses it, starting a new search', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await app.page.click('#result-list .recipe-row');
  await app.page.click('.use-up >> text=courgette');
  await expect(app.page.locator('#recipe-card')).toBeHidden();
  await expect(app.page.locator('#ingredient-search-more')).toBeVisible();
  await expect(app.page.locator('#chips button').first()).toHaveText('courgette ×');
  expect((await app.titles()).sort()).toEqual(['Lighthouse feta pie', 'Rocket-shaped courgettes']);
});

test('an ingredient named with "and" is searched for whole, and full recipes have them too', async ({
  app,
}) => {
  const seed = library();
  seed.batches.b4.recipes[0].i = ['egg', 'apple and sage jelly'];
  seed.batches.b1.recipes[0].i = ['apple and sage jelly'];
  await app.open(seed);
  await app.search('egg');
  await app.page.click('#result-list .recipe-row');
  const card = app.page.locator('#recipe-card');
  await expect(card).toContainText('Use up the rest');
  await expect(card.locator('.use-up span')).toHaveText('egg');
  await card.locator('text=apple and sage jelly').click();
  await expect(app.page.locator('#chips button').first()).toHaveText('apple and sage jelly ×');
  expect(await app.titles()).toHaveLength(2);
});
