import { expect, test } from './open.js';
import { library } from './recipes.js';

const visible = (app, id) => expect(app.page.locator('#' + id)).toBeVisible();

test('the home page offers both ways in, and the shelf', async ({ app }) => {
  await app.open();
  await expect(app.page.locator('#count')).toHaveText('7 recipes in 4 books');
  await expect(app.page.locator('#quick button')).toHaveText(['Thai', 'Pie or pastry', 'Soup']);
  await expect(app.page.locator('#shelf button')).toHaveCount(4);
});

test('searching shows recipes with the book and page', async ({ app }) => {
  await app.open();
  await app.search('cheese');
  await expect(app.page.locator('#result-list h2')).toHaveText('2 use cheese');
  expect((await app.titles()).sort()).toEqual(['Lighthouse feta pie', 'Postman’s cheddar toast']);
  const pie = app.page.locator('#result-list .recipe-row', { hasText: 'Lighthouse feta pie' });
  await expect(pie).toContainText('The Pond Street Cookbook');
  await expect(pie.locator('.page-number')).toContainText('12');
});

test('several ingredients put the best match first, and can be removed', async ({ app }) => {
  await app.open();
  await app.search('feta, courgette');
  await expect(app.page.locator('#result-list h2')).toHaveText([
    '1 uses feta and courgette',
    '1 uses one of them',
  ]);
  expect((await app.titles())[0]).toBe('Lighthouse feta pie');
  await app.page.click('#chips button:has-text("feta")');
  await expect(app.page.locator('#result-list h2')).toHaveText('2 use courgette');
});

test('more can be added from the results', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await app.page.fill('#ingredient-search-more', 'courgette');
  await app.page.press('#ingredient-search-more', 'Enter');
  await expect(app.page.locator('#chips button')).toHaveText([
    'feta ×',
    'courgette ×',
    'Clear',
    'Filters',
    'Surprise me',
  ]);
});

test('plurals find the same recipes', async ({ app }) => {
  await app.open();
  await app.search('pies');
  expect(await app.titles()).toEqual(['Lighthouse feta pie']);
});

test('tapping something you fancy goes straight to it', async ({ app }) => {
  await app.open();
  await app.page.click('#quick >> text=Thai');
  await expect(app.page.locator('#results-heading')).toHaveText('1 recipe');
  expect(await app.titles()).toEqual(['Umbrella noodles']);
});

test('filters add up, and work with something to use up', async ({ app }) => {
  await app.open();
  await app.search('courgette');
  await app.page.click('text=Filters');
  await expect(app.page.locator('#also-using')).toHaveText('Using up courgette.');
  await expect(app.page.locator('[data-pick="Cuisine:Thai"]:visible')).toBeDisabled();
  await app.page.click('#groups [data-pick="Dish:Pie or pastry"]');
  await app.page.click('text=Show 1 recipe');
  expect(await app.titles()).toEqual(['Lighthouse feta pie']);
  await app.page.click('#chips button:has-text("Pie")');
  expect(await app.titles()).toHaveLength(2);
});

test('tapping a book shows what is in it', async ({ app }) => {
  await app.open();
  await app.page.click('[data-book="attic"]');
  expect((await app.titles()).sort()).toEqual(['Button soup', 'Umbrella noodles']);
});

test('a recipe opens as a card, with its tags', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await app.page.click('#result-list .recipe-row');
  const card = app.page.locator('#recipe-card');
  await expect(card).toContainText('page 12');
  await expect(card.locator('.use-up > *')).toHaveText(['feta', 'courgette']);
  await expect(card.locator('#tag-list')).toHaveText('Pie or pastry ×');
  await app.page.click('#card-back');
  await expect(card).toBeHidden();
});

test('a whole recipe opens in full', async ({ app }) => {
  await app.open();
  await app.search('egg');
  await app.page.click('#result-list .recipe-row');
  await expect(app.page.locator('#recipe-card')).toContainText('By Grandad');
  await expect(app.page.locator('#recipe-card ol li')).toHaveText(['Stir', 'Bake']);
});

test('the back button moves between screens, and home starts afresh', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await app.page.click('text=Filters');
  await visible(app, 'choose');
  await app.page.goBack();
  await visible(app, 'results');
  expect(await app.titles()).toEqual(['Lighthouse feta pie']);
  await app.page.goBack();
  await visible(app, 'home');
  await app.page.click('#quick >> text=Soup');
  await expect(app.page.locator('#chips button')).toHaveText(['Soup ×', 'Clear', 'Filters']);
});

