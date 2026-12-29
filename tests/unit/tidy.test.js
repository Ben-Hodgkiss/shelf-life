import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { state } from '../../js/lib/state.js';
import { loadFoods } from '../../js/lib/foods.js';
import { matchScore, searchable } from '../../js/lib/search.js';
import { tidyIngredients, usualWording } from '../../js/lib/tidy.js';

loadFoods(JSON.parse(readFileSync(new URL('../../words.json', import.meta.url))));

const library = (...lists) => (state.recipes = lists.map((i) => ({ i })));
const tidy = (ingredients, title = 'Trumpet surprise') =>
  tidyIngredients(ingredients, title, usualWording());

test('ingredients take the wording the library uses most', () => {
  library(['tomatoes'], ['tomatoes'], ['Tomato'], ['leeks']);
  assert.deepEqual(tidy(['tomato', 'Leek', 'kumquats']), ['tomatoes', 'leeks', 'kumquats']);
});

test('another name for the same food is swapped, and not listed twice', () => {
  library(['courgette', 'feta', 'cream', 'cream cheese']);
  assert.deepEqual(tidy(['zucchini', 'courgettes', 'feta cheese']), ['courgette', 'feta']);
  assert.deepEqual(tidy(['cream cheese']), ['cream cheese']);
});

test('a name is never swapped for one that searches would miss', () => {
  library(['herbs', 'gnocchi', 'potatoes', 'oregano', 'basil']);
  assert.deepEqual(tidy(['mixed herbs', 'potato gnocchi']), ['mixed herbs', 'potato gnocchi']);
});

test('a kind of dish is left out only if the title says it already', () => {
  library(['leeks']);
  assert.deepEqual(tidy(['leek', 'soups'], 'Leek soup'), ['leeks']);
  assert.deepEqual(tidy(['leek', 'soups'], 'Harbour ramen'), ['leeks', 'soups']);
});

test('headings that are not food go, those about diet stay, and nothing is left empty', () => {
  library(['leeks']);
  assert.deepEqual(tidy(['one-pan meals', 'leek', 'gluten-free']), ['leeks', 'gluten-free']);
  assert.deepEqual(tidy(['salad'], 'Harbour salad'), ['salad']);
});

test('whatever is swapped, every search still finds it', () => {
  const names = ['Cheddar', 'chilli', 'tortilla wraps', 'mayonnaise', 'pitta', 'rice noodles'];
  library(names);
  const score = (text, search) => matchScore({ L: [searchable(text)] }, search);
  for (const text of ['Cheddar cheese', 'chillies', 'wraps', 'mayo', 'pitta bread', 'vermicelli']) {
    const [after] = tidy([text]);
    for (const search of [text, ...names])
      assert.ok(score(after, search) >= score(text, search), `${text} as ${after}: ${search}`);
  }
});
