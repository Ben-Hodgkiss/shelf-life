import { expect, fixture, test } from './open.js';
import { indexReply, library } from './recipes.js';

const pages = [
  indexReply(
    [
      ['Apple kites', '10', ['apple'], ''],
      ['Bean parade', '22', ['bean'], ''],
    ],
    ['260'],
    { from: 'apple', to: 'carrot', last: 'carrot' },
  ),
  indexReply(
    [
      ['Hat soup', '34', [], ''],
      ['Date bricks', '42', ['date'], ''],
    ],
    ['261'],
    { from: 'carrot', to: 'date', first: ['Hat soup'] },
  ),
  indexReply(
    [
      ['Leek spaceship', '51', ['leek'], ''],
      ['Yam fireworks', '60', ['yam'], ''],
    ],
    ['262'],
    { from: 'leek', to: 'yam' },
  ),
];
const photos = ['page-1.png', 'page-2.png', 'page-3.png'];

test('photos in any order are read, joined up, checked and saved', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(['page-2.png', 'page-3.png', 'page-1.png'], [pages[1], pages[2], pages[0]]);
  await expect(app.page.locator('#review-index-pages')).toContainText(
    'Index pages 260-262 read. None missing in between.',
  );
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toContainText('Saved 6 recipes. Ready to search.');
  await app.search('carrot');
  expect(await app.titles()).toContain('Hat soup');
  const saved = (await app.stored()).filter((r) => r.book === 'attic');
  expect(saved.every((r) => /^r[0-9a-z]{7}$/.test(r.id))).toBe(true);
  expect(new Set(saved.map((r) => r.id)).size).toBe(saved.length);
});

test('a missing page is pointed out', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(['page-1.png', 'page-3.png'], [pages[0], pages[2]]);
  await expect(app.page.locator('#review-index-pages')).toContainText('Missing page 261');
});

test('scanning a recipe again keeps its ID and tags', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(['page-1.png'], [indexReply([['Umbrella noodles', '8', ['lime'], '']], ['260'])]);
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toContainText('Saved 1 recipe');
  const copies = (await app.stored()).filter((r) => r.t === 'Umbrella noodles');
  expect(copies.map((r) => r.id)).toEqual(['r2attic1', 'r2attic1']);
  await app.search('lime');
  expect(await app.titles()).toEqual(['Umbrella noodles']);
});

test('a recipe listed on two pages is settled with one tap, and keeps its ID and tags', async ({
  app,
}) => {
  await app.open();
  await app.scan('attic');
  await app.read(['page-1.png'], [indexReply([['Umbrella noodles', '80', ['lime'], '']], ['260'])]);
  await expect(app.page.locator('#review-recipes')).toContainText('Which page is right?');
  await app.page.click('#review-recipes [data-page="80"]');
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toContainText('Saved 1 recipe');
  const copies = (await app.stored()).filter((r) => r.t === 'Umbrella noodles');
  expect(copies).toMatchObject([{ id: 'r2attic1', tags: ['Thai'], p: '80' }]);
  expect(copies[0].i).toEqual(expect.arrayContaining(['noodles', 'lime']));
});

test('a picture Claude cannot read stays in the tray to try again', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(['page-1.png'], [{ error: 'image_rejected' }]);
  await expect(app.page.locator('#tray figure')).toHaveCount(1);
  await expect(app.page.locator('#scan-status')).toContainText('could not be read');
});

test('a recipe card is copied out in full, with unclear words shown', async ({ app }) => {
  await app.open();
  await app.scan('cards');
  const card = {
    title: 'Puddle pancakes',
    serves: '2',
    time: '20',
    ingredients: ['2 [?] flour'],
    key: ['flour'],
    steps: ['Mix'],
    by: '',
    tips: '',
    check: '',
  };
  await app.read(['page-1.png'], [[card]]);
  await expect(app.page.locator('#review-recipes')).toContainText('Some words could not be read');
  await app.page.fill('#review-ing-0', '200g flour');
  await expect(app.page.locator('#review-doubts-0')).toHaveText('Sorted');
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toContainText('Ready to search');
  expect((await app.stored()).find((r) => r.t === 'Puddle pancakes').full.ing).toEqual([
    '200g flour',
  ]);
});

test('an unsaved review survives the page reloading', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(photos, pages);
  const unsaved = await app.page.evaluate(() => JSON.parse(JSON.stringify(fake.unsaved())));
  await app.open(undefined, unsaved);
  await expect(app.page.locator('#manage')).toBeVisible();
  await expect(app.page.locator('#review-heading')).toHaveText(
    '6 recipes from Suppers from the Attic',
  );
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toContainText('Saved 6 recipes');
});