test('removing the last thing asked for goes home', async ({ app }) => {
  await app.open();
  await app.search('feta');
  await app.page.click('#chips button:has-text("feta")');
  await visible(app, 'home');
});

test('a search with no matches says so', async ({ app }) => {
  await app.open();
  await app.search('moon rock');
  const head = app.page.locator('#results-heading');
  await visible(app, 'no-results-hint');
  const first = await head.textContent();
  expect(first).not.toBe('');
  await app.search('unicorn');
  await expect(head).not.toHaveText(first);
});

test('an empty shelf points to where to start', async ({ app }) => {
  await app.open({ books: {}, batches: {} });
  await expect(app.page.locator('#count')).toContainText('Open Books in the menu');
});

test('meal ideas only name recipes from the list', async ({ app }) => {
  await app.open();
  await app.search('courgette');
  await app.replies([
    {
      picks: [
        { n: 1, why: 'Uses the lot.' },
        { n: 99, why: 'Not real.' },
      ],
      own: [{ title: 'Fritters', how: 'Fry.' }],
    },
  ]);
  await app.page.click('#picks summary');
  await app.page.click('#meal-ideas-ask');
  await expect(app.page.locator('#meal-ideas')).toContainText('Uses the lot.');
  await expect(app.page.locator('#meal-ideas')).not.toContainText('Not real.');
  expect(await app.page.evaluate(() => fake.asked[0].prompt)).toContain(
    'want to use up: courgette',
  );
});

test('text in the database is never treated as markup', async ({ app }) => {
  app.oddData = true;
  const seed = library();
  const bad = '<img src=x onerror="window.hacked=1">';
  seed.books.attic.full = seed.books.attic.short = seed.books.attic.todo = bad;
  seed.books.attic.theme = bad;
  seed.batches.b2.recipes[0] = {
    id: 'r1',
    t: 'Noodles ' + bad,
    p: bad,
    i: ['noodles', bad],
    tags: [bad],
    look: [bad],
  };
  await app.open(seed);
  await app.search('noodles');
  await app.page.click('#result-list .recipe-row');
  await expect(app.page.locator('#card-title')).toContainText('<img');
  await app.page.click('#card-back');
  await app.page.click('text=Filters');
  await expect(app.page.locator('#groups')).toContainText('<img');
  await app.manage();
  await app.page.click('#look-open');
  await app.page.click('[data-open="attic"]');
  await expect(app.page.locator('#fixes')).toContainText('<img');
  expect(await app.page.locator('img:not(#picture-enlarged)').count()).toBe(0);
  expect(await app.page.evaluate(() => window.hacked)).toBeUndefined();
});

test('no screen is wider than a phone, and no button is narrower than its words', async ({
  app,
}) => {
  const check = async () => {
    const found = await app.page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      // The stamp is left out because it is at an angle, so it measures wider than it is
      squeezed: [...document.querySelectorAll('button:not(#shelf button, #stamp)')]
        .filter((b) => {
          const words = document.createRange();
          words.selectNodeContents(b);
          const style = getComputedStyle(b),
            room = b.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          return b.offsetWidth && words.getBoundingClientRect().width > room + 1;
        })
        .map((b) => b.textContent),
    }));
    expect(found).toEqual({ width: 390, squeezed: [] });
  };
  await app.open();
  await check();
  await app.search('cheese');
  await check();
  await app.page.click('text=Filters');
  await check();
  await app.scan('attic');
  await app.page.click('#tools summary');
  await check();
});

test('the Share button is on Manage books, and hidden where Claude does not offer it', async ({
  app,
}) => {
  await app.open();
  await app.manage();
  const share = app.page.locator('#manage claude-share');
  await expect(share).toHaveCount(1);
  await expect(share).toBeHidden();
  // Claude shows it by taking off "hidden"
  await share.evaluate((tag) => tag.removeAttribute('hidden'));
  await expect(share.locator('button')).toBeVisible();
});

test('the stamp shows the date, tells a joke when tapped, then goes back', async ({ app }) => {
  await app.page.clock.install({ time: new Date('2027-02-10T18:00:00') });
  const opened = app.open();
  await app.page.clock.runFor(1000);
  await opened;
  const stamp = app.page.locator('#stamp');
  await expect(stamp).toHaveText('Best before10 Feb');
  await expect(app.page.locator('#ingredient-search')).toHaveAttribute('placeholder', /\w/);
  await stamp.click();
  await expect(stamp).not.toContainText('Feb');
  await app.page.clock.runFor(3000);
  await expect(stamp).toHaveText('Best before10 Feb');
});

