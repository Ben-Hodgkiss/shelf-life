import { expect, test } from './open.js';
import { library } from './recipes.js';

const restore = (app, backup) =>
  app.page.setInputFiles('#backup-file', {
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });

test('a backup holds everything, including IDs and tags', async ({ app }) => {
  await app.open();
  await app.manage();
  await app.page.click('#backup-download');
  await expect(app.page.locator('#backup-status')).toHaveText(
    'Backup made: 4 books and 7 recipes.',
  );
  const { books, batches } = await app.page.evaluate(() => JSON.parse(fake.saved[0].data));
  expect({ books, batches }).toEqual(library());
});

for (const name of ['Shelf Life', 'Use it up'])
  test(`a "${name}" backup puts back what is missing and changes nothing else`, async ({ app }) => {
    const seed = library();
    delete seed.batches.b1;
    seed.batches.b2.recipes[0].p = '9';
    await app.open(seed);
    await app.manage();
    await restore(app, { app: name, version: 1, ...library() });
    await expect(app.page.locator('#backup-status')).toHaveText(
      'Restored. Everything missing is back.',
    );
    const all = await app.stored();
    expect(all).toHaveLength(7);
    expect(all.find((r) => r.id === 'r2attic1').p).toBe('9');
    expect(all.find((r) => r.id === 'r1pond01').tags).toEqual(['Pie or pastry']);
  });

test('favourites and own tags are backed up, and come back', async ({ app }) => {
  const marks = { r1pond01: { fav: { by: 'her', at: 5 }, add: ['Sunday tea'] } };
  const ideas = { i1: { text: 'A shopping list', list: 'next', by: 'her', at: 1, likes: {} } };
  await app.open({ ...library(), marks, ideas });
  await app.manage();
  await app.page.click('#backup-download');
  const backup = await app.page.evaluate(() => JSON.parse(fake.saved[0].data));
  expect(backup.marks).toEqual(marks);
  expect(backup.ideas).toEqual(ideas);
  await app.open(library());
  await app.manage();
  await restore(app, backup);
  await expect(app.page.locator('#backup-status')).toHaveText(
    'Restored. Everything missing is back.',
  );
  await app.go('favourites');
  await expect(app.page.locator('#fav-list')).toContainText('Lighthouse feta pie');
});

test('any other file is turned away', async ({ app }) => {
  await app.open();
  await app.manage();
  await restore(app, { hello: 1 });
  await expect(app.page.locator('#backup-status')).toHaveText(
    'That is not a backup from this page.',
  );
});
