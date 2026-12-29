// Putting together what was read, and things worth a second look before scanned recipes are saved.
import { state } from '../lib/state.js';
import { phrase, titleKey, uniqueIngredients, words } from '../lib/text.js';
import {
  MISSING_HEADING,
  NO_INGREDIENTS,
  NO_METHOD,
  NO_PAGE,
  UNREADABLE,
  countUnread,
} from '../lib/flags.js';
import { recipeKey } from '../lib/library.js';
import { scanLog } from '../services/scan-log.js';
import { joinHeadings } from './index-pages.js';

const together = (a, b) => [...new Set([...(a || []), ...(b || [])])];

const sameTitle = (recipe, title) =>
  phrase(recipe.t) === phrase(title) ||
  (recipe.otherTitles || []).some((x) => phrase(x) === phrase(title));

// An index lists a recipe under each of its ingredients, so the same one is found many times
export function addFound(recipe) {
  const same = state.review
    .filter((r) => sameTitle(r, recipe.t))
    .find(
      (r) =>
        recipe.full ||
        !r.p ||
        !recipe.p ||
        r.p === recipe.p ||
        r.p === recipe.q ||
        r.q === recipe.p,
    );
  if (!same) {
    state.review.push(recipe);
    return;
  }
  same.p = same.p || recipe.p;
  same.full = same.full || recipe.full;
  same.pictureIds = together(same.pictureIds, recipe.pictureIds);
  for (const x of recipe.i) if (!same.i.includes(x)) same.i.push(x);
}

const sameWord = (a, b) =>
  a === b || (Math.min(a.length, b.length) > 3 && (a.startsWith(b) || b.startsWith(a)));

// "Barley bake" and "Aubergine, turnip and barley bake" on the same page, or one title on two facing pages
function sameRecipe(longer, shorter) {
  if (longer.full) return false;
  if (
    longer.p === shorter.p &&
    words(shorter.t).every((word) => words(longer.t).some((other) => sameWord(word, other)))
  )
    return true;
  return (
    titleKey(longer.t) === titleKey(shorter.t) &&
    !!longer.q &&
    (longer.q === shorter.p || longer.p === shorter.q)
  );
}

export function mergeFound() {
  state.review.sort((a, b) => words(b.t).length - words(a.t).length);
  const kept = [];
  for (const r of state.review) {
    const same = !r.full && r.p && kept.find((x) => sameRecipe(x, r));
    if (same) {
      same.q = same.q || r.q;
      absorb(same, r);
    } else kept.push(r);
  }
  for (const r of kept) r.i = uniqueIngredients(r.i);
  state.review = kept.sort((a, b) => (parseInt(a.p) || 0) - (parseInt(b.p) || 0));
}

function absorb(keep, other) {
  keep.i.push(...other.i);
  keep.otherTitles = [...(keep.otherTitles || []), other.t, ...(other.otherTitles || [])];
  keep.pictureIds = together(keep.pictureIds, other.pictureIds);
}

// What was noticed across the whole scan, worked out by survey()
export let findings = {
  // recipes in this scan, by the words of their title
  byTitle: new Map(),
  // recipes whose page is a long way from the rest, and what to say
  farPages: new Map(),
  // recipes already in this book, by key
  saved: new Map(),
  notes: [],
};

export function survey() {
  const byTitle = new Map();
  for (const r of state.review)
    if (!r.full) {
      const key = titleKey(r.t);
      byTitle.set(key, [...(byTitle.get(key) || []), r]);
    }
  const saved = new Map(
    state.recipes.filter((r) => r.book === state.reviewBook).map((r) => [r.k, r]),
  );
  findings = { byTitle, saved, ...pageGaps(saved) };
}

// A page number far from all the others is probably misread. A wide gap with plenty on both sides is only worth a note
function pageGaps(saved) {
  const farPages = new Map(),
    notes = [],
    numbered = state.review.filter((r) => !r.full && +r.p).sort((a, b) => a.p - b.p),
    savedPages = [...saved.values()].map((r) => Number(r.p)).filter(Boolean),
    pages = [...new Set([...numbered.map((r) => +r.p), ...savedPages])].sort((a, b) => a - b);
  if (numbered.length < 20) return { farPages, notes };
  const gaps = pages
      .slice(1)
      .map((page, i) => page - pages[i])
      .sort((a, b) => a - b),
    middleGap = gaps[gaps.length >> 1] || 1,
    wide = Math.max(16, 6 * middleGap);
  for (let i = 1; i < pages.length; i++) {
    const before = pages[i - 1],
      after = pages[i];
    if (after - before < wide) continue;
    const above = numbered.filter((r) => +r.p >= after),
      below = numbered.filter((r) => +r.p <= before);
    if (above.length <= 2 && pages.length - i <= 2)
      for (const r of above)
        farPages.set(r, `Page ${r.p} is a long way past the others, which end at ${before}`);
    else if (below.length <= 2 && i <= 2)
      for (const r of below)
        farPages.set(r, `Page ${r.p} is a long way before the others, which start at ${after}`);
    else
      notes.push(
        `No recipes between pages ${before} and ${after}. That may just be how the index is.`,
      );
  }
  return { farPages, notes };
}

