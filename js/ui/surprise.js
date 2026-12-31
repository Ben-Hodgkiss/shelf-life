// "Surprise me": opens a recipe at random, and another each time it is asked.
import { pickOne, surprisePool } from '../lib/surprise.js';
import { $ } from './dom.js';
import { favouritesShown } from './favourites-page.js';
import { openRecipe } from './recipe-card.js';

const seen = new Set();
// Where to pick from. "Another" on the card carries on with the same one
let poolFrom = surprisePool;

function surprise() {
  const pool = poolFrom();
  openRecipe(pickOne(pool, seen), pool.length > 1);
  $('recipe-card').classList.remove('dealt');
  void $('recipe-card').offsetWidth; // starts the animation again
  $('recipe-card').classList.add('dealt');
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-surprise]');
  if (!button) return;
  if (!button.closest('#recipe-card'))
    poolFrom = button.dataset.surprise === 'favourites' ? favouritesShown : surprisePool;
  surprise();
});
