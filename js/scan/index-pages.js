// Index pages: which were read, in what order, and what is missing.
import { state } from '../lib/state.js';
import { identity } from '../lib/identity.js';
import { phrase } from '../lib/text.js';
import { recipeKey } from '../lib/library.js';

export const savedIndexPages = (b) =>
  state.batches
    .filter((x) => x.book === b)
    .flatMap((x) => (x.idx || []).map((g, i) => ({ ...g, id: x.id + '-' + i, saved: true })));

export function missingPages(a) {
  const miss = [],
    jumps = [];
  for (const k of ['index', 'contents']) {
    const n = [
      ...new Set(
        a.filter((g) => (g.kind === 'contents') === (k === 'contents')).flatMap((g) => g.n),
      ),
    ].sort((x, y) => x - y);
    for (let i = 1; i < n.length; i++) {
      const d = n[i] - n[i - 1];
      if (d > 11) jumps.push([n[i - 1], n[i]]);
      else for (let x = n[i - 1] + 1; x < n[i]; x++) miss.push(x);
    }
  }
  return { miss: miss.sort((x, y) => x - y), jumps };
}

// A picture without a number, filmed between two that have them, can be worked out
export function inferPageNumbers() {
  state.indexPages.sort((a, b) => a.id - b.id);
  state.indexPages.forEach((g, i) => {
    if (g.n.length || g.set) return;
    const same = (x) =>
        x && x.fid && x.fid === g.fid && x.n.length && x.kind === g.kind ? x : null,
      p = same(state.indexPages[i - 1]),
      q = same(state.indexPages[i + 1]);
    let a = 0;
    if (p && q && q.n[0] - p.n[p.n.length - 1] - 1 === g.c) a = p.n[p.n.length - 1] + 1;
    else if (!i && q && q.n[0] > g.c) a = q.n[0] - g.c;
    if (a) {
      g.n = g.c > 1 ? [a, a + 1] : [a];
      g.inf = true;
    }
  });
  // Or by where it falls in the alphabet, if the gap is just the right size
  for (const g of state.indexPages) {
    if (g.n.length || g.set || g.kind === 'contents' || !g.from || !g.to) continue;
    const N = [...savedIndexPages(state.reviewBook), ...state.indexPages]
      .filter((x) => x.n.length && x.kind !== 'contents' && x.from && x.to)
      .sort((x, y) => x.n[0] - y.n[0]);
    for (let i = 1; i < N.length; i++) {
      const p = N[i - 1],
        q = N[i],
        a = p.n[p.n.length - 1] + 1;
      if (q.n[0] - a === g.c && phrase(p.to) <= phrase(g.from) && phrase(g.to) <= phrase(q.from)) {
        g.n = g.c > 1 ? [a, a + 1] : [a];
        g.inf = true;
        break;
      }
    }
  }
}

export function indexInOrder() {
  const a = [...savedIndexPages(state.reviewBook), ...state.indexPages],
    num = a.filter((g) => g.n.length);
  if (num.length)
    return num
      .map((g, i) => [g, i])
      .sort((x, y) => x[0].n[0] - y[0].n[0] || x[1] - y[1])
      .map((x) => x[0]);
  return orderByLetter(a).list;
}

// No page numbers: go by the alphabet, unless the pages overlap in a way that can't be right. Then keep the order they came in and ask
export function orderByLetter(a) {
  if (a.length < 2) return { list: a, how: 'one' };
  if (state.pageOrder && a.every((g) => state.pageOrder.includes(g.id)))
    return {
      list: [...a].sort((x, y) => state.pageOrder.indexOf(x.id) - state.pageOrder.indexOf(y.id)),
      how: 'hand',
    };
  if (a.some((g) => g.kind === 'contents' || !g.from || !g.to))
    return { list: a, how: new Set(a.map((g) => g.k)).size > 1 ? 'ask' : 'film' };
  const l = [...a].sort((x, y) =>
      phrase(x.from) < phrase(y.from)
        ? -1
        : phrase(x.from) > phrase(y.from)
          ? 1
          : phrase(x.to) < phrase(y.to)
            ? -1
            : 1,
    ),
    odd = l.some(
      (g, i) => phrase(g.from) > phrase(g.to) || (i && phrase(l[i - 1].to) > phrase(g.from)),
    );
  return odd
    ? { list: a, how: 'ask' }
    : { list: l, how: l.some((g, i) => g !== a[i]) ? 'sorted' : 'fine' };
}

