// Picking a recipe at random. Every recipe has the same chance, and none comes up again
// until all of them have.
import { state } from './state.js';
import { visibleRecipes } from './library.js';
import { findRecipes, matchScore } from './search.js';

const notAMeal = ['Sides', 'Sauce or dip', 'Drink'];

// With a search, only what it found. Without one, everything that could be a meal or a bake
export const surprisePool = () =>
  state.chips.length || state.choices.length || state.pickedBook
    ? findRecipes().map((x) => x.r)
    : visibleRecipes().filter((r) => !r.shown.some((t) => notAMeal.includes(t)));

// "seen" holds the keys of the recipes already shown, and is added to here
export function pickOne(pool, seen, random = Math.random) {
  let left = pool.filter((r) => !seen.has(r.k));
  if (!left.length) {
    // Been through them all, so start again, but not with the one on screen
    const last = [...seen].pop();
    seen.clear();
    left = pool.length > 1 ? pool.filter((r) => r.k !== last) : pool;
  }
  const r = left[Math.floor(random() * left.length)];
  if (r) seen.add(r.k);
  return r;
}

// Whether anything else on the shelf would use this ingredient up
export const usedElsewhere = (r, ingredient) =>
  visibleRecipes().some((x) => x !== r && matchScore(x, ingredient.toLowerCase()));
