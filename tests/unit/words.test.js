import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, pageSpan, splitList, uniqueIngredients, words } from '../../js/lib/text.js';

test('words ignore case, accents and plurals', () => {
  assert.deepEqual(words('Sautéed Leeks'), words('sauteed leek'));
  assert.deepEqual(words('Tomatoes'), ['tomato']);
  assert.deepEqual(words('Berries'), ['berry']);
});

test('page numbers are written as ranges', () => {
  assert.equal(pageSpan([4]), '4');
  assert.equal(pageSpan([4, 5, 6, 9]), '4-6 and 9');
  assert.equal(pageSpan([]), '');
});

test('typed lists are split and tidied', () => {
  assert.deepEqual(splitList(' leek, feta ,, '), ['leek', 'feta']);
});

test('the same ingredient is only listed once', () => {
  assert.deepEqual(uniqueIngredients(['leek', 'Leeks', 'feta', 'feta cheese']).length, 2);
});

test('text from outside can never become markup', () => {
  assert.ok(!/[<>"']/.test(esc(`<img src=x onerror="alert('x')">`)));
  assert.equal(esc(null), '');
});
