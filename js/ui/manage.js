// Manage books: anything needing a look, every book, and the way in to adding recipes.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import {
  MISSING_HEADING,
  NEEDS_LOOK,
  NO_INGREDIENTS,
  NO_METHOD,
  NO_PAGE,
  UNREADABLE,
  joinFlags,
} from '../lib/flags.js';
import { bookById, isWholeRecipes, visibleRecipes } from '../lib/library.js';
import { saveError, saveMark, settleFlag } from '../services/store.js';
import { levels } from '../lib/quality.js';
import { HOW_MUCH } from '../lib/tags.js';
import { batchesWithoutTags, needsTags } from '../services/tagger.js';
import { $ } from './dom.js';
import { levelBar } from './level-bar.js';
import { drawBookOptions, drawBookStatus, setMode } from './add.js';
import { openBookDialog } from './book-dialog.js';
import { pageChoices } from './page-choice.js';
import { openEditor } from './recipe-dialogs.js';
import { tagEverything } from './tagging.js';
import { clearSearch, show } from './views.js';

const shortList = 8;

// What to do about a flag, shown in the Needs a look list
const flagHelp = [
  [NO_INGREDIENTS, 'Tap Fix and add what is in it, or leave it if the title says enough.'],
  [NO_PAGE, 'Tap Fix and add the page.'],
  [NO_METHOD, 'Tap Fix and add the method, or leave it if there is not one.'],
  [MISSING_HEADING, 'Check the recipe and tap Fix to add anything missing.'],
  [UNREADABLE, 'Tap Fix to fill in the words marked [?].'],
];

const flagActions = (r) =>
  `<div class="fix-options">${r.multi ? pageChoices(r.at, r.book, r.t, `data-settle="${esc(r.k)}"`) : `<span class="small">${esc(flagHelp.find((h) => r.look.includes(h[0]))?.[1] || 'Check it against the book, then tap Fix to change it.')}</span><div class="actions"><button data-edit="${esc(r.k)}">Fix</button><button data-fine="${esc(r.k)}">It is fine as it is</button></div>`}</div>`;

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
            `<div class="todo"><strong>${esc(b.full)}</strong><br>${esc(b.todo)}<div class="fix-options"><div class="actions"><button data-see-book="${esc(b.id)}">See the book</button><button data-todo-done="${esc(b.id)}">Done</button></div></div></div>`,
        )
        .join('') +
      recipes
        .map(
          (r) =>
            `<div class="todo"><strong>${esc(r.t)}</strong><br><span class="small">${esc(bookById(r.book).full)}${r.p && !r.multi ? ', p.' + esc(r.p) : ''}</span><br><span class="highlight">${esc(joinFlags(r.look))}</span>${flagActions(r)}</div>`,
        )
        .join('');
}

function bookRow(b, n) {
  const on = state.openBook === b.id,
    id = esc(b.id);
  return `<div class="book-row"><i style="background:${esc(b.color)}"></i><span><strong>${esc(b.full)}</strong><span class="soft small">${n} ${n === 1 ? 'recipe' : 'recipes'}${b.done ? '' : ', not finished'}</span></span><button data-open="${id}" aria-expanded="${on}" aria-label="${on ? 'Close' : 'Open'} ${esc(b.full)}">${on ? 'Close' : 'Open'}</button>${on ? `<div class="actions">${b.todo ? `<p><span class="highlight">To do: ${esc(b.todo)}</span></p>` : ''}<button data-see-book="${id}">See its recipes</button><button data-scan-more="${id}">${isWholeRecipes(b) ? 'Scan more recipes' : 'Scan more pages'}</button><button data-type-recipe="${id}">Type a recipe in</button><button data-edit-book="${id}">Edit book</button></div>` : ''}</div>`;
}

// How many recipes there are at each level, to tap for a list of them
function drawLevels() {
  const recipes = visibleRecipes();
  $('how-much').hidden = !recipes.length;
  $('levels').innerHTML = levels
    .map((level) => {
      const count = recipes.filter((r) => r.level === level).length;
      return `<button data-level="${esc(level)}"${count ? '' : ' disabled'}>${levelBar(level)}<b>${esc(level)}</b><span>${count.toLocaleString('en-GB')} ${count === 1 ? 'recipe' : 'recipes'}</span></button>`;
    })
    .join('');
}

