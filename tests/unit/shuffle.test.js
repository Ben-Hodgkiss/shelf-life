import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../../js/lib/state.js';
import { buildRecipes } from '../../js/lib/library.js';
import { findRecipes } from '../../js/lib/search.js';
import { shuffleAgain } from '../../js/lib/shuffle.js';

const names = ['pond', 'attic', 'moon', 'bus'];

const shelve = () => {
  state.books = names.map((id, order) => ({ id, full: id, short: id, order }));
  state.batches = names.map((book) => ({
    ...{ id: 'b-' + book, book },
    recipes: Array.from({ length: 12 }, (_, n) => ({
      ...{ id: `${book}${n}`, t: `Umbrella pot ${book} ${n}`, p: String(90 - n) },
      ...{ i: ['leek'], tags: [], look: [] },
    })),
  }));
  Object.assign(state, { marks: {}, chips: ['leek'], choices: [], pickedBook: '' });
  buildRecipes();
};
const order = () => findRecipes().map((x) => x.r.id);

test('every book gets a turn at the top', () => {
  shelve();
  const first = new Set();
  for (let n = 0; n < 200; n++) {
    shuffleAgain();
    first.add(findRecipes()[0].r.book);
  }
  assert.deepEqual([...first].sort(), [...names].sort());
});

test('the order holds still until the next shuffle, even when a favourite is added', () => {
  shelve();
  shuffleAgain();
  const before = order();
  assert.deepEqual(order(), before);
  state.marks = { [before[30]]: { fav: { by: 'me', at: 1 } } };
  buildRecipes();
  assert.deepEqual(order(), [before[30], ...before.filter((id) => id !== before[30])]);
  shuffleAgain();
  assert.notDeepEqual(order(), before);
});

test('one book on its own is in page order', () => {
  shelve();
  state.pickedBook = 'moon';
  const pages = findRecipes().map((x) => Number(x.r.p));
  assert.deepEqual(
    pages,
    [...pages].sort((a, b) => a - b),
  );
});
