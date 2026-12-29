import test from 'node:test';
import assert from 'node:assert/strict';
import { indexPageFrom, pageReferences, recipesFrom } from '../../js/scan/replies.js';

const picture = { id: 4, group: 1 };
const numbers = (pages) => indexPageFrom({ pages }, picture).numbers;

test('an index row becomes a recipe', () => {
  const [recipe] = recipesFrom({ recipes: [['Trumpet soup', 12, ['leek'], '13']] }, false, [4]);
  assert.deepEqual(recipe, { t: 'Trumpet soup', p: '12', i: ['leek'], q: '13', pictureIds: [4] });
});

test('a recipe card is copied out in full', () => {
  const [recipe] = recipesFrom(
    [{ title: 'Puddle cake', key: ['egg'], ingredients: ['3 eggs'], steps: ['Stir'] }],
    true,
    [4, 5],
  );
  assert.deepEqual(recipe.i, ['egg']);
  assert.deepEqual(recipe.full.ing, ['3 eggs']);
  assert.equal(recipe.full.tip, '');
});

test('if one of two facing page numbers cannot be read, it is worked out', () => {
  assert.deepEqual(numbers(['260', '']), [260, 261]);
  assert.deepEqual(numbers(['', '261']), [260, 261]);
  assert.deepEqual(numbers(['']), []);
});

test('ingredients that only list pages keep them', () => {
  assert.deepEqual(pageReferences({ refs: [['leek', ['8', '22']], 'odd'] }), [
    ['leek', ['8', '22']],
  ]);
});

test('a reply of the wrong shape gives nothing, and no error', () => {
  for (const reply of [null, 'text', 7, [], {}, { recipes: 'none', pages: 3, refs: {} }]) {
    assert.deepEqual(recipesFrom(reply, false, [4]), []);
    assert.deepEqual(recipesFrom(reply, true, [4]), []);
    assert.deepEqual(pageReferences(reply), []);
    assert.deepEqual(indexPageFrom(reply, picture).numbers, []);
  }
  assert.deepEqual(recipesFrom({ recipes: [null, 'x', [], ['']] }, false, [4]), []);
});