function drawExtras() {
  const bare = batchesWithoutTags().flatMap((b) => b.recipes.filter(needsTags)).length,
    hidden = state.recipes.filter((r) => r.hidden);
  $('untagged').hidden = !bare || !state.sample;
  $('untagged-count').textContent = `${bare} ${bare === 1 ? 'recipe has' : 'recipes have'} no tags`;
  $('hidden').hidden = !hidden.length;
  $('hidden').querySelector('summary').textContent = `Not for us (${hidden.length})`;
  $('hidden-list').innerHTML = hidden
    .map(
      (r) =>
        `<div class="book-row"><i style="background:${esc(bookById(r.book).color)}"></i><span><strong>${esc(r.t)}</strong><span class="soft small">${esc(bookById(r.book).full)}</span></span><button data-back="${esc(r.id)}" aria-label="Bring back ${esc(r.t)}">Bring back</button></div>`,
    )
    .join('');
}

export function drawManage() {
  drawFixes();
  drawLevels();
  drawExtras();
  $('add-recipes').hidden = !(
    state.scanOpen ||
    state.busy ||
    state.tray.length ||
    state.review.length ||
    state.indexPages.length
  );
  $('scan').setAttribute('aria-expanded', !$('add-recipes').hidden);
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
  $('books-progress').parentElement.hidden = done === state.books.length;
  $('books-progress').style.width =
    (state.books.length ? (done / state.books.length) * 100 : 0) + '%';
  $('books-progress-text').textContent =
    `${done} of ${state.books.length} finished, ${state.recipes.length.toLocaleString('en-GB')} recipes.`;
  drawBookStatus();
}

export function openScan(book) {
  if (book && (state.busy || (state.review.length && state.reviewBook !== book))) {
    $('scan-status').textContent = state.busy
      ? 'Still reading. Wait for it to finish first.'
      : 'Save or discard the recipes below before starting another book.';
  } else if (book) {
    state.reopenedBook = book;
    drawBookOptions();
    $('scan-book').value = book;
    setMode(isWholeRecipes(bookById(book)));
  }
  state.scanOpen = true;
  drawManage();
  $('add-recipes').scrollIntoView();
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

$('levels').onclick = (e) => {
  const { level } = e.target.closest('button')?.dataset || {};
  if (!level) return;
  clearSearch();
  state.choices = [HOW_MUCH + ':' + level];
  show('results');
};

$('books').onclick = (e) => {
  const {
    open,
    seeBook: see,
    typeRecipe,
    scanMore,
    editBook,
  } = e.target.closest('button')?.dataset || {};
  if (open) {
    state.openBook = state.openBook === open ? '' : open;
    drawManage();
    $('books')
      .querySelector(`[data-open="${CSS.escape(open)}"]`)
      ?.focus({ preventScroll: true });
  }
  if (see) seeBook(see);
  if (typeRecipe) openEditor(null, typeRecipe);
  if (scanMore) openScan(scanMore);
  if (editBook && !state.busy) openBookDialog(bookById(editBook));
};

$('fixes').onclick = async (e) => {
  const {
    edit,
    settle,
    page,
    fine,
    todoDone,
    seeBook: see,
  } = e.target.closest('button')?.dataset || {};
  if (see) seeBook(see);
  if (edit) openEditor(state.recipes.find((r) => r.k === edit));
  if (!(settle || fine || todoDone) || !state.db) return;
  for (const x of $('fixes').querySelectorAll('button')) x.disabled = true;
  $('look-note').textContent = '';
  try {
    const r = state.recipes.find((x) => x.k === (settle || fine));
    if (todoDone) await state.db.doc('books/' + todoDone).update({ todo: '' });
    else if (r && fine) await settleFlag(r);
    else if (r) {
      const chosen = r.at.find((x) => x.p === page) || r.at[0];
      await settleFlag(
        r,
        page === 'both'
          ? { p: chosen.p, q: chosen.q, ps: r.at.map((x) => x.p) }
          : { p: chosen.p, q: chosen.q },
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
  await tagEverything();
  $('tag-now').disabled = false;
};
