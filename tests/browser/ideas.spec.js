import { expect, test } from './open.js';
import { library } from './recipes.js';

const seed = () => ({
  ...library(),
  ideas: {
    a: { text: 'A shopping list', list: 'idea', by: 'her', at: 1, likes: { her: true } },
    b: { text: 'Bigger page numbers', list: 'idea', by: '', at: 2, likes: {} },
  },
});
const texts = (app) => app.page.locator('.idea strong').allTextContents();

test('an idea can be added from the home page', async ({ app }) => {
  await app.open();
  await app.page.click('#to-ideas');
  await app.page.fill('#idea-new', 'A weekly plan <b>');
  await app.page.click('#idea-add');
  await expect(app.page.locator('.idea')).toContainText('A weekly plan <b>');
  await expect(app.page.locator('.idea')).toContainText('Your idea');
  await expect(app.page.locator('#idea-new')).toHaveValue('');
  await app.home();
});

test('hearts count each person once, and the most wanted come first', async ({ app }) => {
  await app.open(seed());
  await app.page.click('#to-ideas');
  await expect(app.page.locator('.idea').first()).toContainText('From Robin');
  await app.page.click('[data-like="a"]');
  await expect(app.page.locator('[data-like="a"]')).toHaveText('2');
  await app.page.click('[data-like="a"]');
  await expect(app.page.locator('[data-like="a"]')).toHaveText('1');
  await app.page.click('[data-like="b"]');
  await expect(app.page.locator('[data-like="b"]')).toHaveText('1');
  expect(await app.page.evaluate(() => fake.db.ideas.a.likes)).toEqual({ her: true, me: false });
});

test('ideas can be moved between lists and removed', async ({ app }) => {
  await app.open(seed());
  await app.page.click('#to-ideas');
  await app.page.click('[data-id="b"] summary');
  await app.page.selectOption('[data-move="b"]', 'next');
  await expect(app.page.locator('#idea-lists h2')).toHaveText(['Next', 'Ideas']);
  expect(await texts(app)).toEqual(['Bigger page numbers', 'A shopping list']);
  await app.page.click('[data-remove="b"]');
  expect(await texts(app)).toHaveLength(2);
  await app.page.click('[data-remove="b"]');
  await expect(app.page.locator('.idea')).toHaveCount(1);
});

test('an idea that will not save stays in the box', async ({ app }) => {
  await app.open();
  await app.page.click('#to-ideas');
  await app.page.fill('#idea-new', 'A weekly plan');
  await app.page.evaluate(() => (fake.failNext = 'add'));
  await app.page.click('#idea-add');
  await expect(app.page.locator('#idea-note')).toContainText('did not save');
  await expect(app.page.locator('#idea-new')).toHaveValue('A weekly plan');
});