test('a birthday in the database is on the stamp', async ({ app }) => {
  const today = new Date();
  const list = [{ day: today.getDate(), month: today.getMonth() + 1, words: 'Robin: riper' }];
  await app.open({ ...library(), settings: { birthdays: { list } } });
  await expect(app.page.locator('#stamp')).toContainText('Robin: riper');
});

test('books stay on the shelf, and long names stay on their spines', async ({ app }) => {
  const seed = library();
  seed.books.pond.short = 'A very long name for a spine';
  await app.open(seed);
  const shelf = app.page.locator('#shelf');
  await expect(shelf).toHaveCSS('overflow-y', 'hidden');
  await expect(shelf.locator('.drop')).toHaveCount(4);
  const spilled = await shelf.evaluate((el) =>
    [...el.querySelectorAll('button')]
      .filter((b) => b.firstChild.offsetHeight > b.clientHeight - 16)
      .map((b) => b.textContent),
  );
  expect(spilled).toEqual([]);
});

test('recipes that only come close are counted apart, below the rest', async ({ app }) => {
  const seed = library();
  const [pie, , toast] = seed.batches.b1.recipes;
  pie.i = ['cheese'];
  toast.i = ['feta'];
  seed.marks = { r1pond01: { fav: { by: 'me', at: 1 } } };
  pie.t = 'Lighthouse pie';
  await app.open(seed);
  await app.search('feta');
  await expect(app.page.locator('#result-list h2')).toHaveText([
    '1 uses feta',
    '1 uses something close to feta',
  ]);
  expect(await app.titles()).toEqual(['Postman’s cheddar toast', 'Lighthouse pie']);
});

test('recipes that match both choices come first, under their own heading', async ({ app }) => {
  const seed = library();
  seed.batches.b1.recipes[0].tags = ['Curry'];
  seed.batches.b1.recipes[1].tags = ['Soup', 'Curry'];
  await app.open(seed);
  await app.page.click('[data-pick="Dish:Curry"]');
  await expect(app.page.locator('#results-heading')).toHaveText('2 recipes');
  await expect(app.page.locator('#result-list h2')).toHaveCount(0);
  await app.page.click('#chips >> text=Filters');
  await app.page.click('#groups button:has-text("Soup")');
  await app.page.click('#show-recipes');
  await expect(app.page.locator('#result-list h2').first()).toHaveText('1 matches Curry and Soup');
  await expect(app.page.locator('#result-list h2').nth(1)).toContainText('of them');
  expect((await app.titles())[0]).toBe(seed.batches.b1.recipes[1].t);
});

test('Claude is told the tags, and what was typed', async ({ app }) => {
  await app.open();
  await app.search('courgette');
  await app.replies([{ picks: [], own: [] }]);
  await app.page.click('#picks summary');
  await app.page.fill('#meal-ideas-mood', 'soupy');
  await app.page.click('#meal-ideas-ask');
  await expect.poll(() => app.page.evaluate(() => fake.asked.length)).toBe(1);
  const prompt = await app.page.evaluate(() => fake.asked[0].prompt);
  expect(prompt).toContain('They also said: soupy');
  expect(prompt).toContain('; tags: ');
});

test('the ring for typing goes round the whole search box, in a colour that shows', async ({
  app,
}) => {
  await app.open();
  const ring = (part) =>
    app.page.locator(part).evaluate((el) => {
      const { outlineStyle, outlineColor } = getComputedStyle(el);
      return outlineStyle === 'none' ? 'none' : outlineColor;
    });
  await app.page.click('#ingredient-search');
  expect(await ring('#ingredient-search')).toBe('none');
  expect(await ring('#search-form')).toBe('rgb(16, 40, 42)');
  await app.search('feta');
  await app.page.click('#ingredient-search-more');
  expect(await ring('#ingredient-search-more')).toBe('none');
  expect(await ring('#search-more-form')).toBe('rgb(255, 203, 46)');
  // Yellow shows on the dark header, but not on a white page
  await app.page.locator('#result-list .recipe-row').focus();
  await app.page.keyboard.press('Shift+Tab');
  await app.page.keyboard.press('Tab');
  expect(await ring('#result-list .recipe-row')).toBe('rgb(14, 107, 107)');
});
