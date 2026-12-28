import test from 'node:test';
import assert from 'node:assert/strict';
import { pickOne } from '../../js/lib/surprise.js';

const pool = Array.from({ length: 50 }, (_, i) => ({ k: 'r' + i }));

// The same "random" numbers every run, so the test never fails by bad luck
const steady = () => {
  let a = 7;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

test('every recipe has the same chance of coming up', () => {
  const random = steady(),
    n = {};
  for (let i = 0; i < 50000; i++) {
    const { k } = pickOne(pool, new Set(), random);
    n[k] = (n[k] || 0) + 1;
  }
  // Chi-squared, 49 degrees of freedom: a fair pick stays under 85.4 all but 1 time in 1,000
  const spread = pool.reduce((s, { k }) => s + ((n[k] || 0) - 1000) ** 2 / 1000, 0);
  assert.ok(spread < 85.4, 'spread was ' + spread);
});

test('nothing comes up twice until everything has come up once', () => {
  const seen = new Set(),
    first = pool.map(() => pickOne(pool, seen).k);
  assert.equal(new Set(first).size, pool.length);
  assert.notEqual(pickOne(pool, seen).k, first.at(-1));
});

test('one recipe, or none, is not a problem', () => {
  const seen = new Set();
  assert.equal(pickOne([pool[0]], seen).k, 'r0');
  assert.equal(pickOne([pool[0]], seen).k, 'r0');
  assert.equal(pickOne([], new Set()), undefined);
});
