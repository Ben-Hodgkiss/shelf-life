// Things worth a second look before scanned recipes are saved.
import { state } from '../lib/state.js';
import { titleKey, uniqueIngredients, words } from '../lib/text.js';
import { MISSING_HEADING, NO_INGREDIENTS, NO_PAGE, UNREADABLE, hasUnread } from '../lib/flags.js';
import { recipeKey } from '../lib/library.js';
import { scanLog } from '../services/scan-log.js';
import { joinHeadings } from './index-pages.js';

export function mergeFound() {
  state.review.sort((a, b) => words(b.t).length - words(a.t).length);
  const out = [];
  for (const r of state.review) {
    const w = words(r.t),
      o =
        !r.full &&
        r.p &&
        out.find(
          (x) =>
            !x.full &&
            ((x.p === r.p &&
              w.every((y) =>
                words(x.t).some(
                  (z) =>
                    z === y ||
                    (Math.min(z.length, y.length) > 3 && (z.startsWith(y) || y.startsWith(z))),
                ),
              )) ||
              (titleKey(x.t) === titleKey(r.t) && x.q && (x.q === r.p || x.p === r.q))),
        );
    if (o) {
      o.q = o.q || r.q;
      o.i.push(...r.i);
      o.al = [...(o.al || []), r.t, ...(r.al || [])];
      o.src = [...new Set([...(o.src || []), ...(r.src || [])])];
    } else out.push(r);
  }
  for (const r of out) r.i = uniqueIngredients(r.i);
  state.review = out.sort((a, b) => (parseInt(a.p) || 0) - (parseInt(b.p) || 0));
}

export let findings = {
  bags: new Map(),
  far: new Map(),
  saved: new Map(),
  old: new Map(),
  notes: [],
};

export function survey() {
  const bags = new Map(),
    far = new Map(),
    saved = new Map(),
    old = new Map(),
    notes = [];
  for (const r of state.review)
    if (!r.full) {
      const k = titleKey(r.t);
      bags.set(k, [...(bags.get(k) || []), r]);
    }
  for (const r of state.recipes)
    if (r.book === state.reviewBook) {
      saved.set(r.k, r.p);
      old.set(r.k, r);
    }
  const N = state.review.filter((r) => !r.full && +r.p).sort((a, b) => a.p - b.p),
    P = [
      ...new Set([...N.map((r) => +r.p), ...[...saved.values()].map(Number).filter(Boolean)]),
    ].sort((a, b) => a - b);
  if (N.length >= 20) {
    const ds = P.slice(1)
        .map((x, i) => x - P[i])
        .sort((a, b) => a - b),
      big = Math.max(16, 6 * (ds[ds.length >> 1] || 1));
    for (let i = 1; i < P.length; i++)
      if (P[i] - P[i - 1] >= big) {
        const over = N.filter((r) => +r.p >= P[i]),
          under = N.filter((r) => +r.p <= P[i - 1]);
        if (over.length <= 2 && P.length - i <= 2)
          for (const r of over)
            far.set(r, `Page ${r.p} is a long way past the others, which end at ${P[i - 1]}`);
        else if (under.length <= 2 && i <= 2)
          for (const r of under)
            far.set(r, `Page ${r.p} is a long way before the others, which start at ${P[i]}`);
        else
          notes.push(
            `No recipes between pages ${P[i - 1]} and ${P[i]}. That may just be how the index is.`,
          );
      }
  }
  findings = { bags, far, saved, old, notes };
}

// Every place a recipe was found with a different page: other rows in this scan, and what is already saved
function pagesListed(r) {
  if (r.full || !r.p || r.ps) return [];
  const g = (findings.bags.get(titleKey(r.t)) || []).filter((x) => x.p && !x.ps),
    at = [];
  for (const x of g) {
    const o = at.find((y) => y.p === x.p);
    if (o) {
      o.i.push(...x.i);
      o.rs.push(x);
    } else at.push({ p: x.p, i: [...x.i], rs: [x] });
  }
  const s = g.map((x) => findings.old.get(recipeKey(state.reviewBook, x.t))).find(Boolean);
  if (
    s?.p &&
    !s.ps?.includes(r.p) &&
    !g.some((x) => x.over || x.q === s.p) &&
    !at.some((o) => o.p === s.p || o.p === s.q)
  )
    at.push({ p: s.p, i: [...s.i], rs: [], saved: s });
  return at.length > 1 ? at : [];
}

export function settlePage(i, pg) {
  const r = state.review[i],
    at = pagesListed(r);
  if (!at.length) return;
  const on = at.find((o) => o.p === pg),
    all = at.flatMap((o) => o.rs),
    keep = on?.rs[0] || all[0],
    old = at.find((o) => o.saved)?.saved;
  for (const x of all)
    if (x !== keep) {
      keep.i.push(...x.i);
      keep.al = [...(keep.al || []), x.t, ...(x.al || [])];
      keep.src = [...new Set([...(keep.src || []), ...(x.src || [])])];
    }
  if (old) {
    keep.i.push(...old.i);
    keep.over = old.k;
  }
  keep.i = uniqueIngredients(keep.i);
  if (pg === 'both') {
    keep.ps = at.map((o) => o.p).sort((a, b) => a - b);
    keep.p = keep.ps[0];
  } else keep.p = pg;
  keep.ed = true;
  state.review = state.review.filter((x) => x === keep || !all.includes(x));
  joinHeadings();
  scanLog().recipes.pagesChosen = (state.log.recipes.pagesChosen || 0) + 1;
}

export function doubts(r) {
  if (r.ok) return [];
  const o = [],
    add = (m, f, k) => o.push({ m, f, k });
  if (r.full) {
    if (r.warn) add(r.warn, '', 'warn');
    if (hasUnread(r.full)) add(UNREADABLE, 'q', 'unread');
    if (!r.full.ing.length) add('No ingredients found', 'ing', 'noing');
    if (!r.full.steps.length) add('No method found', 'steps', 'nosteps');
    return o;
  }
  if (!r.p) add(NO_PAGE + ', so it may not be a real recipe', 'p', 'nopage');
  if (pagesListed(r).length) add('Listed on more than one page', 'p', 'twice');
  if (findings.far.has(r)) add(findings.far.get(r), 'p', 'far');
  if (r.gap) add(MISSING_HEADING, 'i', 'gap');
  if (!r.i.length) add(NO_INGREDIENTS, 'i', 'noing');
  return o;
}

// Nothing is checked or shown until every picture is read, as a page still being read would look like a missing one
// A clash is one thing to settle, however many rows it covers
export function needsChecking() {
  const seen = new Set(),
    o = [];
  state.review.forEach((r, i) => {
    if (seen.has(r)) return;
    const at = pagesListed(r);
    for (const x of at.flatMap((p) => p.rs)) seen.add(x);
    if (at.length || doubts(r).length) o.push([r, i, at]);
  });
  return { o, seen };
}
