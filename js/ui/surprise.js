// "Surprise me": opens a recipe at random, and another each time it is asked.
import { pickOne, surprisePool } from '../lib/surprise.js';
import { $ } from './dom.js';
import { openRecipe } from './recipe-card.js';

const seen = new Set();

function surprise() {
  const pool = surprisePool();
  openRecipe(pickOne(pool, seen), pool.length > 1);
  $('recipe-card').classList.remove('dealt');
  void $('recipe-card').offsetWidth; // starts the animation again
  $('recipe-card').classList.add('dealt');
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-surprise]')) surprise();
});
