// The search, the bookshelf and the results.
import { state } from '../lib/state.js';
import { esc, phrase } from '../lib/text.js';
import {
  MISSING_HEADING,
  NEEDS_LOOK,
  NO_INGREDIENTS,
  NO_PAGE,
  UNREADABLE,
  joinFlags,
} from '../lib/flags.js';
import { bookById, buildRecipes, isWholeRecipes, pageText, recipeKey } from '../lib/library.js';
import { filters, findRecipes, matchScore, searchable } from '../lib/search.js';
import { saveError, settleFlag } from '../services/store.js';
import { $ } from './dom.js';
import { drawBookOptions, drawBookStatus, setMode } from './add.js';
import { openBookDialog } from './book-dialog.js';
import { openEditor, openRecipe } from './recipe-dialogs.js';

document.getElementById('sd8').textContent = new Date().toLocaleDateString('en-GB', {
  day: 'numeric',
  month: 'short',
});

// Evidence for each page a recipe is listed on: what the index has it under there, and what else is on that page
function pageChoice(o, all, book, t, attr) {
  const n = (x) => new Set(x.i.map(phrase)).size,
    top = [...all].sort((a, b) => n(b) - n(a)),
    sure = n(top[0]) > 2 * n(top[1]) && n(top[0]) > 2,
    on = [
      ...state.review.filter(() => state.reviewBook === book),
      ...state.recipes.filter((r) => r.book === book),
    ]
      .filter((r) => r.p === o.p && recipeKey(book, r.t) !== recipeKey(book, t))
      .map((r) => r.t),
    l = [...new Set(o.i)];
  return `<button class="pk" ${attr} data-pg="${esc(o.p)}">Page ${esc(o.p)}${sure && o === top[0] ? ' <em>- most likely</em>' : ''}<span>${o.saved ? 'Saved already. ' : ''}${l.length ? `Listed under ${esc(l.slice(0, 5).join(', '))}${l.length > 5 ? ` and ${l.length - 5} more` : ''}.` : 'No ingredients listed with this page.'}${on.length ? ` Also on this page: ${esc([...new Set(on)].slice(0, 2).join(', '))}.` : ''}</span></button>`;
}

export const pageChoices = (all, book, t, attr) =>
  `<b>Which page is right?</b> <span class="sm">Check the book, then tap it. Its ingredients are kept either way.</span>${all.map((o) => pageChoice(o, all, book, t, attr)).join('')}<button class="pk" ${attr} data-pg="both">${all.length > 2 ? 'All' : 'Both'} are right</button>`;

// What to do about a flag, shown in the Needs a look list
const flagHelp = [
  [NO_INGREDIENTS, 'Tap Fix and add what is in it, or leave it if the title says enough.'],
  [NO_PAGE, 'Tap Fix and add the page.'],
  [MISSING_HEADING, 'Check the recipe and tap Fix to add anything missing.'],
  [UNREADABLE, 'Tap Fix to fill in the words marked [?].'],
];

const flagActions = (r) =>
  `<div class="fx">${r.multi ? pageChoices(r.at, r.book, r.t, `data-pk="${esc(r.k)}"`) : `<span class="sm">${esc(flagHelp.find((h) => r.look.includes(h[0]))?.[1] || 'Check it against the book, then tap Fix to change it.')}</span><div class="c"><button data-e="${esc(r.k)}">Fix</button><button data-fine="${esc(r.k)}">It is fine as it is</button></div>`}</div>`;

function recipeRow({ r, h, near, with: w }) {
  const b = bookById(r.book),
    ing = r.i
      .map((x) =>
        h.some((c) => matchScore({ L: [searchable(x)] }, c)) ? `<mark>${esc(x)}</mark>` : esc(x),
      )
      .join(', ');
  return `<div class="r"><i style="background:${esc(b.color)}"></i><div><strong>${esc(r.t)}</strong><span class="soft sm">${esc(b.full)}${ing ? ' - ' + ing : ''}${w ? '<br>With ' + esc(w.join(', ').toLowerCase()) : ''}${near.length ? '<br>Close match for ' + esc(near.join(', ')) : ''}</span>${r.look.length ? `<br><span class="nl">${esc(joinFlags(r.look))}</span>${state.filter === NEEDS_LOOK ? flagActions(r) : ''}` : ''}${r.full ? `<br><button class="vw" data-v="${esc(r.k)}">Open recipe</button>` : ''}</div><div class="pg">${r.p ? '<span class="sm soft" style="font-weight:400">p.</span>' + esc(pageText(r)) : r.full ? '' : '<span class="sm soft">no page</span>'}${state.filter === NEEDS_LOOK && r.look.length && !r.multi ? '' : `<button data-e="${esc(r.k)}" aria-label="Edit ${esc(r.t)}">Edit</button>`}</div></div>`;
}

