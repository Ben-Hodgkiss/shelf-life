// Recipes we have kept, on the home page: the shortlist and the favourites share one panel, to keep the page short.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { visibleRecipes } from '../lib/library.js';
import { shortlist, shortlistLimit } from '../lib/marks.js';
import { saveError, saveMark } from '../services/store.js';
import { $ } from './dom.js';
import { recipeRow } from './results.js';

// How many to show before asking, on either tab
const few = 5;

// Until someone picks a tab, the shortlist shows if there is anything on it
let picked = '',
  showAll = false,
  // what was just taken off, as [recipe ID, who and when], so it can be put back
  takenOff = [],
  problem = '';

const shortlistRow = (r) =>
  `<div class="kept-row">${recipeRow({ r })}<button data-done="${esc(r.id)}" aria-label="Done with ${esc(r.t)}">Done</button></div>`;

function drawShortlist(recipes) {
  $('shortlist-list').innerHTML = recipes.length
    ? (showAll ? recipes : recipes.slice(0, few)).map(shortlistRow).join('')
    : `<p class="soft">Open a recipe and tap Shortlist when you are planning what to cook. It holds up to ${shortlistLimit}.</p>`;
  $('shortlist-more').hidden = recipes.length <= few;
  $('shortlist-more').textContent = showAll ? 'Show fewer' : `Show all ${recipes.length}`;
  $('shortlist-clear').hidden = recipes.length < 2;
  const count = takenOff.length;
  $('shortlist-note').hidden = !count && !problem;
  $('shortlist-said').textContent =
    problem || `Took off ${count === 1 ? '1 recipe' : count + ' recipes'}.`;
  $('shortlist-undo').hidden = !!problem || !count;
}

function drawFavourites(recipes) {
  $('fav-list').innerHTML = recipes.length
    ? recipes
        .slice(0, few)
        .map((r) => recipeRow({ r }))
        .join('')
    : '<p class="soft">Open a recipe and tap Favourite, and it will be kept here.</p>';
  $('fav-all').hidden = recipes.length <= few;
  $('fav-all').textContent = `See all ${recipes.length} favourites`;
}

export function drawKept() {
  const recipes = visibleRecipes(),
    listed = shortlist(),
    favourites = recipes.filter((r) => r.fav).sort((a, b) => b.fav.at - a.fav.at),
    tab = picked || (listed.length ? 'shortlist' : 'favourites');
  $('kept').hidden = !recipes.length;
  for (const [name, list] of [
    ['shortlist', listed],
    ['favourites', favourites],
  ]) {
    $('kept-' + name).hidden = name !== tab;
    $('tab-' + name).setAttribute('aria-pressed', name === tab);
    $('count-' + name).textContent = list.length || '';
  }
  drawShortlist(listed);
  drawFavourites(favourites);
}

// Shows straight away, and goes back to how it was if it will not save
async function change(marks) {
  problem = '';
  const saving = marks.map(([id, shortlisted]) => saveMark(id, { shortlist: shortlisted }));
  drawKept();
  try {
    await Promise.all(saving);
  } catch (error) {
    takenOff = [];
    problem = saveError(error);
    drawKept();
  }
}

function takeOff(recipes) {
  picked = 'shortlist';
  takenOff = recipes.map((r) => [r.id, r.shortlisted]);
  change(recipes.map((r) => [r.id, null]));
}

$('shortlist-list').onclick = (e) => {
  const id = e.target.closest('button')?.dataset.done;
  if (id) takeOff(state.recipes.filter((r) => r.id === id));
};

$('shortlist-more').onclick = () => {
  showAll = !showAll;
  drawKept();
};

$('shortlist-clear').onclick = () => takeOff(shortlist());

$('shortlist-undo').onclick = () => {
  const back = takenOff;
  takenOff = [];
  change(back);
};

for (const name of ['shortlist', 'favourites'])
  $('tab-' + name).onclick = () => {
    picked = name;
    takenOff = [];
    problem = '';
    drawKept();
  };
