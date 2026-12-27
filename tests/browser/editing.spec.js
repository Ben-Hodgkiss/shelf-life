import { expect, test } from './open.js';
import { library } from './recipes.js';

const edit = (app, title) => app.edit(title);
const find = async (app, id) => (await app.stored()).filter((r) => r.id === id);

test('an edited recipe keeps its ID and tags, even with a new title and book', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#et', 'Harbour feta pie');
  await app.page.fill('#ep', '13');
  await app.page.selectOption('#eb', 'attic');
  await app.page.click('#es');
  await expect(app.page.locator('#dlg')).toBeHidden();
  expect(await find(app, 'r1pond01')).toMatchObject([
    { t: 'Harbour feta pie', p: '13', book: 'attic', tags: ['Pie or pastry'] },
  ]);
  expect((await app.stored()).some((r) => r.t === 'Lighthouse feta pie')).toBe(false);
});

test('a recipe cannot take the title of another one in the book', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#et', 'Tuesday lentil pots');
  await app.page.click('#es');
  await expect(app.page.locator('#em')).toContainText(
    'already has "Tuesday lentil pot" on page 20',
  );
  expect(await find(app, 'r1pond01')).toMatchObject([{ t: 'Lighthouse feta pie' }]);
  expect(await find(app, 'r1pond02')).toMatchObject([{ t: 'Tuesday lentil pot', tags: ['Stew'] }]);
  await app.page.selectOption('#eb', 'attic');
  await app.page.click('#es');
  await expect(app.page.locator('#dlg')).toBeHidden();
  expect(await find(app, 'r1pond01')).toMatchObject([{ book: 'attic', tags: ['Pie or pastry'] }]);
  expect(await find(app, 'r1pond02')).toHaveLength(1);
});

test('a title can still be changed between singular and plural', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#et', 'Lighthouse feta pies');
  await app.page.click('#es');
  await expect(app.page.locator('#dlg')).toBeHidden();
  expect(await find(app, 'r1pond01')).toMatchObject([{ t: 'Lighthouse feta pies' }]);
});

test('if the save fails, nothing is lost', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#ep', '13');
  await app.page.evaluate(() => (fake.failNext = 'add'));
  await app.page.click('#es');
  await expect(app.page.locator('#em')).toContainText('did not save');
  expect(await find(app, 'r1pond01')).toMatchObject([{ p: '12' }]);
});

test('if the old copy cannot be removed, trying again tidies up', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await edit(app, 'Lighthouse feta pie');
  await app.page.fill('#ep', '13');
  await app.page.evaluate(() => (fake.failNext = 'update'));
  await app.page.click('#es');
  await expect(app.page.locator('#em')).toContainText('Tap Save again');
  expect(await find(app, 'r1pond01')).toHaveLength(2);
  await app.page.click('#es');
  await expect(app.page.locator('#dlg')).toBeHidden();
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
    await app.page.click('#one');
    await app.page.selectOption('#eb', 'attic');
    await app.page.fill('#et', title);
    await app.page.fill('#ep', page);
    await app.page.click('#es');
    await expect(app.page.locator('#dlg')).toBeHidden();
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
  await app.page.click('#ed');
  expect(await find(app, 'r1pond01')).toHaveLength(1);
  await app.page.click('#ed');
  await expect(app.page.locator('#dlg')).toBeHidden();
  expect(await find(app, 'r1pond01')).toHaveLength(0);
});

test('a new book can be added', async ({ app }) => {
  await app.open();
  await app.manage();
  await app.page.click('#nb');
  await app.page.fill('#b1', 'Dinners for Penguins');
  await app.page.click('#bs');
  await expect(app.page.locator('#books')).toContainText('Dinners for Penguins');
  await expect(app.page.locator('#st')).toContainText('Add its recipes here');
  await app.home();
  await expect(app.page.locator('#shelf')).toContainText('Dinners for Penguins');
  await expect(app.page.locator('#shelf button')).toHaveCount(5);
});

test('a flagged recipe can be fixed from the Needs a look list', async ({ app }) => {
  await app.open();
  await app.manage();
  await app.page.click('#look-open');
  await app.page.click('#fixes [data-e]');
  await app.page.fill('#ei', 'leek, potato');
  await app.page.click('#es');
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
  await app.page.click('#books [data-sc="pond"]');
  await expect(app.page.locator('#bk')).toHaveValue('pond');
  await app.page.click('#books [data-go="pond"]');
  expect(await app.titles()).toHaveLength(3);
});
