import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../../js/lib/state.js';
import { buildRecipes } from '../../js/lib/library.js';
import { identity, newRecipeId } from '../../js/lib/identity.js';

const build = (...batches) => {
  state.books = [{ id: 'pond', full: 'The Pond Street Cookbook' }];
  state.batches = batches.map((b, i) => ({ id: 'b' + i, book: 'pond', ...b }));
  buildRecipes();
  return state.recipes;
};

test('the same recipe saved twice is shown once, with everything known about it', () => {
  const [r, ...rest] = build(
    { recipes: [{ id: 'rabc1234', tags: ['Pie'], t: 'Feta tarts', p: '12', i: ['feta'] }] },
    { recipes: [{ id: 'rzzz9999', t: 'feta tart', p: '12', i: ['leek', 'Feta'] }] },
  );
  assert.equal(rest.length, 0);
  assert.deepEqual(r.i, ['feta', 'leek']);
  assert.equal(r.id, 'rabc1234');
  assert.deepEqual(r.tags, ['Pie']);
});

test('two different pages are flagged, facing pages are not', () => {
  const at = (a, b) =>
    build(
      { recipes: [{ t: 'Hat soup', i: ['leek'], ...a }] },
      { recipes: [{ t: 'Hat soup', i: ['leek'], ...b }] },
    )[0];
  assert.deepEqual(at({ p: '12' }, { p: '90' }).look, ['Listed on pages 12 and 90']);
  assert.deepEqual(at({ p: '12', q: '13' }, { p: '13' }).look, []);
});

test('headings that only gave page numbers are added to the recipes on them', () => {
  const [r] = build({
    refs: { carrot: ['15'] },
    recipes: [{ t: 'Hat soup', p: '15', i: ['leek'] }],
  });
  assert.deepEqual(r.i, ['leek', 'carrot']);
});

test('a recipe whose book is gone is left out', () => {
  assert.equal(build({ book: 'missing', recipes: [{ t: 'Hat soup', p: '1', i: [] }] }).length, 0);
});

test('a new copy keeps the ID and tags, and a new recipe gets its own ID', () => {
  assert.deepEqual(identity({ id: 'rabc1234', tags: ['Pie'], t: 'x' }), {
    id: 'rabc1234',
    tags: ['Pie'],
  });
  assert.match(identity().id, /^r[0-9a-z]{7}$/);
  assert.equal(new Set(Array.from({ length: 2000 }, newRecipeId)).size, 2000);
});
