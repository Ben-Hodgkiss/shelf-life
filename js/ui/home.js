// The home page: use something up, choose what you fancy, or take a book off the shelf.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { visibleRecipes } from '../lib/library.js';
import { quickPicks, suits, tagOf } from '../lib/tags.js';
import { $ } from './dom.js';
import { hintFor } from '../lib/hints.js';
import { shelfFrom } from '../lib/stamp.js';
import { drawStamp } from './stamp.js';
import { addIngredients, recipeRow } from './results.js';
import { show } from './views.js';

const fewFavourites = 5;
const turn = Math.floor(Math.random() * 1000);

// The books drop onto the shelf once, when the app opens
const dropTime = 2600;
let dropped = 0;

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
  drawStamp();
  $('ingredient-search').placeholder = hintFor(new Date(), state.settings.birthdays?.list, turn);
  const left = $('shelf').scrollLeft;
  if (state.loaded && state.books.length) dropped ||= Date.now();
  const falling = Date.now() - dropped < dropTime;
  $('shelf').innerHTML = !dropped
    ? ''
    : shelfFrom(state.books, new Date())
        .map((b, i) => {
          // Redrawing part way through carries on from the same moment
          const drop = falling ? `animation-delay:${i * 45 - (Date.now() - dropped)}ms;` : '';
          return `<button data-book="${esc(b.id)}" class="${b.light ? 'pale' : ''}${falling ? ' drop' : ''}" style="${drop}background:${esc(b.color)}" aria-label="${esc(b.full)}"><span>${esc(b.short)}</span></button>`;
        })
        .join('');
  $('shelf').scrollLeft = left;
  $('common-ingredients').innerHTML = commonIngredients()
    .map((x) => `<button data-ingredient="${esc(x)}">${esc(x)}</button>`)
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

$('search-form').onsubmit = (e) => {
  e.preventDefault();
  addIngredients($('ingredient-search').value);
  $('ingredient-search').value = '';
  $('ingredient-search').blur();
};

$('home').addEventListener('click', (e) => {
  const { book, ingredient, pick } = e.target.closest('button')?.dataset || {};
  if (ingredient) addIngredients(ingredient);
  if (book) state.pickedBook = book;
  if (pick) state.choices = [pick];
  if (book || pick) show('results');
});

// Coming back to the app another day brings the date up to date
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.view === 'home') drawHome();
});
