// The demo, opened as a visitor would, with nothing set up by the tests.
import { expect, test } from '@playwright/test';
import { checkData } from '../../specification/check.js';
import { demoLibrary } from '../../demo/library.js';
import { fixture } from './open.js';

test.beforeEach(async ({ page }) => {
  await page.route('**/*googleapis*/**', (r) => r.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto('/demo.html');
  await expect(page.locator('#home')).toContainText(/\d+ recipes in/);
});

const add = async (page) => {
  await page.click('[data-view="manage"]:visible');
  await page.click('#scan');
};

test('the made-up library matches the specification', () => {
  const library = demoLibrary(),
    recipes = Object.values(library.batches).flatMap((batch) => batch.recipes);
  expect(checkData({ scans: {}, settings: {}, ...library })).toEqual([]);
  expect(new Set(recipes.map((r) => r.id)).size).toBe(recipes.length);
});

test('it says it is a demo, and recipes can be found and opened', async ({ page }) => {
  await expect(page.locator('#demo-note')).toContainText('made-up recipes');
  await page.fill('#ingredient-search', 'feta');
  await page.press('#ingredient-search', 'Enter');
  await page.click('#result-list .recipe-row:has-text("Lighthouse")');
  await expect(page.locator('#card-body')).toContainText('We have the main ingredients');
});

test('a scan is read, saved and tagged with ready-made replies', async ({ page }) => {
  await add(page);
  await page.selectOption('#scan-book', 'snail');
  await page.setInputFiles('#picture-files', fixture('page-1.png'));
  await page.click('#read-pictures');
  await expect(page.locator('#scan-status')).toContainText(/^Found/, { timeout: 60000 });
  await page.click('#save-recipes');
  await expect(page.locator('#tagging')).toContainText('Tags chosen for 3 recipes');
  expect(checkData(await page.evaluate(() => fake.db))).toEqual([]);
});

test('meal ideas say they are ready-made', async ({ page }) => {
  await page.fill('#ingredient-search', 'feta');
  await page.press('#ingredient-search', 'Enter');
  await page.click('text=Not sure? Ask Claude to pick');
  await page.click('#meal-ideas-ask');
  await expect(page.locator('#meal-ideas')).toContainText('ready-made replies');
});

test('a backup downloads as a file', async ({ page }) => {
  await page.click('[data-view="manage"]:visible');
  const download = page.waitForEvent('download');
  await page.locator('#backup-download').evaluate((button) => button.click());
  expect((await download).suggestedFilename()).toMatch(/^shelf-life-backup/);
});