test('the scan log never holds pictures or recipes', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(photos, pages);
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toContainText('Saved');
  await expect
    .poll(() => app.page.evaluate(() => Object.values(fake.db.scans)[0]?.outcome))
    .toBe('saved');
  const log = JSON.stringify(await app.page.evaluate(() => fake.db.scans));
  expect(log).not.toMatch(/Apple|soup|blob:|data:image/i);
});

test('each page in a film is found once', async ({ app, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari on Linux cannot play the test film');
  await app.open();
  await app.scan('attic');
  await app.page.setInputFiles(
    '#picture-files',
    new URL('fixtures/index.webm', import.meta.url).pathname,
  );
  await expect(app.page.locator('#scan-status')).toContainText('3 pictures ready', {
    timeout: 60000,
  });
});

test('leaving while pictures are being read is held back', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.page.evaluate(() => {
    fake.answer = () => new Promise((done) => (window.finish = done));
  });
  await app.page.setInputFiles('#picture-files', fixture('page-1.png'));
  await app.page.click('#read-pictures');
  await app.page.waitForFunction(() => window.finish);
  await app.page.click('#menu [data-find]');
  await expect(app.page.locator('#manage')).toBeVisible();
  await expect(app.page.locator('#scan-status')).toContainText('Still reading');
  await app.page.goBack();
  await expect(app.page.locator('#manage')).toBeVisible();
  await app.page.evaluate((reply) => window.finish(reply), pages[0]);
  await expect(app.page.locator('#review-heading')).toContainText('2 recipes');
});

test('new recipes are given tags from the fixed list once they are saved', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(
    ['page-1.png'],
    [pages[0], { 1: ['Pudding or cake', 'Made up'], 2: ['Soup', 'Beans and pulses'] }],
  );
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toHaveText('Saved 2 recipes. Ready to search.');
  const all = await app.stored();
  expect(all.find((r) => r.t === 'Apple kites').tags).toEqual(['Pudding or cake']);
  expect(all.find((r) => r.t === 'Bean parade').tags).toEqual(['Soup', 'Beans and pulses']);
  await expect(app.page.locator('#untagged')).toBeHidden();
  await expect(app.page.locator('#tagging')).toContainText('Tags chosen for 2 recipes');
  await expect(app.page.locator('#tagging')).toContainText('You can leave the app now');
});

test('while tags are chosen, every screen says to keep the app open', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(['page-1.png'], [pages[0]]);
  await app.page.evaluate(() => {
    fake.answer = () => new Promise((done) => (window.finish = done));
  });
  await app.page.click('#save-recipes');
  const bar = app.page.locator('#tagging');
  await expect(bar).toContainText('Choosing tags: 0 of 2');
  await expect(bar).toContainText('Keep Shelf Life open until this finishes');
  await app.home();
  await expect(bar).toBeInViewport();
  await app.page.evaluate(() => window.finish({ 1: ['Bake'], 2: [] }));
  await expect(bar).toContainText('Tags chosen for 2 recipes');
});

test('tags are saved as they go, and carry on from there if stopped', async ({ app }) => {
  const seed = library();
  seed.batches.b5 = {
    book: 'wobbly',
    added: 1,
    recipes: Array.from({ length: 50 }, (_, i) => ({
      id: 'r5wob' + String(i).padStart(3, '0'),
      t: 'Kite number ' + i,
      p: '9',
      i: ['leek'],
      look: [],
    })),
  };
  await app.open(seed);
  const forty = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, ['Soup']]));
  await app.replies([forty, { error: 'upstream_error' }, forty]);
  await app.manage();
  await app.page.click('#tag-now');
  const bar = app.page.locator('#tagging');
  await expect(bar).toContainText('10 recipes still need tags');
  const tagged = async () => (await app.stored()).filter((r) => /^Kite number/.test(r.t) && r.tags);
  expect(await tagged()).toHaveLength(40);
  await app.page.click('#tagging-again');
  await expect(bar).toContainText('Tags chosen for 10 recipes');
  expect(await tagged()).toHaveLength(50);
});

