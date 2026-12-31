// The results: what was asked for along the top, and the recipes that fit below.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { bookById, pageText } from '../lib/library.js';
import { findRecipes } from '../lib/search.js';
import { eitherOr, tagOf } from '../lib/tags.js';
import { $ } from './dom.js';
import { openRecipe } from './recipe-card.js';
import { drawSideFilters } from './side-filters.js';
import { draw, searching, show } from './views.js';

export const heart =
  '<svg class="heart" viewBox="0 0 24 24" role="img" aria-label="Favourite"><path d="M12 21C5 15.5 2.5 12 2.5 8.3A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.300C21.500 12 19 15.500 12 21z"/></svg>';

export const bookmark =
  '<svg class="bookmark" viewBox="0 0 24 24" role="img" aria-label="On the shortlist"><path d="M6 3h12v18l-6-5-6 5z"/></svg>';

export function recipeRow({ r, h = [], near = [], with: sides }) {
  const b = bookById(r.book),
    uses = h.filter((c) => !near.includes(c));
  return `<button class="recipe-row" data-recipe="${esc(r.k)}"><i style="background:${esc(b.color)}"></i><span><strong>${esc(r.t)}</strong><span class="soft small">${esc(b.full)}</span>${uses.length ? `<span class="small uses">Uses ${esc(uses.join(', '))}</span>` : ''}${near.length ? `<span class="soft small">Close match for ${esc(near.join(', '))}</span>` : ''}${sides ? `<span class="soft small">With ${esc(sides.join(', ').toLowerCase())}</span>` : ''}</span><span class="page-number">${r.shortlisted ? bookmark : ''}${r.fav ? heart : ''}${r.p ? `<small>p.</small>${esc(pageText(r))}` : r.full ? '<small>Saved in full</small>' : '<small>No page</small>'}</span></button>`;
}

// "2 use leeks and feta", "9 use one of them", and apart from those, "4 use something close to leeks"
function heading(n, uses, chips, close) {
  const verb = n === 1 ? 'uses' : 'use';
  if (close && chips.length === 1) return `${n} ${verb} something close to ${chips[0]}`;
  if (close) return `${n} ${verb} ${uses === 1 ? 'something' : uses + ' things'} close`;
  if (uses === chips.length)
    return chips.length < 3 ? `${n} ${verb} ${chips.join(' and ')}` : `${n} ${verb} all ${uses}`;
  return `${n} ${verb} ${uses === 1 ? 'one' : uses} of them`;
}

// "3 match Curry and Soup", then "433 match one of them"
function choicesHeading(n, met, choices) {
  const verb = n === 1 ? 'matches' : 'match';
  if (met < choices.length) return `${n} ${verb} ${met === 1 ? 'one' : met} of them`;
  return `${n} ${verb} ${choices.length < 3 ? choices.map(tagOf).join(' and ') : 'all ' + met}`;
}

// What sets each recipe apart from the next lot down the list, and what to say above each lot
function groupsIn(all) {
  if (state.chips.length)
    return {
      kind: (x) => x.h.length + (x.near.length ? ' close' : ''),
      say: (n, x) => heading(n, x.h.length, state.chips, !!x.near.length),
    };
  const several = eitherOr(state.choices);
  if (new Set(all.map((x) => x.met)).size < 2) return null;
  return { kind: (x) => String(x.met), say: (n, x) => choicesHeading(n, x.met, several) };
}

function listOf(all, groups) {
  let last = '',
    html = '';
  for (const x of all.slice(0, state.limit)) {
    if (groups && groups.kind(x) !== last) {
      last = groups.kind(x);
      const n = all.filter((y) => groups.kind(y) === last).length;
      html += `<h2>${esc(groups.say(n, x))}</h2>`;
    }
    html += recipeRow(x);
  }
  return html;
}

// A different line for each search that finds nothing, the same one while that search is showing
const deadEnds = [
  () => 'Nothing matches. Beans on toast?',
  () => 'The cupboard is bare.',
  () => `${state.books.length} books, and not one of them can help.`,
  () => 'Not even Miguel Barclay could make this for £1.',
  () => 'One Pound Meals? No Found Meals.',
  () => 'That’s a takeaway, then.',
];
let line = Math.floor(Math.random() * deadEnds.length),
  lastDeadEnd = '';
function deadEnd() {
  const search = JSON.stringify([state.chips, state.choices, state.pickedBook]);
  if (search !== lastDeadEnd) line = (line + 1) % deadEnds.length;
  lastDeadEnd = search;
  return deadEnds[line]();
}

export function drawResults() {
  const chip = (attr, text, kind) =>
    `<button ${attr} class="${kind}" aria-label="Remove ${esc(text)}">${esc(text)} ×</button>`;
  $('chips').innerHTML =
    state.chips.map((c, i) => chip(`data-chip="${i}"`, c, '')).join('') +
    state.choices.map((c, i) => chip(`data-choice="${i}"`, tagOf(c), 'tag')).join('') +
    (state.pickedBook && bookById(state.pickedBook)
      ? chip('data-book', bookById(state.pickedBook).short, 'book')
      : '') +
    '<button data-view="home" class="link">Clear</button><button data-view="choose" class="more to-filters">Filters</button>';
  if (!state.loaded) return;
  const all = findRecipes(),
    { chips } = state,
    groups = groupsIn(all);
  if (all.length > 1)
    $('chips').innerHTML += '<button data-surprise class="more">Surprise me</button>';
  $('picks').hidden = !state.sample || !all.length || !(chips.length || state.choices.length);
  $('show-more').hidden = all.length <= state.limit;
  $('no-results-hint').hidden = !!all.length;
  $('results-heading').textContent = !all.length
    ? deadEnd()
    : groups
      ? ''
      : `${all.length.toLocaleString('en-GB')} ${all.length === 1 ? 'recipe' : 'recipes'}`;
  $('results-heading').hidden = !$('results-heading').textContent;
  $('result-list').innerHTML = listOf(all, groups);
  drawSideFilters();
}

export function addIngredients(text) {
  for (const c of String(text)
    .split(/,|\band\b/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean))
    if (!state.chips.includes(c)) state.chips.push(c);
  Object.assign(state, { limit: 40, resultsPlace: 0 });
  $('meal-ideas').textContent = '';
  if (state.chips.length) show('results');
}

$('search-more-form').onsubmit = (e) => {
  e.preventDefault();
  addIngredients($('ingredient-search-more').value);
  $('ingredient-search-more').value = '';
};

$('chips').onclick = (e) => {
  const tapped = e.target.closest('button')?.dataset;
  if (!tapped || tapped.view || 'surprise' in tapped) return;
  if (tapped.chip) state.chips.splice(+tapped.chip, 1);
  if (tapped.choice) state.choices = state.choices.filter((_, i) => i !== +tapped.choice);
  if ('book' in tapped) state.pickedBook = '';
  state.limit = 40;
  $('meal-ideas').textContent = '';
  if (searching()) draw();
  else show('home');
};

$('show-more').onclick = () => {
  state.limit += 40;
  draw();
};

document.addEventListener('click', (e) => {
  const key = e.target.closest('[data-recipe]')?.dataset.recipe;
  if (key) openRecipe(state.recipes.find((r) => r.k === key));
});
