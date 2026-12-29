import { expect, fixture, test } from './open.js';
import { library } from './recipes.js';

const pie = {
  title: 'Lighthouse feta pie',
  same: true,
  serves: '4',
  time: '50 minutes',
  ingredients: ['200g feta', '2 courgettes', 'For the top:', '6 sheets of filo'],
  key: ['feta', 'courgettes', 'filo pastry'],
  steps: ['Grate the courgettes', 'Crumble in the feta', 'Bake'],
  tips: 'Good cold',
  check: '',
};

const openCard = async (app) => {
  await app.search('feta');
  await app.page.click('#result-list .recipe-row:has-text("Lighthouse feta pie")');
};
const photograph = async (app, reply, files = ['page-1.png']) => {
  await app.page.evaluate((x) => (fake.answer = () => x), reply);
  await app.page.setInputFiles('#scan-files', files.map(fixture));
  await app.page.click('#scan-read');
  // Cutting up photos is slow on a test machine
  await expect(app.page.locator('#scan-stop')).toBeHidden({ timeout: 30000 });
};
const saved = async (app, id = 'r1pond01') => (await app.stored()).filter((r) => r.id === id);

test('a page is read, checked and saved, and the card then shows the full recipe', async ({
  app,
}) => {
  const seed = library();
  seed.marks = { r1pond01: { fav: { by: 'me', at: 1 }, add: ['Picnic'] } };
  await app.open(seed);
  await openCard(app);
  const { page } = app;
  await photograph(app, pie, ['page-1.png', 'page-2.png']);
  await expect(page.locator('#recipe-heading')).toHaveText('Check the recipe');
  await expect(page.locator('#recipe-serves')).toHaveValue('4');
  await expect(page.locator('#recipe-main-ingredients')).toHaveValue(
    'feta, courgette, filo pastry',
  );
  await expect(page.locator('#edit-shots img')).toHaveCount(2);
  expect(await saved(app)).toMatchObject([{ t: 'Lighthouse feta pie' }]);
  expect((await saved(app))[0].full).toBeUndefined();
  await page.click('#edit-shots button >> nth=0');
  await expect(page.locator('#picture-dialog')).toBeVisible();
  await page.click('#picture-close');
  await page.fill('#recipe-ingredients', '250g feta\n2 courgettes');
  await page.click('#recipe-save');
  await expect(page.locator('#recipe-card')).toBeVisible();
  await expect(page.locator('#card-body')).toContainText('250g feta');
  await expect(page.locator('#card-body')).toContainText('Serves 4, 50 minutes');
  await expect(page.locator('#card-scan')).toBeHidden();
  await expect(page.locator('#card-fav')).toHaveAttribute('aria-pressed', 'true');
  const all = await saved(app);
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({
    t: 'Lighthouse feta pie',
    p: '12',
    tags: ['Pie or pastry'],
    full: { serves: '4', steps: pie.steps, tip: 'Good cold' },
  });
  // Two pictures of two halves each. The log says how it went, with no recipe in it
  const { asked, scans } = await page.evaluate(() => ({ asked: fake.asked, scans: fake.db.scans }));
  expect(asked[0].prompt).toContain('"Lighthouse feta pie" on page 12');
  expect(Object.values(scans)).toMatchObject([{ mode: 'page', photos: 2, outcome: 'read' }]);
  expect(JSON.stringify(scans)).not.toMatch(/feta|courgette/i);
});

test('cancelling saves nothing and goes back to the card', async ({ app }) => {
  await app.open();
  await openCard(app);
  await photograph(app, pie);
  await app.page.click('#recipe-cancel');
  await expect(app.page.locator('#card-title')).toHaveText('Lighthouse feta pie');
  await expect(app.page.locator('#card-scan')).toBeVisible();
  expect((await saved(app))[0].full).toBeUndefined();
});

test('words that could not be read, and the wrong page, are pointed out', async ({ app }) => {
  await app.open();
  await openCard(app);
  await photograph(app, {
    ...pie,
    title: 'Harbour stew',
    same: false,
    ingredients: ['[?]g feta'],
    check: 'The end of the method is cut off.',
  });
  const note = app.page.locator('#recipe-warning');
  await expect(note).toContainText('The page says "Harbour stew"');
  await expect(note).toContainText('The end of the method is cut off.');
  await note.locator('.unread-word').click();
  await expect(app.page.locator('#recipe-ingredients')).toBeFocused();
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#card-body')).toContainText('Some words could not be read');
  const [recipe] = await saved(app);
  expect(recipe.accepted.unread).toBeUndefined();
  expect(recipe.completed.how).toBe('photo');
});

test('a photo with no recipe, or a failed read, keeps the photos to try again', async ({ app }) => {
  await app.open();
  await openCard(app);
  await photograph(app, { ingredients: [], steps: [] });
  await expect(app.page.locator('#scan-note')).toContainText('No recipe found in that photo');
  await expect(app.page.locator('#scan-shots img')).toHaveCount(1);
  await app.page.evaluate(() => (fake.answer = () => ({ error: 'rate_limited' })));
  await app.page.click('#scan-read');
  await expect(app.page.locator('#scan-note')).toContainText('usage limit');
  await app.page.click('[data-off="0"]');
  await expect(app.page.locator('#scan-read')).toBeHidden();
  await expect(app.page.locator('#scan-add')).toHaveText('Photograph the page');
});

test('closing the card while it reads does not bring anything back', async ({ app }) => {
  await app.open();
  await openCard(app);
  await app.page.evaluate(
    (x) => (fake.answer = () => new Promise((k) => setTimeout(() => k(x), 600))),
    pie,
  );
  await app.page.setInputFiles('#scan-files', fixture('page-1.png'));
  await app.page.click('#scan-read');
  await expect(app.page.locator('#scan-stop')).toBeVisible();
  await app.page.click('#card-back');
  await app.page.waitForTimeout(1200);
  await expect(app.page.locator('dialog[open]')).toHaveCount(0);
});

test('a recipe read but not saved comes back after a reload', async ({ app }) => {
  const draft = {
    id: 'r1pond01',
    found: {
      full: { serves: '4', time: '', ing: ['200g feta'], steps: ['Bake'], by: '', tip: '' },
      key: [],
      notes: [],
    },
  };
  await app.open(library(), { draft });
  await expect(app.page.locator('#recipe-ingredients')).toHaveValue('200g feta');
  await app.page.click('#recipe-save');
  await expect(app.page.locator('#card-body')).toContainText('200g feta');
  expect(await app.page.evaluate(() => fake.unsaved().draft)).toBeNull();
});

test('recipes already in full are not offered a scan', async ({ app }) => {
  await app.open();
  await app.search('egg');
  await app.page.click('#result-list .recipe-row');
  await expect(app.page.locator('#card-body')).toContainText('3 eggs');
  await expect(app.page.locator('#card-scan')).toBeHidden();
});