// Every place a recipe was found with a different page: other rows in this scan, and what is already saved
function pagesListed(recipe) {
  if (recipe.full || !recipe.p || recipe.ps) return [];
  const rows = (findings.byTitle.get(titleKey(recipe.t)) || []).filter((r) => r.p && !r.ps),
    places = [];
  for (const r of rows) {
    const place = places.find((x) => x.p === r.p);
    if (place) {
      place.i.push(...r.i);
      place.rows.push(r);
    } else places.push({ p: r.p, i: [...r.i], rows: [r] });
  }
  const saved = rows.map((r) => findings.saved.get(recipeKey(state.reviewBook, r.t))).find(Boolean);
  if (
    saved?.p &&
    !saved.ps?.includes(recipe.p) &&
    !rows.some((r) => r.replaces || r.q === saved.p) &&
    !places.some((x) => x.p === saved.p || x.p === saved.q)
  )
    places.push({ p: saved.p, i: [...saved.i], rows: [], saved });
  return places.length > 1 ? places : [];
}

// Someone has said which page is right. "both" means it really is on each of them
export function settlePage(index, page) {
  const places = pagesListed(state.review[index]);
  if (!places.length) return;
  const rows = places.flatMap((place) => place.rows),
    keep = places.find((place) => place.p === page)?.rows[0] || rows[0],
    saved = places.find((place) => place.saved)?.saved;
  for (const r of rows) if (r !== keep) absorb(keep, r);
  if (saved) {
    keep.i.push(...saved.i);
    keep.replaces = saved.k;
  }
  keep.i = uniqueIngredients(keep.i);
  if (page === 'both') {
    keep.ps = places.map((place) => place.p).sort((a, b) => a - b);
    keep.p = keep.ps[0];
  } else keep.p = page;
  keep.edited = true;
  state.review = state.review.filter((r) => r === keep || !rows.includes(r));
  joinHeadings();
  scanLog().recipes.pagesChosen = (state.log.recipes.pagesChosen || 0) + 1;
}

export const ON_TWO_PAGES = 'Listed on more than one page';

// Reasons to check a recipe: what to say, which box it is about, and its name in the scan log
export function doubts(recipe) {
  if (recipe.accepted) return [];
  const list = [],
    add = (message, field, kind) => list.push({ message, field, kind });
  if (recipe.full) {
    if (recipe.warn) add(recipe.warn, '', 'warn');
    if (countUnread(recipe.full)) add(UNREADABLE, '', 'unread');
    if (!recipe.full.ing.length) add(NO_INGREDIENTS, 'ing', 'noing');
    if (!recipe.full.steps.length) add(NO_METHOD, 'steps', 'nosteps');
    return list;
  }
  if (!recipe.p) add(NO_PAGE + ', so it may not be a real recipe', 'p', 'nopage');
  if (pagesListed(recipe).length) add(ON_TWO_PAGES, 'p', 'twice');
  if (findings.farPages.has(recipe)) add(findings.farPages.get(recipe), 'p', 'far');
  if (recipe.headingMissing) add(MISSING_HEADING, 'i', 'gap');
  if (!recipe.i.length) add(NO_INGREDIENTS, 'i', 'noing');
  return list;
}

// Nothing is checked or shown until every picture is read, as a page still being read would look like a missing one
// A clash is one thing to settle, however many rows it covers
export function sortReview() {
  const inClash = new Set(),
    toCheck = [],
    fine = [];
  state.review.forEach((recipe, index) => {
    if (inClash.has(recipe)) return;
    const places = pagesListed(recipe);
    for (const r of places.flatMap((place) => place.rows)) inClash.add(r);
    if (places.length || doubts(recipe).length) toCheck.push({ recipe, index, places });
    else fine.push({ recipe, index });
  });
  return { toCheck, fine };
}
