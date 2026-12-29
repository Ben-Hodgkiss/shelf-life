import { expect, test } from './open.js';
import { library } from './recipes.js';

const edit = (app, title) => app.edit(title);
const find = async (app, id) => (await app.stored()).filter((r) => r.id === id);

test('an edited recipe keeps its ID and tags, even with a new title and book', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#recipe-title', 'Harbour feta pie');
  await app.page.fill('#recipe-page', '13');
  await app.page.selectOption('#recipe-book', 'attic');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  expect(await find(app, 'r1pond01')).toMatchObject([
    { t: 'Harbour feta pie', p: '13', book: 'attic', tags: ['Pie or pastry'] },
  ]);
  expect((await app.stored()).some((r) => r.t === 'Lighthouse feta pie')).toBe(false);
});

test('a recipe cannot take the title of another one in the book', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#recipe-title', 'Tuesday lentil pots');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-error')).toContainText(
    'already has "Tuesday lentil pot" on page 20',
  );
  expect(await find(app, 'r1pond01')).toMatchObject([{ t: 'Lighthouse feta pie' }]);
  expect(await find(app, 'r1pond02')).toMatchObject([{ t: 'Tuesday lentil pot', tags: ['Stew'] }]);
  await app.page.selectOption('#recipe-book', 'attic');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  expect(await find(app, 'r1pond01')).toMatchObject([{ book: 'attic', tags: ['Pie or pastry'] }]);
  expect(await find(app, 'r1pond02')).toHaveLength(1);
});

test('a title can still be changed between singular and plural', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#recipe-title', 'Lighthouse feta pies');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  expect(await find(app, 'r1pond01')).toMatchObject([{ t: 'Lighthouse feta pies' }]);
});

test('if the save fails, nothing is lost', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#recipe-page', '13');
  await app.page.evaluate(() => (fake.failNext = 'add'));
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-error')).toContainText('did not save');
  expect(await find(app, 'r1pond01')).toMatchObject([{ p: '12' }]);
});

test('if the old copy cannot be removed, trying again tidies up', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#recipe-page', '13');
  await app.page.evaluate(() => (fake.failNext = 'update'));
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-error')).toContainText('Tap Save again');
  expect(await find(app, 'r1pond01')).toHaveLength(2);
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  expect(await find(app, 'r1pond01')).toMatchObject([{ p: '13', tags: ['Pie or pastry'] }]);
});

test('clearing a flag keeps the ID and tags', async ({ app }) => {
  await app.open();
  await app.manage();
  await expect(app.page.locator('#look-count')).toHaveText('Needs a look (1)');
  await app.page.click('#look-open');
  await app.page.click('text=It is fine as it is');
  await expect(app.page.locator('#look')).toBeHidden();
  expect(await find(app, 'r2attic2')).toMatchObject([
    { t: 'Button soup', tags: ['Soup'], look: [] },
  ]);
});

test('a typed recipe gets an ID, and typing one already there keeps the old one', async ({
  app,
}) => {
  await app.open();
  await app.manage();
  const add = async (title, page) => {
    await app.page.click('#type-recipe');
    await app.page.selectOption('#recipe-book', 'attic');
    await app.page.fill('#recipe-title', title);
    await app.page.fill('#recipe-page', page);
    await app.page.click('#recipe-save');
    await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  };
  await add('Moonlit beans', '70');
  await add('Umbrella noodle', '8');
  const all = await app.stored();
  expect(all.find((r) => r.t === 'Moonlit beans').id).toMatch(/^r[0-9a-z]{7}$/);
  expect(all.find((r) => r.t === 'Umbrella noodle')).toMatchObject({
    id: 'r2attic1',
    tags: ['Thai'],
  });
});

test('deleting needs a second tap', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.click('#recipe-delete');
  expect(await find(app, 'r1pond01')).toHaveLength(1);
  await app.page.click('#recipe-delete');
  await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  expect(await find(app, 'r1pond01')).toHaveLength(0);
});

test('a new book can be added', async ({ app }) => {
  await app.open();
  await app.manage();
  await app.page.click('#new-book');
  await app.page.fill('#book-title', 'Dinners for Penguins');
  await app.page.click('#book-save');
  await expect(app.page.locator('#books')).toContainText('Dinners for Penguins');
  await expect(app.page.locator('#scan-status')).toContainText('Add its recipes here');
  await app.home();
  await expect(app.page.locator('#shelf')).toContainText('Dinners for Penguins');
  await expect(app.page.locator('#shelf button')).toHaveCount(5);
});

test('a flagged recipe can be fixed from the Needs a look list', async ({ app }) => {
  await app.open();
  await app.manage();
  await app.page.click('#look-open');
  await app.page.click('#fixes [data-edit]');
  await app.page.fill('#recipe-main-ingredients', 'leek, potato');
  await app.page.fill('#recipe-page', '10');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#look')).toBeHidden();
  expect(await find(app, 'r2attic2')).toMatchObject([{ i: ['leek', 'potato'], tags: ['Soup'] }]);
});

test('a book opens to its actions, and a note on it needs a look', async ({ app }) => {
  const seed = library();
  seed.books.pond.todo = 'Scan the last page';
  await app.open(seed);
  await app.manage();
  await expect(app.page.locator('#look-count')).toHaveText('Needs a look (2)');
  await app.page.click('[data-open="pond"]');
  await expect(app.page.locator('#books')).toContainText('To do: Scan the last page');
  await app.page.click('#books [data-scan-more="pond"]');
  await expect(app.page.locator('#scan-book')).toHaveValue('pond');
  await app.page.click('#books [data-see-book="pond"]');
  expect(await app.titles()).toHaveLength(3);
});

