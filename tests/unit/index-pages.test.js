import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../../js/lib/state.js';
import {
  alphabetNotes,
  inferPageNumbers,
  joinHeadings,
  missingPages,
  orderByLetter,
} from '../../js/scan/index-pages.js';

const page = (id, numbers, more = {}) => ({
  id,
  numbers,
  pagesInPicture: 1,
  group: 1,
  filmId: 'film',
  kind: 'index',
  first: [],
  last: '',
  from: '',
  to: '',
  titles: [],
  ...more,
});
const scan = (indexPages, review = []) =>
  Object.assign(state, {
    indexPages,
    review,
    reviewBook: 'pond',
    batches: [],
    recipes: [],
    pageOrder: null,
  });

test('gaps between pages are found', () => {
  assert.deepEqual(missingPages([page(1, [260]), page(2, [263])]).missing, [261, 262]);
  assert.deepEqual(missingPages([page(1, [260]), page(2, [290])]).jumps, [[260, 290]]);
});

test('an unnumbered page between two others is worked out', () => {
  scan([page(1, [260]), page(2, []), page(3, [262])]);
  inferPageNumbers();
  assert.deepEqual(state.indexPages[1].numbers, [261]);
});

test('a heading running over the page reaches the recipes on the next one, in any order', () => {
  const soup = { t: 'Trumpet soup', p: '5', i: [] };
  scan([page(1, [261], { first: ['Trumpet soup'] }), page(2, [260], { last: 'carrot' })], [soup]);
  joinHeadings();
  assert.deepEqual(soup.i, ['carrot']);
  joinHeadings();
  assert.deepEqual(soup.i, ['carrot'], 'joining twice adds nothing');
});

test('neighbouring pages that share recipes are not treated as the same page', () => {
  const titles = ['a', 'b', 'c', 'd', 'e'];
  const soup = { t: 'Trumpet soup', p: '5', i: [] };
  scan(
    [
      page(1, [260], { last: 'carrot', titles }),
      page(2, [261], { first: ['Trumpet soup'], titles }),
    ],
    [soup],
  );
  joinHeadings();
  assert.deepEqual(soup.i, ['carrot']);
});

test('if the page before was not read, the recipe is marked', () => {
  const soup = { t: 'Trumpet soup', p: '5', i: [] };
  scan([page(1, [250]), page(2, [261], { first: ['Trumpet soup'] })], [soup]);
  joinHeadings();
  assert.equal(soup.headingMissing, true);
});

test('pages without numbers are put in alphabetical order, or asked about', () => {
  const a = page(1, [], { from: 'apple', to: 'carrot' });
  const b = page(2, [], { from: 'date', to: 'yam' });
  scan([]);
  assert.deepEqual(orderByLetter([b, a]), { list: [a, b], how: 'sorted' });
  assert.equal(orderByLetter([a, { ...b, from: 'bean' }]).how, 'ask');
});

test('an index that stops early is pointed out', () => {
  const notes = alphabetNotes([page(1, [], { from: 'apple', to: 'leek' })]);
  assert.match(notes.join(), /stops at L/);
});
