// Takes the pictures in the main README, on a phone-sized screen with made-up recipes.
// npm run screenshots
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import '../serve.js';
import { pictureLibrary } from './recipes.js';

const address = 'http://localhost:8765',
  at = (path) => fileURLToPath(new URL(path, import.meta.url));

// The app's own fonts, from this folder, so the pictures come out the same offline
const font = (family, name, weight) =>
  `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(at(`../../node_modules/@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2`)).toString('base64')})}`;
const fonts = [
  font('Caprasimo', 'caprasimo', 400),
  ...[400, 500, 700].map((weight) => font('Rubik', 'rubik', weight)),
].join('');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }),
  page = await browser.newPage({
    ...{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
    ...{ colorScheme: 'light', reducedMotion: 'reduce' },
  });

const picture = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: at(`../../docs/${name}.png`) });
};

// The same day and the same hint every time, so a picture only changes when the app does
await page.addInitScript(() => (Math.random = () => 0.5));
await page.clock.setFixedTime(new Date('2027-05-12T12:00:00'));
await page.route('**/*googleapis*/**', (r) => r.fulfill({ contentType: 'text/css', body: fonts }));
await page.addInitScript(
  (seed) => Object.assign(window, { SEED: seed, HOT: null }),
  pictureLibrary(),
);
await page.addInitScript({ path: at('../browser/fake-claude.js') });
await page.goto(address);
await page.locator('#home').waitFor();
await picture('home');

await page.fill('#ingredient-search', 'feta');
await page.press('#ingredient-search', 'Enter');
await page.locator('#result-list .recipe-row').first().waitFor();
await page.evaluate(() => document.activeElement.blur());
await picture('results');

await page.click('#result-list .recipe-row:has-text("Lighthouse")');
await page.locator('#recipe-card').waitFor();
await picture('recipe');

await page.click('#card-back');
await page.click('.back[data-view="home"]:visible');
await page.click('[data-view="manage"]:visible');
await page.locator('#manage').waitFor();
await picture('manage');
await browser.close();
process.exit();