test('the right page can be picked for a recipe listed on two', async ({ app }) => {
  const seed = library();
  seed.batches.b2.recipes.push({
    ...seed.batches.b2.recipes[0],
    id: 'r2attic3',
    p: '88',
    i: ['peanuts'],
  });
  await app.open(seed);
  await app.manage();
  await app.page.click('#look-open');
  await app.page.click('#fixes [data-settle][data-page="88"]');
  await expect(app.page.locator('#look-count')).toHaveText('Needs a look (1)');
  await app.search('noodles');
  await expect(app.page.locator('#result-list .page-number')).toHaveText('p.88');
});

test('a note on a book can be marked done, and a recipe typed into it', async ({ app }) => {
  const seed = library();
  seed.books.wobbly.todo = 'Add page 9';
  await app.open(seed);
  await app.manage();
  await app.page.click('#look-open');
  await app.page.click('#fixes [data-todo-done="wobbly"]');
  await expect(app.page.locator('#look-count')).toHaveText('Needs a look (1)');
  await app.page.click('[data-open="wobbly"]');
  await app.page.click('[data-type-recipe="wobbly"]');
  await expect(app.page.locator('#recipe-book')).toHaveValue('wobbly');
});

test('a book can be edited, given another colour, and removed', async ({ app }) => {
  await app.open();
  await app.manage();
  const openForm = async () => {
    if (!(await app.page.locator('[data-edit-book="attic"]').count()))
      await app.page.click('[data-open="attic"]');
    await app.page.click('[data-edit-book="attic"]');
  };
  await openForm();
  await expect(app.page.locator('#book-title')).toHaveValue('Suppers from the Attic');
  await app.page.fill('#book-spine-name', 'Loft');
  await app.page.click('#book-colours [data-colour="#fbbd13"]');
  await app.page.click('#book-save');
  await expect(app.page.locator('#book-dialog')).toBeHidden();
  expect(await app.page.evaluate(() => fake.db.books.attic)).toMatchObject({
    short: 'Loft',
    color: '#fbbd13',
    light: true,
    order: 1,
  });
  await openForm();
  await app.page.click('#book-remove');
  await expect(app.page.locator('#book-remove')).toHaveText('Tap again to remove it and 2 recipes');
  await app.page.click('#book-remove');
  await expect(app.page.locator('#books')).not.toContainText('Suppers from the Attic');
  expect((await app.stored()).filter((r) => r.book === 'attic')).toEqual([]);
});

test('a common ingredient on the home page starts a search', async ({ app }) => {
  await app.open();
  const first = app.page.locator('#common-ingredients [data-ingredient]').first();
  const name = await first.textContent();
  await first.click();
  await expect(app.page.locator('#chips button').first()).toHaveText(`${name} ×`);
});

test('Manage books shows how much we have, and lists the recipes at each level', async ({
  app,
}) => {
  await app.open();
  await app.manage();
  await expect(app.page.locator('[data-level="Full recipe"]')).toContainText('1 recipe');
  await app.page.click('[data-level="Full recipe"]');
  await expect(app.page.locator('#chips')).toContainText('Full recipe');
  await expect(app.page.locator('#result-list .recipe-row')).toHaveCount(1);
  await expect(app.page.locator('#result-list')).toContainText('puddle cake');
  await app.page.locator('#result-list .recipe-row').click();
  await expect(app.page.locator('#card-body .level')).toHaveText('We have the full recipe');
});

test('a card says who added a recipe, and who completed it', async ({ app }) => {
  const seed = library();
  seed.batches.b1.recipes[0].added = { how: 'index', by: '', at: Date.UTC(2026, 11, 24, 12) };
  await app.open(seed);
  await app.search('feta');
  await app.page.locator('#result-list .recipe-row').first().click();
  const history = app.page.locator('#card-history');
  await expect(history).toHaveText('Scanned from the index on 24 December 2026.');
  await app.page.click('#card-edit');
  await app.page.fill('#recipe-ingredients', '1 lighthouse');
  await app.page.fill('#recipe-method', 'Bake');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  const [saved] = (await app.stored()).filter((r) => r.id === 'r1pond01');
  expect(saved.added.how).toBe('index');
  expect(saved.completed.how).toBe('typed');
  // It goes up a level by itself
  await app.search('feta');
  await app.page.locator('#result-list .recipe-row').first().click();
  await expect(app.page.locator('#card-body .level')).toHaveText('We have the full recipe');
});

test('taking the page off a recipe by mistake flags it', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await app.page.locator('#result-list .recipe-row').first().click();
  await app.page.click('#card-edit');
  await app.page.fill('#recipe-page', '');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  await app.manage();
  await expect(app.page.locator('#look-count')).toHaveText('Needs a look (2)');
});

test('long tips can be edited and saved', async ({ app }) => {
  const seed = library(),
    tip = 'Keep the leftover moonbeans for soup. '.repeat(25) + 'Use a baking [?].';
  seed.batches.b1.recipes[0].full = { ing: ['1 lighthouse'], steps: ['Bake'], tip };
  await app.open(seed);
  await app.search('feta');
  await app.page.locator('#result-list .recipe-row').first().click();
  await app.page.click('#card-edit');
  await app.page.fill('#recipe-tips', tip.replace('[?]', 'tray'));
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#recipe-dialog')).toBeHidden();
  const [saved] = await find(app, 'r1pond01');
  expect(saved.full.tip).toBe(tip.replace('[?]', 'tray'));
});