export function drawHome() {
  const td = state.books.filter((b) => b.todo),
    nf = state.recipes.filter((r) => r.look.length).length + td.length;
  if (state.filter === NEEDS_LOOK && state.loaded && !nf) state.filter = 'Anything';
  $('chips').innerHTML = state.chips
    .map((c, i) => `<button data-c="${i}" aria-label="Remove ${esc(c)}">${esc(c)}</button>`)
    .join('');
  $('meth').innerHTML =
    Object.keys(filters)
      .map((m) => `<button data-m="${m}" aria-pressed="${m === state.filter}">${m}</button>`)
      .join('') +
    (nf
      ? `<button data-m="${NEEDS_LOOK}" aria-pressed="${state.filter === NEEDS_LOOK}">${NEEDS_LOOK} (${nf})</button>`
      : '');
  const n = {};
  for (const r of state.recipes)
    for (const x of new Set(r.i.map((y) => y.toLowerCase()))) n[x] = (n[x] || 0) + 1;
  const top = Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0])
    .filter((x) => x.length < 18 && !state.chips.includes(x))
    .slice(0, 6);
  $('quick').innerHTML = top.length
    ? '<span class="sm">Try</span>' +
      top.map((x) => `<button data-q="${esc(x)}">${esc(x)}</button>`).join('')
    : '';
  const all = findRecipes(),
    cnt = {};
  for (const x of all) cnt[x.r.book] = (cnt[x.r.book] || 0) + 1;
  const on = state.chips.length > 0 || state.filter !== 'Anything';
  const sl = $('shelf').scrollLeft;
  $('shelf').className = on || state.pickedBook ? 'on' : '';
  $('shelf').innerHTML = [...state.books]
    .sort((a, b) =>
      on ? (cnt[b.id] || 0) - (cnt[a.id] || 0) || a.order - b.order : a.order - b.order,
    )
    .map(
      (b) =>
        `<button data-b="${esc(b.id)}" class="${on && cnt[b.id] ? 'hit' : ''} ${b.light ? 'lt' : ''}" style="background:${esc(b.color)}" aria-pressed="${state.pickedBook === b.id}" title="${esc(b.full)}"><span>${esc(b.short)}</span>${on && cnt[b.id] ? `<b>${cnt[b.id]}</b>` : ''}</button>`,
    )
    .join('');
  $('shelf').scrollLeft = sl;
  const pb = state.pickedBook && bookById(state.pickedBook);
  $('bb').hidden = !pb;
  $('bb').innerHTML = pb
    ? `${pb.todo ? `<p><span class="nl">To do: ${esc(pb.todo)}</span></p>` : ''}<button data-ab="${esc(state.pickedBook)}">Add a recipe</button><button data-sc="${esc(state.pickedBook)}">${isWholeRecipes(pb) ? 'Scan more recipes' : 'Scan more pages'}</button><button data-eb="${esc(state.pickedBook)}">Edit book</button>`
    : '';
  const s = state.pickedBook ? all.filter((x) => x.r.book === state.pickedBook) : all,
    show = state.chips.length || state.pickedBook || state.filter !== 'Anything';
  $('ideas').hidden = !state.sample || !state.chips.length;
  $('more').hidden = !show || s.length <= state.limit;
  if (!state.loaded) return;
  const full = state.chips.filter(Boolean).length,
    best = s.filter((x) => x.h.length === full).length;
  if (!show) {
    $('head').textContent = state.recipes.length
      ? `${state.recipes.length} recipes ready to search`
      : 'Your shelf is ready to fill';
    $('sub').textContent = state.recipes.length
      ? 'Add an ingredient above, or tap a book to see what is in it.'
      : 'Add your first book below and its recipes become searchable here.';
    $('res').innerHTML = '';
  } else {
    $('head').textContent =
      state.filter === NEEDS_LOOK && !state.chips.length
        ? `${s.length + td.filter((b) => !state.pickedBook || b.id === state.pickedBook).length} to look at`
        : !s.length
          ? 'Nothing matches yet'
          : state.chips.length > 1
            ? best
              ? `${best} ${best === 1 ? 'recipe uses' : 'recipes use'} everything`
              : `${s.length} use some of it`
            : `${s.length} ${s.length === 1 ? 'recipe' : 'recipes'}`;
    $('sub').textContent =
      (state.pickedBook ? bookById(state.pickedBook).full + '. ' : '') +
      (!s.length && !(state.filter === NEEDS_LOOK && td.length)
        ? 'Try a simpler word, clear a filter, or add more books below.'
        : '');
    let last = -1,
      o =
        state.filter === NEEDS_LOOK && !state.chips.length
          ? td
              .filter((b) => !state.pickedBook || b.id === state.pickedBook)
              .map(
                (b) =>
                  `<div class="todo"><strong>${esc(b.full)}</strong><br>${esc(b.todo)}<div class="fx"><div class="c"><button data-go="${esc(b.id)}">See the book</button><button data-td="${esc(b.id)}">Done</button></div></div></div>`,
              )
              .join('')
          : '';
    for (const x of s.slice(0, state.limit)) {
      if (state.chips.length > 1 && x.h.length !== last) {
        last = x.h.length;
        o += `<h3>Uses ${last === full ? 'all ' + full : last + ' of ' + full}</h3>`;
      }
      o += recipeRow(x);
    }
    $('res').innerHTML = o;
  }
  const d = state.books.filter((b) => b.done).length;
  $('pb').style.width = (state.books.length ? (d / state.books.length) * 100 : 0) + '%';
  $('pt').textContent =
    `${d} of ${state.books.length} books finished, ${state.recipes.length} recipes so far. Unfinished books may hold a few starter recipes.`;
  drawBookStatus();
}

