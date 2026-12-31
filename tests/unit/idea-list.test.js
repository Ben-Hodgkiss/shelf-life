import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../../js/lib/state.js';
import { ideaList, mostSent } from '../../js/lib/idea-list.js';

state.books = [
  { id: 'pond', full: 'The Pond Street Cookbook' },
  { id: 'bus', full: 'Soups for the Night Bus' },
];

const found = (t, more = {}) => ({
  r: { t, book: 'pond', i: [], shown: ['Curry'], ...more },
  ...{ n: 0, met: 0 },
});
const crowd = (count) => Array.from({ length: count }, (_, n) => found(`Umbrella curry ${n}`));
const titles = (list) => list.map((r) => r.t);

test('a recipe at the very back is sent, and first, if it fits what they typed', () => {
  const squash = found('Lantern squash', { shown: ['Curry', 'Soup'] });
  assert.equal(titles(ideaList([...crowd(400), squash], 'soupy curries'))[0], 'Lantern squash');
});

test('words can match the title, an ingredient or the book', () => {
  const all = [
    ...crowd(300),
    found('Cheesy boats'),
    found('Tall boats', { i: ['cheese'] }),
    found('Small boats', { book: 'bus' }),
  ];
  assert.deepEqual(titles(ideaList(all, 'something cheesy')).slice(0, 2).sort(), [
    'Cheesy boats',
    'Tall boats',
  ]);
  assert.equal(titles(ideaList(all, 'soup'))[0], 'Small boats');
});

test('everything goes when there is room, and no more than the most when there is not', () => {
  assert.equal(ideaList(crowd(mostSent), '').length, mostSent);
  assert.equal(ideaList(crowd(mostSent + 60), '').length, mostSent);
});

test('who is left out changes each time', () => {
  const all = crowd(mostSent * 2),
    seen = new Set(Array.from({ length: 20 }, () => titles(ideaList(all, ''))).flat());
  assert.equal(seen.size, all.length);
});

test('the best matches for the ingredients picked still go first', () => {
  const best = { ...found('Uses the lot'), n: 3 };
  assert.equal(titles(ideaList([...crowd(300), best], ''))[0], 'Uses the lot');
});
