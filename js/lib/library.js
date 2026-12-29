// Books and recipes: turns what is stored into one clean list of recipes.
import { state } from './state.js';
import { pageSpan, phrase, words } from './text.js';
import { MISSING_HEADING, NO_INGREDIENTS, NO_PAGE, UNREADABLE, hasUnread } from './flags.js';
import { applyMarks } from './marks.js';
import { searchable } from './search.js';

export const recipeKey = (b, t) => b + '|' + words(t).join(' ');

export const bookById = (id) => state.books.find((b) => b.id === id);

// Everything except recipes marked as not for us
export const visibleRecipes = () => state.recipes.filter((r) => !r.hidden);

// eslint-disable-next-line complexity -- to be split up when quality levels are added
export function buildRecipes() {
  const m = new Map();
  for (const b of state.batches)
    for (const r of b.recipes || []) {
      if (!r || !r.t) continue;
      const k = recipeKey(b.book, r.t),
        o = m.get(k) || { k, book: b.book, t: String(r.t), p: '', i: [], at: [] };
      if (r.id && !o.id) o.id = r.id;
      if (Array.isArray(r.tags) && !o.tags) o.tags = r.tags;
      if (r.ps) o.ps = r.ps;
      if (r.p) {
        const place = o.at.find((x) => x.p === r.p);
        if (place) {
          place.i.push(...(r.i || []));
          place.q = place.q || r.q || '';
        } else o.at.push({ p: String(r.p), q: r.q || '', i: [...(r.i || [])] });
      }
      o.p = o.p || r.p || '';
      o.q = o.q || r.q || '';
      for (const x of r.i || [])
        if (!o.i.some((y) => words(y).join() === words(x).join())) o.i.push(String(x));
      if (r.full && !o.full) o.full = r.full;
      if (Array.isArray(r.look)) o.lk = [...(o.lk || []), ...r.look];
      if (r.warn) o.wn = r.warn;
      if (r.fix) o.fx = true;
      m.set(k, o);
    }
  state.recipes = [...m.values()].filter((r) => bookById(r.book));
  for (const r of state.recipes) {
    r.look = r.lk
      ? [...new Set(r.lk)]
      : [r.wn, r.full && hasUnread(r.full) && UNREADABLE, !r.p && !r.full && NO_PAGE].filter(
          Boolean,
        );
    if (r.fx) r.look = r.look.filter((x) => x !== MISSING_HEADING && x !== NO_INGREDIENTS);
    // Two facing pages are one place. Anything else is a clash, worked out from the pages themselves so it clears once one is chosen
    r.at = r.at.filter((x, i) => !r.at.some((y, j) => j < i && (y.q === x.p || x.q === y.p)));
    if (r.at.length > 1 || r.ps)
      r.look = r.look.filter((x) => !/^(Also listed on|Already saved with) page/.test(x));
    r.multi = r.at.length > 1 && !r.ps;
    if (r.multi) r.look.unshift('Listed on pages ' + pageSpan(r.at.map((x) => +x.p || x.p)));
    r.clr = !!r.lk && !r.look.length;
  }
  for (const b of state.batches)
    for (const [x, ps] of Object.entries(b.refs || {}))
      for (const r of state.recipes)
        if (
          r.book === b.book &&
          (ps.includes(r.p) || (r.q && ps.includes(r.q)) || r.ps?.some((p) => ps.includes(p))) &&
          !r.i.some((y) => words(y).join() === words(x).join())
        )
          r.i.push(x);
  for (const r of state.recipes) r.L = [searchable(r.t, true), ...r.i.map((x) => searchable(x))];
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
