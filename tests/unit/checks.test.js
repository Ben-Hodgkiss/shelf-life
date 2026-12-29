import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../../js/lib/state.js';
import { addFound, doubts, mergeFound, sortReview, survey } from '../../js/scan/checks.js';

const found = (t, p, i = ['leek'], more = {}) => ({ t, p, i, q: '', pictureIds: [1], ...more });
const scan = (rows) => {
  Object.assign(state, {
    review: [],
    indexPages: [],
    reviewBook: 'pond',
    batches: [],
    recipes: [],
  });
  for (const row of rows) addFound(row);
  mergeFound();
  survey();
};

test('a recipe listed under two ingredients is one recipe with both', () => {
  scan([found('Trumpet soup', '12', ['leek']), found('Trumpet soup', '12', ['feta'])]);
  assert.equal(state.review.length, 1);
  assert.deepEqual(state.review[0].i, ['leek', 'feta']);
});

test('a longer and a shorter title on the same page are one recipe', () => {
  scan([found('Trumpet bake', '12'), found('Leek and trumpet bake', '12')]);
  assert.deepEqual(
    state.review.map((r) => r.t),
    ['Leek and trumpet bake'],
  );
});

test('one title on two pages is a single thing to settle', () => {
  scan([found('Trumpet soup', '12'), found('Trumpet soup', '80'), found('Hat stew', '14')]);
  const { toCheck, fine } = sortReview();
  assert.equal(toCheck.length, 1);
  assert.deepEqual(
    toCheck[0].places.map((place) => place.p),
    ['12', '80'],
  );
  assert.deepEqual(
    fine.map((x) => x.recipe.t),
    ['Hat stew'],
  );
});

test('a page number a long way from the rest is pointed out', () => {
  const words =
    'apple bean carrot date egg feta grape hazelnut ice jam kale leek mint nut oat pea quince rice sage tea';
  scan([
    ...words.split(' ').map((word, i) => found(word + ' surprise', String(10 + i))),
    found('Trumpet soup', '900'),
  ]);
  const soup = state.review.find((r) => r.t === 'Trumpet soup');
  assert.match(doubts(soup)[0].message, /long way past the others/);
});
