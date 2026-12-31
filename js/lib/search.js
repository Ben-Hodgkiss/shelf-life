// Matching recipes to ingredients, and putting them in order.
import { state } from './state.js';
import { phrasesIn, stem, words } from './text.js';
import {
  byProducts,
  cutWords,
  fillerWords,
  mainNameOf,
  noMeat,
  notThese,
  searchPlan,
} from './foods.js';
import { visibleRecipes } from './library.js';
import { placeInShuffle } from './shuffle.js';
import { choicesMet, suits } from './tags.js';

export const searchable = (t, title) => {
  const w = words(t);
  return {
    w: new Set(w),
    g: phrasesIn(w),
    title,
    bare: w.filter((x) => !fillerWords.has(x) && !cutWords.has(x)).join(' '),
    full: w.join(' '),
  };
};

function matchPart(x, p) {
  const bar = (w) =>
    (notThese[w] || '').split(' ').some((y) => y && x.w.has(stem(y)) && !p.raw.includes(stem(y))) ||
    (!x.title && [...x.w].some((y) => byProducts.has(y) && !p.raw.includes(y)));
  const direct = (ws) => ws.length && ws.every((w) => x.w.has(w) && !bar(w));
  if (direct(p.raw) || (!x.title && p.main && mainNameOf(x.full) === p.main)) return 1;
  // "Cherry tomatoes" are not cherries, and vegetarian sausages are not pork
  const lookalike = (g) => {
    const ws = g.split(' ');
    return ws.some((w) =>
      (notThese[w] || '').split(' ').some((y) => {
        const s = y && stem(y);
        return s && x.w.has(s) && !ws.includes(s) && !p.raw.includes(s);
      }),
    );
  };
  const meatless = !x.title && [...x.w].some((w) => noMeat.has(w));
  if ((x.title || !bar(p.raw[0])) && !(meatless && !direct(p.core)))
    for (const g of x.g) if (g !== p.raw.join(' ') && p.wide.has(g) && !lookalike(g)) return 1;
  if (p.core.length < p.raw.length && direct(p.core)) return 0.5;
  return !x.title && (p.above.has(x.full) || p.above.has(x.bare)) ? 0.5 : 0;
}

export function matchScore(r, c) {
  const p = searchPlan(c);
  if (!p.raw.length) return 0;
  let b = 0;
  for (const x of r.L) {
    b = Math.max(b, matchPart(x, p));
    if (b === 1) break;
  }
  return b;
}

// A sauce or dressing on the same page as a dish is shown with the dish, not as a meal of its own
const isSide = (t) =>
  words(t).length < 5 &&
  !/ (with|in|on) /i.test(t) &&
  /(sauce|dressing|mayo|yogurt|yoghurt|slaw|croutons|compote|gravy|salsa)$/i.test(t.trim());

const spreadOf = (r) =>
  r.book +
  '|' +
  [r.p, r.q]
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b)[0];

const mainDishes = () => {
  const m = new Map();
  for (const r of visibleRecipes())
    if (r.p && !isSide(r.t) && !(m.get(spreadOf(r))?.i.length >= r.i.length)) m.set(spreadOf(r), r);
  return m;
};

function foldSides(out, x, i) {
  if (i === 0) foldSides.m = state.chips.length ? mainDishes() : null;
  const top = foldSides.m && x.r.p && isSide(x.r.t) && foldSides.m.get(spreadOf(x.r)),
    r = top || x.r,
    o = out.find((y) => y.r === r);
  if (o) {
    for (const c of x.h) if (!o.h.includes(c)) o.h.push(c);
    if (x !== o && top) (o.with ??= []).push(x.r.t);
    o.n = Math.max(o.n, x.n);
    o.near = o.near.filter((c) => !x.h.includes(c) || x.near.includes(c));
  } else out.push(top ? { ...x, r, with: [x.r.t] } : { ...x });
  return out;
}

// Recipes that use any of the ingredients chosen, best match first
export const matchRecipes = (recipes) =>
  recipes
    .map((r) => {
      let n = 0;
      const near = [];
      const h = state.chips.filter((c) => {
        const v = matchScore(r, c);
        n += v;
        if (v && v < 1) near.push(c);
        return v;
      });
      return { r, h, n, near };
    })
    .filter((x) => !state.chips.length || x.h.length);

const withChoicesMet = (x) => ({ ...x, met: choicesMet(x.r, state.choices) });

// One book is read in page order, as it may be open on the table. Otherwise every book gets its turn at the top
const inTurn = (a, b) =>
  state.pickedBook
    ? (parseInt(a.p) || 0) - (parseInt(b.p) || 0)
    : placeInShuffle(a.id) - placeInShuffle(b.id);

export const findRecipes = () =>
  matchRecipes(
    visibleRecipes().filter(
      (r) => (!state.pickedBook || r.book === state.pickedBook) && suits(r, state.choices),
    ),
  )
    .reduce(foldSides, [])
    .map(withChoicesMet)
    .sort(
      (a, b) =>
        b.h.length - a.h.length ||
        !!a.near.length - !!b.near.length ||
        b.met - a.met ||
        !!b.r.fav - !!a.r.fav ||
        inTurn(a.r, b.r),
    );
