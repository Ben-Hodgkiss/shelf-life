// The Shortlist page: what we are thinking of cooking.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { shortlist, shortlistLimit } from '../lib/marks.js';
import { saveError, saveMark } from '../services/store.js';
import { $ } from './dom.js';
import { drawMenu } from './menu.js';
import { recipeRow } from './results.js';

// What was just taken off, as [recipe ID, who and when], so it can be put back
let takenOff = [],
  problem = '';

const shortlistRow = (r) =>
  `<div class="kept-row">${recipeRow({ r })}<button data-done="${esc(r.id)}" aria-label="Done with ${esc(r.t)}">Done</button></div>`;

export function drawShortlist() {
  const recipes = shortlist(),
    count = takenOff.length;
  $('shortlist-size').textContent =
    `${recipes.length} of ${shortlistLimit}. What you are thinking of cooking.`;
  $('shortlist-list').innerHTML = recipes.length
    ? recipes.map(shortlistRow).join('')
    : '<p class="soft">Open a recipe and tap Shortlist when you are planning what to cook.</p>';
  $('shortlist-clear').hidden = recipes.length < 2;
  $('shortlist-note').hidden = !count && !problem;
  $('shortlist-said').textContent =
    problem || `Took off ${count === 1 ? '1 recipe' : count + ' recipes'}.`;
  $('shortlist-undo').hidden = !!problem || !count;
  drawMenu();
}

// Undo is only for what was just done, not for the next visit
export function forgetTakenOff() {
  takenOff = [];
  problem = '';
}

// Shows straight away, and goes back to how it was if it will not save
async function change(marks) {
  problem = '';
  const saving = marks.map(([id, shortlisted]) => saveMark(id, { shortlist: shortlisted }));
  drawShortlist();
  try {
    await Promise.all(saving);
  } catch (error) {
    takenOff = [];
    problem = saveError(error);
    drawShortlist();
  }
}

function takeOff(recipes) {
  takenOff = recipes.map((r) => [r.id, r.shortlisted]);
  change(recipes.map((r) => [r.id, null]));
}

$('shortlist-list').onclick = (e) => {
  const id = e.target.closest('button')?.dataset.done;
  if (id) takeOff(state.recipes.filter((r) => r.id === id));
};

$('shortlist-clear').onclick = () => takeOff(shortlist());

$('shortlist-undo').onclick = () => {
  const back = takenOff;
  takenOff = [];
  change(back);
};