// Headings run on from one page to the next, whatever order the pictures came in. Returns ingredients to add to recipes saved earlier
export function joinHeadings() {
  inferPageNumbers();
  for (const r of state.review) {
    if (r.add?.length) r.i = r.i.filter((x) => !r.add.includes(x));
    r.add = [];
    r.gap = false;
  }
  const a = indexInOrder(),
    more = [],
    find = (t) => {
      const k = phrase(t);
      return state.review.find(
        (r) => phrase(r.t) === k || (r.al || []).some((x) => phrase(x) === k),
      );
    },
    old = state.batches.some((b) => b.book === state.reviewBook && (b.recipes || []).length > 4),
    dup = (x, y) => {
      if (x.n.length || y.n.length)
        return x.n.length === y.n.length && x.n[0] === y.n[0] && x.id !== y.id;
      const n = x.ts?.filter((t) => y.ts?.includes(t)).length || 0;
      return n > 3 && n >= Math.min(x.ts.length, y.ts.length) * 0.9;
    };
  a.forEach((g, i) => {
    if (!g.first.length) return;
    let j = i - 1;
    while (j >= 0 && dup(a[j], g)) j--;
    let c = a[j];
    if (c && c.n.length && g.n.length && ![0, 1].includes(g.n[0] - c.n[c.n.length - 1])) c = null;
    if (c) {
      if (c.last)
        for (const t of g.first) {
          const r = g.saved ? null : find(t);
          if (r) {
            if (!r.i.some((x) => phrase(x) === phrase(c.last))) {
              r.i.push(c.last);
              r.add.push(c.last);
            }
          } else if (g.saved && !c.saved) {
            const o = state.recipes.find((x) => x.k === recipeKey(state.reviewBook, t));
            if (o) more.push({ ...identity(o), t: o.t, p: o.p, i: [c.last], fix: true });
          }
        }
    } else if (!g.saved && (i > 0 || old))
      for (const t of g.first) {
        const r = find(t);
        if (r) r.gap = true;
      }
  });
  for (const g of state.indexPages)
    if (!a.includes(g))
      for (const t of g.first) {
        const r = find(t);
        if (r) r.gap = true;
      }
  return more;
}

export function alphabetNotes(a) {
  if (!a.length || a.some((g) => g.kind === 'contents' || !g.from || !g.to)) return [];
  const l = (x) => phrase(x)[0] || '',
    f = a.map((g) => [l(g.from), l(g.to)]).filter((x) => /[a-z]/.test(x[0]) && /[a-z]/.test(x[1])),
    o = [];
  if (!f.length) return o;
  const lo = f.map((x) => x[0]).sort()[0],
    hi = f
      .map((x) => x[1])
      .sort()
      .pop(),
    up = (x) => x.toUpperCase();
  if (lo > 'c') o.push(`The index starts at ${up(lo)}, so the first page may be missing.`);
  if (hi < 't') o.push(`The index stops at ${up(hi)}, so the last page may be missing.`);
  if (!a.some((g) => g.n.length)) {
    f.sort();
    let e = f[0][1];
    for (const x of f.slice(1)) {
      if (x[0].charCodeAt(0) - e.charCodeAt(0) > 2)
        o.push(`Nothing between ${up(e)} and ${up(x[0])}, so a page may be missing.`);
      if (x[1] > e) e = x[1];
    }
  }
  return o;
}
