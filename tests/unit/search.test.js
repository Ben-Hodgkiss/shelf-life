import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { state } from '../../js/lib/state.js';
import { loadFoods } from '../../js/lib/foods.js';
import { buildRecipes } from '../../js/lib/library.js';
import { findRecipes, matchScore, searchable } from '../../js/lib/search.js';
import { quickPicks, tagCounts, tagGroups } from '../../js/lib/tags.js';
import { tidyTag } from '../../js/lib/marks.js';
import { library } from '../browser/recipes.js';

loadFoods(JSON.parse(readFileSync(new URL('../../words.json', import.meta.url))));

const score = (ingredient, search) => matchScore({ L: [searchable(ingredient)] }, search);
const finds = (ingredient, search) =>
  assert.ok(score(ingredient, search) > 0, `${search} should find ${ingredient}`);
const misses = (ingredient, search) =>
  assert.equal(score(ingredient, search), 0, `${search} should not find ${ingredient}`);

const load = () => {
  const { books, batches } = library();
  const list = (o) => Object.entries(o).map(([id, d]) => ({ ...d, id }));
  Object.assign(state, {
    books: list(books),
    batches: list(batches),
    chips: [],
    choices: [],
    pickedBook: '',
  });
  buildRecipes();
};
const titles = () => findRecipes().map((x) => x.r.t);

test('a food finds the more specific ones', () => {
  finds('feta', 'cheese');
  finds('cheddar', 'cheese');
  finds('cod', 'fish');
  finds('courgettes', 'courgette');
  finds('chickpeas', 'chickpea');
});

test('lookalike words are kept apart', () => {
  misses('coconut milk', 'milk');
  misses('peanut butter', 'butter');
  misses('sweet potato', 'potato');
  misses('egg noodles', 'egg');
  misses('fish sauce', 'fish');
  misses('chicken stock', 'chicken');
});

test('asking for the longer name still works', () => {
  finds('coconut milk', 'coconut milk');
  finds('chicken stock', 'chicken stock');
});

test('leftovers are searched by the food itself', () => {
  finds('ham', 'leftover ham');
  finds('ham', 'half a pack of ham');
});

test('recipes using the most of what you have come first', () => {
  load();
  state.chips = ['feta', 'courgette'];
  assert.deepEqual(titles(), ['Lighthouse feta pie', 'Rocket-shaped courgettes']);
});

test('choices of the same kind widen the list, and of different kinds narrow it', () => {
  load();
  state.choices = ['Dish:Pie or pastry'];
  assert.deepEqual(titles(), ['Lighthouse feta pie']);
  state.choices = ['Dish:Pie or pastry', 'Dish:Soup'];
  assert.deepEqual(titles().sort(), ['Button soup', 'Lighthouse feta pie']);
  state.choices = ['Dish:Pie or pastry', 'Cuisine:Thai'];
  assert.deepEqual(titles(), []);
});

test('a book type counts as a tag', () => {
  load();
  state.choices = ['Cooked in:Air fryer'];
  assert.deepEqual(titles(), ['Rocket-shaped courgettes']);
});

test('ingredients, choices and a book all apply together', () => {
  load();
  state.chips = ['courgette'];
  state.pickedBook = 'wobbly';
  assert.deepEqual(titles(), ['Rocket-shaped courgettes']);
  state.choices = ['Dish:Soup'];
  assert.deepEqual(titles(), []);
});

test('each tag says how many recipes choosing it would give', () => {
  load();
  const dish = (choices) => {
    const { tags } = tagCounts(state.recipes, choices).find((g) => g.group === 'Dish');
    return Object.fromEntries(tags.map((t) => [t.tag, t.n]));
  };
  assert.deepEqual(dish([]), { 'Pie or pastry': 1, Soup: 1, Stew: 1, 'Pudding or cake': 1 });
  assert.equal(dish(['Cuisine:Thai']).Soup, 0);
  assert.equal(dish(['Dish:Stew']).Soup, 1);
});

test('the quick choices are all real tags', () => {
  for (const c of quickPicks) {
    const [group, tag] = c.split(':');
    assert.ok(tagGroups[group].includes(tag), c);
  }
});

test('a sauce is shown with the dish on the same page', () => {
  load();
  state.batches.push({
    id: 'x',
    book: 'pond',
    recipes: [
      { t: 'Harbour chips', p: '40', i: ['potato', 'peas'] },
      { t: 'Seaside mint sauce', p: '40', i: ['mint'] },
    ],
  });
  buildRecipes();
  state.chips = ['mint'];
  const [first] = findRecipes();
  assert.equal(first.r.t, 'Harbour chips');
  assert.deepEqual(first.with, ['Seaside mint sauce']);
});

const mark = (marks) => {
  state.marks = marks;
  buildRecipes();
};

test('favourites come first among recipes that fit equally well', () => {
  load();
  mark({ r3wobbly: { fav: { by: 'me', at: 1 } } });
  state.chips = ['courgette'];
  assert.deepEqual(titles(), ['Rocket-shaped courgettes', 'Lighthouse feta pie']);
  state.chips = ['feta', 'courgette'];
  assert.equal(titles()[0], 'Lighthouse feta pie', 'but using more still wins');
  mark({});
});

test('recipes that are not for us are left out', () => {
  load();
  mark({ r1pond01: { hide: { by: 'me', at: 1 } } });
  state.chips = ['courgette'];
  assert.deepEqual(titles(), ['Rocket-shaped courgettes']);
  mark({});
});

test('own tags can be chosen, and a tag taken off no longer counts', () => {
  load();
  mark({
    r1pond01: { add: ['Sunday tea'], drop: ['Pie or pastry'] },
    r3wobbly: { drop: ['Air fryer'] },
  });
  state.choices = ['Yours:Sunday tea'];
  assert.deepEqual(titles(), ['Lighthouse feta pie']);
  state.choices = ['Dish:Pie or pastry'];
  assert.deepEqual(titles(), []);
  state.choices = ['Cooked in:Air fryer'];
  assert.deepEqual(titles(), [], 'even one that came from the type of book');
  mark({});
});

test('typing a tag that exists uses the one already there', () => {
  load();
  mark({ r1pond01: { add: ['Sunday tea'] } });
  assert.equal(tidyTag(' thai '), 'Thai');
  assert.equal(tidyTag('sunday  TEA'), 'Sunday tea');
  assert.equal(tidyTag('quick win'), 'Quick win');
  mark({});
});
