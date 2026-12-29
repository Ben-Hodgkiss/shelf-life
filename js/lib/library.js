// Books and recipes: turns what is stored into one clean list of recipes.
import { state } from './state.js';
import { pageSpan, phrase, words } from './text.js';
import { MISSING_HEADING, acceptedIn, mostOf, onlyFromScan, problemsLeft } from './flags.js';
import { applyMarks } from './marks.js';
import { setLevels } from './quality.js';
import { searchable } from './search.js';

export const recipeKey = (b, t) => b + '|' + words(t).join(' ');

export const bookById = (id) => state.books.find((b) => b.id === id);

// Everything except recipes marked as not for us
export const visibleRecipes = () => state.recipes.filter((r) => !r.hidden);

const sameFood = (a, b) => words(a).join() === words(b).join();

const addIngredient = (recipe, x) => {
  if (!recipe.i.some((y) => sameFood(x, y))) recipe.i.push(String(x));
};

// Each page a recipe has been listed on, with the ingredients given there
function addPlace(recipe, { p, q, i }) {
  if (!p) return;
  const place = recipe.at.find((x) => x.p === p);
  if (place) {
    place.i.push(...(i || []));
    place.q = place.q || q || '';
  } else recipe.at.push({ p: String(p), q: q || '', i: [...(i || [])] });
}

// Adds what one saved copy says about a recipe to what is already known. The first copy to say something wins
function addCopy(recipe, copy) {
  for (const field of ['id', 'full', 'added', 'completed'])
    if (copy[field] && !recipe[field]) recipe[field] = copy[field];
  if (Array.isArray(copy.tags) && !recipe.tags) recipe.tags = copy.tags;
  if (copy.ps) recipe.ps = copy.ps;
  addPlace(recipe, copy);
  recipe.p = recipe.p || copy.p || '';
  recipe.q = recipe.q || copy.q || '';
  for (const x of copy.i || []) addIngredient(recipe, x);
  // Only on scans from before reasons were kept in "look"
  const reasons = copy.look || [copy.warn].filter(Boolean);
  recipe.reasons.push(...onlyFromScan(reasons));
  recipe.accepted = mostOf(recipe.accepted, acceptedIn(copy));
  if (copy.fix) recipe.headingFound = true;
}

function joinCopies() {
  const byKey = new Map();
  for (const batch of state.batches)
    for (const copy of batch.recipes || []) {
      if (!copy?.t || !bookById(batch.book)) continue;
      const k = recipeKey(batch.book, copy.t);
      if (!byKey.has(k))
        byKey.set(k, {
          ...{ k, book: batch.book, t: String(copy.t), p: '', i: [], at: [] },
          ...{ reasons: [], accepted: {} },
        });
      addCopy(byKey.get(k), copy);
    }
  return [...byKey.values()];
}

// Ingredients whose index entry only gave page numbers go to every recipe on those pages
function addReferences(recipes) {
  for (const batch of state.batches)
    for (const [ingredient, pages] of Object.entries(batch.refs || {}))
      for (const r of recipes)
        if (
          r.book === batch.book &&
          [r.p, r.q, ...(r.ps || [])].some((page) => page && pages.includes(page))
        )
          addIngredient(r, ingredient);
}

// Why a recipe needs a look, worked out afresh each time so a reason goes once it is put right
function setReasons(r) {
  // Two facing pages are one place. Anything else is a clash
  r.at = r.at.filter((x, i) => !r.at.some((y, j) => j < i && (y.q === x.p || x.q === y.p)));
  r.multi = r.at.length > 1 && !r.ps;
  let reasons = r.reasons;
  if (r.headingFound) reasons = reasons.filter((x) => x !== MISSING_HEADING);
  if (r.at.length > 1 || r.ps)
    reasons = reasons.filter((x) => !/^(Also listed on|Already saved with) page/.test(x));
  r.look = [
    ...new Set([
      ...(r.multi ? ['Listed on pages ' + pageSpan(r.at.map((x) => +x.p || x.p))] : []),
      ...reasons,
      ...problemsLeft(r, r.accepted),
    ]),
  ];
}

export function buildRecipes() {
  const recipes = joinCopies();
  addReferences(recipes);
  for (const r of recipes) {
    setReasons(r);
    r.L = [searchable(r.t, true), ...r.i.map((x) => searchable(x))];
  }
  setLevels(recipes);
  state.recipes = recipes;
  applyMarks();
}

export const pageText = (r) => (r.ps ? r.ps.join(', ') : r.p);

export const reviewBookId = () => (state.review.length || state.busy ? state.reviewBook : '');

// Series: what the person typed, else worked out from the title
const knownSeries = [
  ['Pinch of Nom', /^pinch of nom/i],
  ['Bored of Lunch', /^bored of lunch/i],
  ['One Pound Meals', /one pound meals/i],
  ['Jamie Oliver', /^jamie oliver/i],
  ['Feed Your Family', /^feed your family/i],
  ['Hamlyn 200 Recipes', /^200 .*recipes/i],
];

export const guessSeries = (t) =>
  knownSeries.find((k) => k[1].test(t))?.[0] ||
  [...new Set(state.books.map((b) => b.series).filter(Boolean))].find((x) =>
    phrase(t).startsWith(phrase(x)),
  ) ||
  '';

export const seriesOf = (b) => b.series ?? guessSeries(b.full);

export const isHandwritten = (b) => b.hand ?? b.id !== 'gousto';

export const isWholeRecipes = (b) => b.whole ?? ['gousto', 'family'].includes(b.id);
