// The Favourites page: all of them, newest first, and a quick way to see one kind.
import { esc } from '../lib/text.js';
import { favourites } from '../lib/marks.js';
import { tagGroups } from '../lib/tags.js';
import { $ } from './dom.js';
import { recipeRow } from './results.js';

// Below this there is little to narrow down
const enoughToSort = 6,
  mostKinds = 4;

let kind = '';

// The kinds of dish we have most of
function kindsOf(recipes) {
  const count = (tag) => recipes.filter((r) => r.shown.includes(tag)).length;
  return tagGroups.Dish.map((tag) => ({ tag, n: count(tag) }))
    .filter(({ n }) => n)
    .sort((a, b) => b.n - a.n)
    .slice(0, mostKinds)
    .map(({ tag }) => tag);
}

export const favouritesShown = () => favourites().filter((r) => !kind || r.shown.includes(kind));

export function drawFavourites() {
  const all = favourites(),
    kinds = all.length < enoughToSort ? [] : kindsOf(all);
  if (!kinds.includes(kind)) kind = '';
  const shown = favouritesShown();
  $('favourites-size').textContent =
    `${all.length} ${all.length === 1 ? 'recipe' : 'recipes'} you would make again.`;
  $('favourite-kinds').innerHTML = (kinds.length ? ['', ...kinds] : [])
    .map(
      (tag) =>
        `<button data-kind="${esc(tag)}" aria-pressed="${tag === kind}">${esc(tag || 'All')}</button>`,
    )
    .join('');
  $('favourites-surprise').hidden = shown.length < 2;
  $('fav-list').innerHTML = shown.length
    ? shown.map((r) => recipeRow({ r })).join('')
    : '<p class="soft">Open a recipe and tap Favourite, and it will be kept here.</p>';
}

$('favourite-kinds').onclick = (e) => {
  const picked = e.target.closest('button')?.dataset.kind;
  if (picked === undefined) return;
  kind = picked;
  drawFavourites();
  $('favourite-kinds')
    .querySelector(`[data-kind="${CSS.escape(kind)}"]`)
    ?.focus();
};
