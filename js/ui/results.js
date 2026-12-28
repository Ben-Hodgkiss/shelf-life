// The results: what was asked for along the top, and the recipes that fit below.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { bookById, pageText } from '../lib/library.js';
import { findRecipes } from '../lib/search.js';
import { tagOf } from '../lib/tags.js';
import { $ } from './dom.js';
import { openRecipe } from './recipe-card.js';
import { draw, searching, show } from './views.js';

export const heart =
  '<svg class="heart" viewBox="0 0 24 24" role="img" aria-label="Favourite"><path d="M12 21C5 15.5 2.5 12 2.5 8.3A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.300C21.500 12 19 15.500 12 21z"/></svg>';

export function recipeRow({ r, h = [], near = [], with: sides }) {
  const b = bookById(r.book),
    uses = h.filter((c) => !near.includes(c));
  return `<button class="r" data-r="${esc(r.k)}"><i style="background:${esc(b.color)}"></i><span><strong>${esc(r.t)}</strong><span class="soft sm">${esc(b.full)}</span>${uses.length ? `<span class="sm uses">Uses ${esc(uses.join(', '))}</span>` : ''}${near.length ? `<span class="soft sm">Close match for ${esc(near.join(', '))}</span>` : ''}${sides ? `<span class="soft sm">With ${esc(sides.join(', ').toLowerCase())}</span>` : ''}</span><span class="pg">${r.fav ? heart : ''}${r.p ? `<small>p.</small>${esc(pageText(r))}` : r.full ? '<small>Saved in full</small>' : '<small>No page</small>'}</span></button>`;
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
    state.chips.map((c, i) => chip(`data-c="${i}"`, c, '')).join('') +
    state.choices.map((c, i) => chip(`data-t="${i}"`, tagOf(c), 'tag')).join('') +
    (state.pickedBook && bookById(state.pickedBook)
      ? chip('data-book', bookById(state.pickedBook).short, 'book')
      : '') +
    '<button data-view="choose" class="more">Filters</button>';
  if (!state.loaded) return;
  const all = findRecipes(),
    { chips } = state;
  if (all.length > 1)
    $('chips').innerHTML += '<button data-surprise class="more">Surprise me</button>';
  $('picks').hidden = !state.sample || !all.length || !(chips.length || state.choices.length);
  $('more').hidden = all.length <= state.limit;
  $('none').hidden = !!all.length;
  $('head').textContent = !all.length
    ? deadEnd()
    : chips.length
      ? ''
      : `${all.length.toLocaleString('en-GB')} ${all.length === 1 ? 'recipe' : 'recipes'}`;
  $('head').hidden = !$('head').textContent;
  let last = '',
    html = '';
  const kind = (x) => x.h.length + (x.near.length ? ' close' : '');
  for (const x of all.slice(0, state.limit)) {
    if (chips.length && kind(x) !== last) {
      last = kind(x);
      const n = all.filter((y) => kind(y) === last).length;
      html += `<h2>${esc(heading(n, x.h.length, chips, !!x.near.length))}</h2>`;
    }
    html += recipeRow(x);
  }
  $('res').innerHTML = html;
}

export function addIngredients(text) {
  for (const c of String(text)
    .split(/,|\band\b/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean))
    if (!state.chips.includes(c)) state.chips.push(c);
  state.limit = 40;
  $('out').textContent = '';
  if (state.chips.length) show('results');
}

$('find2').onsubmit = (e) => {
  e.preventDefault();
  addIngredients($('q2').value);
  $('q2').value = '';
};

$('chips').onclick = (e) => {
  const d = e.target.closest('button')?.dataset;
  if (!d || d.view || 'surprise' in d) return;
  if (d.c) state.chips.splice(+d.c, 1);
  if (d.t) state.choices = state.choices.filter((_, i) => i !== +d.t);
  if ('book' in d) state.pickedBook = '';
  state.limit = 40;
  $('out').textContent = '';
  if (searching()) draw();
  else show('home');
};

$('more').onclick = () => {
  state.limit += 40;
  draw();
};

document.addEventListener('click', (e) => {
  const k = e.target.closest('[data-r]')?.dataset.r;
  if (k) openRecipe(state.recipes.find((r) => r.k === k));
});
