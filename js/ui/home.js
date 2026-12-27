// The home page: use something up, choose what you fancy, or take a book off the shelf.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { visibleRecipes } from '../lib/library.js';
import { quickPicks, suits, tagOf } from '../lib/tags.js';
import { $ } from './dom.js';
import { addIngredients, recipeRow } from './results.js';
import { show } from './views.js';

const fewFavourites = 5;

// The ingredients the books use most, as a way in
function commonIngredients() {
  const n = {};
  for (const r of visibleRecipes())
    for (const x of new Set(r.i.map((y) => y.toLowerCase()))) n[x] = (n[x] || 0) + 1;
  return Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0])
    .filter((x) => x.length < 12)
    .slice(0, 4);
}

export function drawHome() {
  const recipes = visibleRecipes(),
    favourites = recipes.filter((r) => r.fav).sort((a, b) => b.fav.at - a.fav.at);
  const count = (n) => n.toLocaleString('en-GB');
  $('count').textContent = !state.loaded
    ? ''
    : recipes.length
      ? `${count(recipes.length)} recipes in ${state.books.length} books`
      : 'Your shelf is empty. Tap Manage books to add your first book.';
  // Just for fun: today's date, stamped like a yoghurt pot
  $('stamp-date').textContent = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
  const left = $('shelf').scrollLeft;
  $('shelf').innerHTML = state.books
    .map(
      (b) =>
        `<button data-b="${esc(b.id)}" class="${b.light ? 'lt' : ''}" style="background:${esc(b.color)}" aria-label="${esc(b.full)}"><span>${esc(b.short)}</span></button>`,
    )
    .join('');
  $('shelf').scrollLeft = left;
  $('try').innerHTML = commonIngredients()
    .map((x) => `<button data-q="${esc(x)}">${esc(x)}</button>`)
    .join('');
  $('quick').innerHTML = quickPicks
    .filter((c) => recipes.some((r) => suits(r, [c])))
    .map((c) => `<button data-pick="${esc(c)}">${esc(tagOf(c))}</button>`)
    .join('');
  $('favourites').hidden = !recipes.length;
  $('fav-list').innerHTML = favourites.length
    ? favourites
        .slice(0, fewFavourites)
        .map((r) => recipeRow({ r }))
        .join('')
    : '<p class="soft">Open a recipe and tap Favourite, and it will be kept here.</p>';
  $('fav-all').hidden = favourites.length <= fewFavourites;
  $('fav-all').textContent = `See all ${favourites.length} favourites`;
}

$('find').onsubmit = (e) => {
  e.preventDefault();
  addIngredients($('q').value);
  $('q').value = '';
  $('q').blur();
};

$('home').addEventListener('click', (e) => {
  const { b, q, pick } = e.target.closest('button')?.dataset || {};
  if (q) addIngredients(q);
  if (b) state.pickedBook = b;
  if (pick) state.choices = [pick];
  if (b || pick) show('results');
});
