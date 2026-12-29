import test from 'node:test';
import assert from 'node:assert/strict';
import { easter, shelfFrom, stampFor } from '../../js/lib/stamp.js';

const on = (y, m, d, birthdays) => stampFor(new Date(y, m - 1, d, 12), birthdays);
const words = (...when) => on(...when).words;

test('Easter moves with the year', () => {
  const dates = {
    2024: [3, 31],
    2025: [4, 20],
    2026: [4, 5],
    2027: [3, 28],
    2028: [4, 16],
    2038: [4, 25],
  };
  for (const [year, [month, day]] of Object.entries(dates)) {
    const e = easter(+year);
    assert.deepEqual([e.getMonth() + 1, e.getDate()], [month, day], year);
  }
});

test('Pancake Day and Easter weekend follow it', () => {
  assert.equal(words(2026, 2, 17), 'Flip by');
  assert.equal(words(2027, 2, 9), 'Flip by');
  assert.equal(words(2028, 2, 29), 'Flip by');
  assert.equal(words(2027, 2, 10), 'Best before');
  assert.equal(words(2027, 3, 26), 'Crack open by');
  assert.equal(words(2027, 3, 29), 'Crack open by');
  assert.equal(words(2027, 3, 30), 'Best before');
});

test('other days have their own words, and the date is today', () => {
  assert.deepEqual(on(2027, 1, 5), { words: 'Best before', date: '5 Jan' });
  assert.equal(words(2027, 1, 7), 'Fresh in');
  assert.equal(words(2027, 1, 3), 'Roast by');
  assert.equal(words(2027, 6, 24), 'Sun-ripened');
  assert.equal(words(2027, 10, 31), 'Haunted since');
  assert.equal(words(2027, 11, 5), 'Stand well back');
  assert.equal(words(2026, 12, 28), 'Leftovers by');
  assert.deepEqual(on(2027, 12, 24), { words: 'Do not open until', date: '25 Dec' });
});

test('a birthday beats everything else', () => {
  assert.equal(
    words(2027, 10, 31, [{ day: 31, month: 10, words: 'Robin: riper' }]),
    'Robin: riper',
  );
});

test('each series gets a turn at the front, stays together, and no book is lost', () => {
  const book = (id, series = '') => ({ id, series, full: id });
  const books = [
    book('pond 1', 'Pond'),
    book('pond 2', 'Pond'),
    book('attic 1', 'Attic'),
    book('attic 2', 'Attic'),
    book('penguins'),
    book('puddles'),
    // Added to the app long after the others in its series
    book('pond 3', 'Pond'),
  ];
  const first = new Set();
  for (let d = 0; d < 40; d++) {
    const shelf = shelfFrom(books, new Date(2027, 0, 1 + d)),
      ids = shelf.map((b) => b.id).join();
    first.add(shelf[0].id);
    assert.equal(new Set(shelf).size, books.length);
    assert.match(ids, /pond 1,pond 2,pond 3/);
    assert.match(ids, /attic 1,attic 2/);
  }
  assert.deepEqual([...first].sort(), ['attic 1', 'penguins', 'pond 1', 'puddles']);
  assert.deepEqual(shelfFrom([], new Date()), []);
});