export const refresh = () => {
  buildRecipes();
  drawBookOptions();
  drawHome();
};

function addIngredient(s) {
  for (const c of String(s)
    .split(/,|\band\b/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean))
    if (!state.chips.includes(c)) state.chips.push(c);
  state.limit = 40;
  $('out').textContent = '';
  drawHome();
}

$('find').onsubmit = (e) => {
  e.preventDefault();
  addIngredient($('q').value);
  $('q').value = '';
  $('q').focus();
};

$('top').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.c) {
    state.chips.splice(+d.c, 1);
    $('out').textContent = '';
    drawHome();
  } else if (d.q) addIngredient(d.q);
  else if (d.b) {
    state.pickedBook = state.pickedBook === d.b ? '' : d.b;
    state.limit = 40;
    drawHome();
  }
};

$('meth').onclick = (e) => {
  const m = e.target.dataset.m;
  if (m) {
    state.filter = m;
    if (m === NEEDS_LOOK) state.pickedBook = '';
    state.limit = 40;
    drawHome();
  }
};

$('more').onclick = () => {
  state.limit += 40;
  drawHome();
};

$('bb').onclick = (e) => {
  const { ab, sc, eb } = e.target.dataset;
  if (ab) openEditor(null, ab);
  if (eb && !state.busy) openBookDialog(bookById(eb));
  if (sc) {
    if (state.busy || (state.review.length && state.reviewBook !== sc)) {
      $('st').textContent = state.busy
        ? 'Still reading. Wait for it to finish first.'
        : 'Save or discard the recipes below before starting another book.';
    } else {
      state.reopenedBook = sc;
      drawBookOptions();
      $('bk').value = sc;
      setMode(isWholeRecipes(bookById(sc)));
      drawBookStatus();
    }
    $('add').scrollIntoView();
  }
};

$('res').onclick = async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { e: k, v, pk, pg, fine, td } = b.dataset;
  if (b.dataset.go) {
    state.pickedBook = b.dataset.go;
    state.filter = 'Anything';
    state.limit = 40;
    drawHome();
    $('head').scrollIntoView();
    return;
  }
  if ((pk || fine || td) && state.db) {
    for (const x of $('res').querySelectorAll('button')) x.disabled = true;
    try {
      const r = state.recipes.find((r) => r.k === (pk || fine));
      if (td) await state.db.doc('books/' + td).update({ todo: '' });
      else if (r && fine) await settleFlag(r, { look: [] });
      else if (r) {
        const a = r.at.find((x) => x.p === pg) || r.at[0];
        await settleFlag(
          r,
          pg === 'both' ? { p: a.p, q: a.q, ps: r.at.map((x) => x.p) } : { p: a.p, q: a.q },
        );
      }
      drawHome();
    } catch (x) {
      drawHome();
      $('sub').textContent = saveError(x);
    }
    return;
  }
  if (k) openEditor(state.recipes.find((r) => r.k === k));
  if (v) openRecipe(state.recipes.find((r) => r.k === v));
};
