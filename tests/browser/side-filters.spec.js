import { expect, test } from './open.js';
import { library } from './recipes.js';

const side = (app, name) => app.page.locator('#side-filters button', { hasText: name });
const laptop = async (app, seed) => {
  await app.page.setViewportSize({ width: 1366, height: 768 });
  await app.open(seed);
};

// Two kinds of turnip dish, and enough of them that the list has to be scrolled
const turnips = () => {
  const seed = library();
  for (let n = 0; n < 60; n++)
    seed.batches.b1.recipes.push({
      ...{ id: 'rside' + String(n).padStart(3, '0'), t: `Turnip pot ${n}`, p: String(100 + n) },
      ...{ i: ['turnip'], look: [], tags: [n % 2 ? 'Stew' : 'Thai'] },
    });
  return seed;
};

test('on a laptop the filters sit beside the results and change them straight away', async ({
  app,
}) => {
  await laptop(app);
  await app.search('courgette, leek, noodles');
  await expect(app.page.locator('#chips .to-filters')).toBeHidden();
  const panel = await app.page.locator('#side-filters').boundingBox();
  const list = await app.page.locator('#matches').boundingBox();
  expect(panel.x + panel.width).toBeLessThanOrEqual(list.x);
  await side(app, 'Soup').click();
  await expect(side(app, 'Soup')).toHaveAttribute('aria-pressed', 'true');
  await expect(side(app, 'Soup')).toBeFocused();
  expect(await app.titles()).toEqual(['Button soup']);
  // Another of the same kind widens it
  await side(app, 'Pie or pastry').click();
  expect((await app.titles()).sort()).toEqual(['Button soup', 'Lighthouse feta pie']);
  // Only what the search has is offered, and what the other filters rule out is greyed out
  await expect(side(app, 'Pudding or cake')).toHaveCount(0);
  await expect(side(app, 'Thai')).toBeDisabled();
  // Taking one off along the top unticks it at the side
  await app.page.click('#chips button:has-text("Soup")');
  await expect(side(app, 'Soup')).toHaveAttribute('aria-pressed', 'false');
});

test('unticking the last filter shows everything and stays on the results', async ({ app }) => {
  await laptop(app);
  await app.page.click('#quick >> text=Soup');
  await side(app, 'Soup').click();
  await expect(app.page.locator('#results')).toBeVisible();
  await expect(app.page.locator('#results-heading')).toHaveText('7 recipes');
});

test('ticking a filter part way down goes to the top of the new list', async ({ app }) => {
  await laptop(app, turnips());
  await app.search('turnip');
  await app.page.evaluate(() => window.scrollTo(0, 1500));
  await expect(side(app, 'Stew')).toBeInViewport();
  await side(app, 'Stew').click();
  await expect(app.page.locator('#result-list h2').first()).toHaveText('30 use turnip');
  await expect(app.page.locator('#result-list h2').first()).toBeInViewport();
  const menu = await app.page.locator('#menu').boundingBox();
  const heading = await app.page.locator('#result-list h2').first().boundingBox();
  expect(heading.y).toBeGreaterThan(menu.height);
});

test('a phone keeps the Filters button, and turning a tablet round swaps them', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await expect(app.page.locator('#side-filters')).toBeHidden();
  await expect(app.page.locator('#chips .to-filters')).toBeVisible();
  await app.page.setViewportSize({ width: 1024, height: 768 });
  await expect(side(app, 'Pie or pastry')).toBeVisible();
  await expect(app.page.locator('#chips .to-filters')).toBeHidden();
});
