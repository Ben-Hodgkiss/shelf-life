import { expect, test } from './open.js';
import { library } from './recipes.js';

const open = async (app, search, title) => {
  await app.search(search);
  await app.page.click(`#result-list .recipe-row:has-text("${title}")`);
};
const marks = (app) => app.page.evaluate(() => fake.db.marks);

test('a favourite shows on the home page, the card and in results', async ({ app }) => {
  await app.open();
  await expect(app.page.locator('#fav-list')).toContainText('tap Favourite');
  await open(app, 'courgette', 'Rocket-shaped');
  await app.page.click('#card-fav');
  await expect(app.page.locator('#card-who')).toHaveText('You added this to your favourites.');
  await app.page.click('#card-back');
  await expect(app.page.locator('#result-list .recipe-row').first()).toContainText('Rocket-shaped');
  await expect(app.page.locator('#result-list .heart')).toHaveCount(1);
  await app.home();
  await expect(app.page.locator('#fav-list .recipe-row')).toHaveCount(1);
  expect((await marks(app)).r3wobbly.fav.by).toBe('me');
  await app.page.click('#fav-list .recipe-row');
  await app.page.click('#card-fav');
  await app.page.click('#card-back');
  await expect(app.page.locator('#fav-list .recipe-row')).toHaveCount(0);
});

test('the card says who else added a favourite', async ({ app }) => {
  await app.open({ ...library(), marks: { r3wobbly: { fav: { by: 'her', at: 1 } } } });
  await app.page.click('#fav-list .recipe-row');
  await expect(app.page.locator('#card-who')).toHaveText('Robin added this to your favourites.');
});

test('many favourites are cut short, with a way to see them all', async ({ app }) => {
  const seed = library();
  const all = Object.values(seed.batches).flatMap((b) => b.recipes);
  seed.marks = Object.fromEntries(all.map((r, i) => [r.id, { fav: { by: 'me', at: i } }]));
  await app.open(seed);
  await expect(app.page.locator('#fav-list .recipe-row')).toHaveCount(5);
  await app.page.click('text=See all 7 favourites');
  expect(await app.titles()).toHaveLength(7);
  await expect(app.page.locator('#chips button').first()).toHaveText('Favourites ×');
});

test('not for us hides a recipe until it is brought back', async ({ app }) => {
  await app.open();
  await open(app, 'courgette', 'Rocket-shaped');
  await app.page.click('#card-fav');
  await app.page.click('#card-hide');
  await expect(app.page.locator('#card-who')).toHaveText('Left out of every search.');
  await expect(app.page.locator('#card-stamp')).toBeVisible();
  await app.page.click('#card-back');
  expect(await app.titles()).toEqual(['Lighthouse feta pie']);
  expect((await marks(app)).r3wobbly.fav).toBe(null);
  await app.manage();
  await app.page.click('#hidden summary');
  await app.page.click('#hidden-list >> text=Bring back');
  await expect(app.page.locator('#hidden')).toBeHidden();
  await app.search('courgette');
  expect(await app.titles()).toHaveLength(2);
});

test('own tags can be added, chosen and taken off, and wrong ones removed', async ({ app }) => {
  await app.open();
  await open(app, 'feta', 'Lighthouse');
  await app.page.fill('#tag-new', 'sunday tea');
  await app.page.press('#tag-new', 'Enter');
  await expect(app.page.locator('#tag-list .own')).toHaveText('Sunday tea ×');
  await app.page.click('#tag-list >> text=Pie or pastry');
  await expect(app.page.locator('#tag-list button')).toHaveCount(1);
  await app.page.click('#card-back');
  await app.home();
  await app.page.click('text=See everything');
  await expect(app.page.locator('#groups h2').first()).toHaveText('Yours');
  await expect(app.page.locator('#groups [data-pick="Dish:Pie or pastry"]')).toHaveCount(0);
  await app.page.click('#groups [data-pick="Yours:Sunday tea"]');
  await app.page.click('#show-recipes');
  expect(await app.titles()).toEqual(['Lighthouse feta pie']);
  const [recipe] = (await app.stored()).filter((r) => r.id === 'r1pond01');
  expect(recipe.tags).toEqual(['Pie or pastry']);
});

test('favourites and own tags survive an edit', async ({ app }) => {
  const mark = { fav: { by: 'me', at: 1 }, add: ['Sunday tea'] };
  await app.open({ ...library(), marks: { r1pond01: mark } });
  await app.page.click('#fav-list .recipe-row');
  await app.page.click('#card-edit');
  await app.page.fill('#recipe-title', 'Harbour feta pie');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#fav-list')).toContainText('Harbour feta pie');
  await app.page.click('#fav-list .recipe-row');
  await expect(app.page.locator('#tag-list')).toContainText('Sunday tea');
});

test('a favourite that will not save is put back, and says so', async ({ app }) => {
  await app.open();
  await open(app, 'feta', 'Lighthouse');
  await app.page.evaluate(() => (fake.failNext = 'set'));
  await app.page.click('#card-fav');
  await expect(app.page.locator('#card-note')).toContainText('did not save');
  await expect(app.page.locator('#card-fav')).toHaveText('Add to favourites');
});

test('a tag is never treated as markup', async ({ app }) => {
  await app.open();
  await open(app, 'feta', 'Lighthouse');
  await app.page.fill('#tag-new', '<img src=x onerror=boom()>');
  await app.page.press('#tag-new', 'Enter');
  await expect(app.page.locator('#tag-list')).toContainText('<img');
  await app.page.click('#card-back');
  await app.page.click('text=Filters');
  await expect(app.page.locator('#groups')).toContainText('<img');
  expect(await app.page.locator('img:not(#picture-enlarged)').count()).toBe(0);
});
