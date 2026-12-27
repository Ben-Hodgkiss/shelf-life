import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadFoods } from '../../js/lib/foods.js';
import { birthdayHint, everyday, hintFor, special } from '../../js/lib/hints.js';
import { matchScore, searchable } from '../../js/lib/search.js';

loadFoods(JSON.parse(readFileSync(new URL('../../words.json', import.meta.url))));

const on = (m, d, turn = 0, birthdays) => hintFor(new Date(2027, m - 1, d, 12), birthdays, turn);

test('special days have their own hint', () => {
  assert.equal(on(2, 9), special.pancakes);
  assert.equal(on(3, 28), special.easter);
  assert.equal(on(10, 31), special.halloween);
  assert.equal(on(12, 28), special.leftovers);
});

test('Sundays, Thursdays and other days take turns', () => {
  for (const [m, d] of [
    [1, 3],
    [1, 7],
    [1, 5],
  ]) {
    const seen = new Set(everyday.map((_, turn) => on(m, d, turn)));
    assert.deepEqual([...seen], everyday);
  }
});

test('birthdays win, with their own hint if they have one', () => {
  assert.equal(on(10, 31, 0, [{ day: 31, month: 10 }]), birthdayHint);
  assert.equal(on(10, 31, 0, [{ day: 31, month: 10, hint: 'Jelly' }]), 'Jelly');
});

test('every hint finds the food in it, and fits the box on a phone', () => {
  const foods = ['spinach', 'leek', 'carrot', 'mushrooms', 'pesto', 'ham', 'peppers', 'courgettes'];
  const specialFoods = [
    'lemon',
    'chocolate',
    'strawberries',
    'pumpkin',
    'sausages',
    'carrots',
    'sprouts',
    'turkey',
  ];
  const pairs = [
    ...everyday.map((h, i) => [h, foods[i]]),
    ...Object.values(special).map((h, i) => [h, specialFoods[i]]),
    [birthdayHint, 'cake'],
  ];
  for (const [hint, food] of pairs) {
    assert.equal(matchScore({ L: [searchable(food)] }, hint.toLowerCase()), 1, hint);
    assert.ok(hint.length <= 22, hint);
  }
});