test('scanned ingredients are tidied to match the library when saved', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  const row = (title, ingredients) => [title, '40', ingredients, ''];
  await app.read(
    ['page-1.png'],
    [
      indexReply(
        [row('Harbour salad', ['courgettes', 'Lentil', 'salad']), row('Yam pie', ['Feta cheese'])],
        ['260'],
      ),
    ],
  );
  await app.page.click('#review-fine summary');
  await app.page.fill('#review-i-1', 'Courgettes, Oddments');
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toContainText('Saved 2 recipes');
  const saved = Object.fromEntries((await app.stored()).map((r) => [r.t, r.i]));
  expect(saved['Harbour salad']).toEqual(['courgette', 'lentils']);
  // Typed by hand, so left alone
  expect(saved['Yam pie']).toEqual(['Courgettes', 'Oddments']);
});

test('if tagging fails the recipes are still saved, and can be tagged later', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(['page-1.png'], [pages[0], { error: 'rate_limited' }, { 1: ['Bake'], 2: [] }]);
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#tagging')).toContainText('2 recipes still need tags');
  await expect(app.page.locator('#tagging')).toContainText('usage limit');
  await expect(app.page.locator('#untagged-count')).toHaveText('2 recipes have no tags');
  await expect(app.page.locator('#scan-status')).toHaveText('Saved 2 recipes. Ready to search.');
  await app.page.click('#tag-now');
  await expect(app.page.locator('#untagged')).toBeHidden();
  expect((await app.stored()).find((r) => r.t === 'Apple kites').tags).toEqual(['Bake']);
});

test('a page missed in a film is looked for again', async ({ app, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari on Linux cannot play the test film');
  await app.open();
  await app.scan('attic');
  await app.page.setInputFiles('#picture-files', fixture('index.webm'));
  await expect(app.page.locator('#scan-status')).toContainText('3 pictures ready', {
    timeout: 60000,
  });
  // Page 261 is left out. The second look finds it
  const page = (title, number) => indexReply([[title, '5', ['leek'], '']], [number]);
  await app.replies([
    page('Apple kites', '260'),
    page('Bean parade', '262'),
    page('Yam fireworks', '263'),
    page('Hat soup', '261'),
  ]);
  await app.page.click('#read-pictures');
  await expect(app.page.locator('#review-index-pages')).toContainText(
    'Found 261 by looking at the video again.',
    { timeout: 60000 },
  );
  await expect(app.page.locator('#review-index-pages')).toContainText('Index pages 260-263 read.');
  await expect(app.page.locator('#review-heading')).toContainText('4 recipes');
});

test('pictures of recipe cards can be put in order before they are read', async ({ app }) => {
  await app.open();
  await app.scan('cards');
  await app.page.setInputFiles('#picture-files', photos.map(fixture));
  await expect(app.page.locator('#tray figure')).toHaveCount(3);
  const order = () =>
    app.page.locator('#tray .preview').evaluateAll((all) => all.map((x) => x.dataset.enlarge));
  await app.page.click('#tray [data-later="1"]');
  expect(await order()).toEqual(['2', '1', '3']);
  await app.page.click('#tray [data-earlier="3"]');
  expect(await order()).toEqual(['2', '3', '1']);
  await app.page.click('#tray [data-remove="3"]');
  expect(await order()).toEqual(['2', '1']);
});

test('index pages without numbers can be put in order by hand, then numbered', async ({ app }) => {
  const page = (title, from, to) => indexReply([[title, '5', ['leek'], '']], [''], { from, to });
  await app.open();
  await app.scan('attic');
  await app.read(
    ['page-1.png', 'page-2.png'],
    [page('Apple kites', 'apple', 'date'), page('Hat soup', 'bean', 'feta')],
  );
  const panel = app.page.locator('#review-index-pages');
  await expect(panel).toContainText('Is this the right order?');
  await panel.locator('[data-by="1"]').first().click();
  await expect(panel).toContainText('In the order you chose.');
  const first = panel.locator('input').first();
  await first.fill('260');
  await first.blur();
  await expect(panel).toContainText('Index page 260 read.');
});

test('if saving fails the review stays, and saving again adds nothing twice', async ({ app }) => {
  await app.open();
  await app.scan('attic');
  await app.read(['page-1.png'], [pages[0]]);
  await app.page.evaluate(() => (fake.failNext = 'add'));
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#review-heading')).toContainText('2 recipes');
  await app.page.click('#save-recipes');
  await expect(app.page.locator('#scan-status')).toContainText('Saved 2 recipes');
  expect((await app.stored()).filter((r) => r.t === 'Apple kites')).toHaveLength(1);
});
