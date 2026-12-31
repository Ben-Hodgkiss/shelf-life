import { expect, test } from './open.js';
import { library } from './recipes.js';

const current = (app) => app.page.locator('#menu [aria-current]');

// Enough recipes that the results have to be scrolled
const longLibrary = () => {
  const seed = library();
  for (let n = 0; n < 30; n++)
    seed.batches.b1.recipes.push({
      ...{ id: 'rlong' + String(n).padStart(3, '0'), t: `Turnip pot ${n}`, p: String(100 + n) },
      ...{ i: ['turnip'], look: [], tags: [] },
    });
  return seed;
};

test('the menu says where you are, on every page', async ({ app }) => {
  await app.open();
  await expect(current(app)).toContainText('Find');
  for (const [view, name] of [
    ['shortlist', 'Shortlist'],
    ['favourites', 'Favourites'],
    ['manage', 'Books'],
  ]) {
    await app.go(view);
    await expect(current(app)).toHaveCount(1);
    await expect(current(app)).toContainText(name);
  }
  await app.search('feta');
  await expect(current(app)).toContainText('Find');
});

test('a search is kept while looking at another page, and so is the place in it', async ({
  app,
}) => {
  await app.open(longLibrary());
  await app.search('turnip');
  const before = await app.titles();
  await app.page.evaluate(() => window.scrollTo(0, 900));
  await app.go('shortlist');
  expect(await app.page.evaluate(() => window.scrollY)).toBe(0);
  await app.page.click('#menu [data-find]');
  await expect(app.page.locator('#results')).toBeVisible();
  expect(await app.titles()).toEqual(before);
  await app.page.waitForTimeout(300);
  expect(await app.page.evaluate(() => window.scrollY)).toBe(900);
  // Tapped again, it starts a new search
  await app.page.click('#menu [data-find]');
  await expect(app.page.locator('#home')).toBeVisible();
});

test('Clear starts a new search', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await app.page.click('#chips >> text=Clear');
  await expect(app.page.locator('#home')).toBeVisible();
  await app.search('leek');
  await expect(app.page.locator('#chips')).not.toContainText('feta');
});

test('the menu is along the bottom on a phone, and covers nothing at the end of a page', async ({
  app,
}) => {
  await app.open();
  const menu = await app.page.locator('#menu').boundingBox();
  expect(menu.y + menu.height).toBe(app.page.viewportSize().height);
  await app.page.evaluate(() => window.scrollTo(0, 99999));
  const last = await app.page.locator('#to-ideas').boundingBox();
  expect(last.y + last.height).toBeLessThanOrEqual(menu.y);
  await app.page.click('#home >> text=See everything');
  const bar = await app.page.locator('#show-bar').boundingBox();
  expect(Math.round(bar.y + bar.height)).toBeLessThanOrEqual(Math.round(menu.y));
});

test('on a laptop the menu is along the top, and the two ways in fill the width', async ({
  app,
}) => {
  await app.page.setViewportSize({ width: 1366, height: 768 });
  await app.open();
  expect((await app.page.locator('#menu').boundingBox()).y).toBe(0);
  const [yellow, pink] = [
    await app.page.locator('#use-up').boundingBox(),
    await app.page.locator('#fancy').boundingBox(),
  ];
  expect(Math.round(yellow.width)).toBe(Math.round(pink.width));
  expect(yellow.y).toBe(pink.y);
  expect(yellow.width + pink.width).toBeGreaterThan(1000);
});

test('on a laptop nothing is hidden behind the menu when a page opens', async ({ app }) => {
  await app.page.setViewportSize({ width: 1366, height: 768 });
  await app.open(longLibrary());
  await app.search('turnip');
  // Long enough for the browser to have scrolled by itself, if it was going to
  await app.page.waitForTimeout(300);
  const under = async (part) =>
    (await app.page.locator(part).boundingBox()).y -
    (await app.page.locator('#menu').boundingBox()).height;
  expect(await under('#search-more-form')).toBeGreaterThan(0);
  await app.go('shortlist');
  await app.manage();
  await app.page.waitForTimeout(300);
  expect(await under('#manage h1')).toBeGreaterThan(0);
});
