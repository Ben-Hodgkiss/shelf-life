import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { state } from '../../js/lib/state.js';
import { loadFoods } from '../../js/lib/foods.js';
import { buildRecipes } from '../../js/lib/library.js';
import { findRecipes, matchScore, searchable } from '../../js/lib/search.js';
import { NEEDS_LOOK } from '../../js/lib/flags.js';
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
    filter: 'Anything',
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

test('filters narrow the list', () => {
  load();
  state.filter = 'Air fryer';
  assert.deepEqual(titles(), ['Rocket-shaped courgettes']);
  state.filter = NEEDS_LOOK;
  assert.deepEqual(titles(), ['Button soup']);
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
