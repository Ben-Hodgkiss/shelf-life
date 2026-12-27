// Manage books: anything needing a look, every book, and the way in to adding recipes.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import {
  MISSING_HEADING,
  NEEDS_LOOK,
  NO_INGREDIENTS,
  NO_PAGE,
  UNREADABLE,
  joinFlags,
} from '../lib/flags.js';
import { bookById, isWholeRecipes } from '../lib/library.js';
import { claudeErrors } from '../services/claude.js';
import { saveError, saveMark, settleFlag } from '../services/store.js';
import { batchesWithoutTags, tagBatches } from '../services/tagger.js';
import { $ } from './dom.js';
import { drawBookOptions, drawBookStatus, setMode } from './add.js';
import { openBookDialog } from './book-dialog.js';
import { pageChoices } from './page-choice.js';
import { openEditor } from './recipe-dialogs.js';
import { clearSearch, show } from './views.js';

const shortList = 8;

// What to do about a flag, shown in the Needs a look list
const flagHelp = [
  [NO_INGREDIENTS, 'Tap Fix and add what is in it, or leave it if the title says enough.'],
  [NO_PAGE, 'Tap Fix and add the page.'],
  [MISSING_HEADING, 'Check the recipe and tap Fix to add anything missing.'],
  [UNREADABLE, 'Tap Fix to fill in the words marked [?].'],
];

const flagActions = (r) =>
  `<div class="fx">${r.multi ? pageChoices(r.at, r.book, r.t, `data-pk="${esc(r.k)}"`) : `<span class="sm">${esc(flagHelp.find((h) => r.look.includes(h[0]))?.[1] || 'Check it against the book, then tap Fix to change it.')}</span><div class="c"><button data-e="${esc(r.k)}">Fix</button><button data-fine="${esc(r.k)}">It is fine as it is</button></div>`}</div>`;

function drawFixes() {
  const recipes = state.recipes.filter((r) => r.look.length),
    todo = state.books.filter((b) => b.todo),
    n = recipes.length + todo.length;
  $('look').hidden = !n;
  if (!n) state.fixesOpen = false;
  $('look-count').textContent = `${NEEDS_LOOK} (${n})`;
  $('look-open').textContent = state.fixesOpen ? 'Hide' : 'Show';
  $('look-open').setAttribute('aria-expanded', state.fixesOpen);
  $('fixes').hidden = !state.fixesOpen;
  $('fixes').innerHTML = !state.fixesOpen
    ? ''
    : todo
        .map(
          (b) =>
            `<div class="todo"><strong>${esc(b.full)}</strong><br>${esc(b.todo)}<div class="fx"><div class="c"><button data-go="${esc(b.id)}">See the book</button><button data-td="${esc(b.id)}">Done</button></div></div></div>`,
        )
        .join('') +
      recipes
        .map(
          (r) =>
            `<div class="todo"><strong>${esc(r.t)}</strong><br><span class="sm">${esc(bookById(r.book).full)}${r.p && !r.multi ? ', p.' + esc(r.p) : ''}</span><br><span class="nl">${esc(joinFlags(r.look))}</span>${flagActions(r)}</div>`,
        )
        .join('');
}

function bookRow(b, n) {
  const on = state.openBook === b.id,
    id = esc(b.id);
  return `<div class="bk"><i style="background:${esc(b.color)}"></i><span><strong>${esc(b.full)}</strong><span class="soft sm">${n} ${n === 1 ? 'recipe' : 'recipes'}${b.done ? '' : ', not finished'}</span></span><button data-open="${id}" aria-expanded="${on}" aria-label="${on ? 'Close' : 'Open'} ${esc(b.full)}">${on ? 'Close' : 'Open'}</button>${on ? `<div class="c">${b.todo ? `<p><span class="nl">To do: ${esc(b.todo)}</span></p>` : ''}<button data-go="${id}">See its recipes</button><button data-sc="${id}">${isWholeRecipes(b) ? 'Scan more recipes' : 'Scan more pages'}</button><button data-ab="${id}">Type a recipe in</button><button data-eb="${id}">Edit book</button></div>` : ''}</div>`;
}

function drawExtras() {
  const bare = batchesWithoutTags().flatMap((b) => b.recipes.filter((r) => r?.t && !r.tags)).length,
    hidden = state.recipes.filter((r) => r.hidden);
  $('untagged').hidden = !bare || !state.sample;
  $('untagged-count').textContent = `${bare} ${bare === 1 ? 'recipe has' : 'recipes have'} no tags`;
  $('hidden').hidden = !hidden.length;
  $('hidden').querySelector('summary').textContent = `Not for us (${hidden.length})`;
  $('hidden-list').innerHTML = hidden
    .map(
      (r) =>
        `<div class="bk"><i style="background:${esc(bookById(r.book).color)}"></i><span><strong>${esc(r.t)}</strong><span class="soft sm">${esc(bookById(r.book).full)}</span></span><button data-back="${esc(r.id)}" aria-label="Bring back ${esc(r.t)}">Bring back</button></div>`,
    )
    .join('');
}

export function drawManage() {
  drawFixes();
  drawExtras();
  $('add').hidden = !(
    state.scanOpen ||
    state.busy ||
    state.tray.length ||
    state.review.length ||
    state.indexPages.length
  );
  $('scan').setAttribute('aria-expanded', !$('add').hidden);
  const count = {};
  for (const r of state.recipes) count[r.book] = (count[r.book] || 0) + 1;
  const books = [...state.books].sort((a, b) => !!a.done - !!b.done || a.order - b.order),
    some = state.allBooks
      ? books
      : books.filter((b, i) => i < shortList || b.id === state.openBook);
  $('books').innerHTML = some.map((b) => bookRow(b, count[b.id] || 0)).join('');
  $('all-books').hidden = books.length <= shortList;
  $('all-books').textContent = state.allBooks ? 'Show fewer' : `See all ${books.length} books`;
  const done = state.books.filter((b) => b.done).length;
  $('pb').parentElement.hidden = done === state.books.length;
  $('pb').style.width = (state.books.length ? (done / state.books.length) * 100 : 0) + '%';
  $('pt').textContent =
    `${done} of ${state.books.length} finished, ${state.recipes.length.toLocaleString('en-GB')} recipes.`;
  drawBookStatus();
}

export function openScan(book) {
  if (book && (state.busy || (state.review.length && state.reviewBook !== book))) {
    $('st').textContent = state.busy
      ? 'Still reading. Wait for it to finish first.'
      : 'Save or discard the recipes below before starting another book.';
  } else if (book) {
    state.reopenedBook = book;
    drawBookOptions();
    $('bk').value = book;
    setMode(isWholeRecipes(bookById(book)));
  }
  state.scanOpen = true;
  drawManage();
  $('add').scrollIntoView();
}

$('scan').onclick = () => openScan();

$('look-open').onclick = () => {
  state.fixesOpen = !state.fixesOpen;
  drawFixes();
};

$('all-books').onclick = () => {
  state.allBooks = !state.allBooks;
  drawManage();
};

const seeBook = (id) => {
  clearSearch();
  state.pickedBook = id;
  show('results');
};

$('books').onclick = (e) => {
  const { open, go, ab, sc, eb } = e.target.closest('button')?.dataset || {};
  if (open) {
    state.openBook = state.openBook === open ? '' : open;
    drawManage();
    $('books')
      .querySelector(`[data-open="${CSS.escape(open)}"]`)
      ?.focus({ preventScroll: true });
  }
  if (go) seeBook(go);
  if (ab) openEditor(null, ab);
  if (sc) openScan(sc);
  if (eb && !state.busy) openBookDialog(bookById(eb));
};

$('fixes').onclick = async (e) => {
  const { e: edit, pk, pg, fine, td, go } = e.target.closest('button')?.dataset || {};
  if (go) seeBook(go);
  if (edit) openEditor(state.recipes.find((r) => r.k === edit));
  if (!(pk || fine || td) || !state.db) return;
  for (const x of $('fixes').querySelectorAll('button')) x.disabled = true;
  $('look-note').textContent = '';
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
  } catch (x) {
    $('look-note').textContent = saveError(x);
  }
  drawManage();
};

$('hidden-list').onclick = async (e) => {
  const id = e.target.closest('button')?.dataset.back;
  if (!id) return;
  const saved = saveMark(id, { hide: null });
  drawExtras();
  await saved.catch((x) => {
    $('look-note').textContent = saveError(x);
    drawExtras();
  });
};

$('tag-now').onclick = async () => {
  $('tag-now').disabled = true;
  $('untagged-note').textContent = 'Choosing tags. This can take a minute.';
  try {
    await tagBatches(batchesWithoutTags().map((b) => b.id));
    $('untagged-note').textContent = 'Without tags, filters may miss them.';
  } catch (x) {
    $('untagged-note').textContent = claudeErrors[x?.code] || 'That did not work. Try again.';
  }
  $('tag-now').disabled = false;
  drawExtras();
};
