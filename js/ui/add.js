// The "Add recipes from a book" panel: choosing the book, and whether it is an index or whole recipes.
import { state } from '../lib/state.js';
import { esc, pageSpan } from '../lib/text.js';
import { bookById, isWholeRecipes, reviewBookId, seriesOf } from '../lib/library.js';
import { saveError } from '../services/store.js';
import { missingPages, savedIndexPages } from '../scan/index-pages.js';
import { $ } from './dom.js';
import { drawTray } from './tray.js';
import { draw } from './views.js';

export function drawBookStatus() {
  const book = bookById($('scan-book').value);
  $('finish-book').textContent = !book
    ? ''
    : book.done
      ? 'Mark as not finished'
      : 'Mark this book as finished';
  const { missing } = missingPages(book && !state.review.length ? savedIndexPages(book.id) : []);
  $('missing-pages-note').hidden = !missing.length;
  $('missing-pages-note').textContent = missing.length
    ? `Index ${missing.length > 1 ? 'pages' : 'page'} ${pageSpan(missing)} still missing. Add a photo any time.`
    : '';
}

// Books in their series, to group the list. One that has no series to itself goes under Other books
function bySeries(books) {
  const groups = new Map();
  for (const book of books) {
    const series = seriesOf(book);
    groups.set(series, [...(groups.get(series) || []), book]);
  }
  const rest = [];
  for (const [series, some] of [...groups])
    if (!series || (some.length < 2 && !some[0].series)) {
      rest.push(...some);
      groups.delete(series);
    }
  if (rest.length) groups.set('Other books', rest);
  return [...groups];
}

function fillBookList(id, books, label) {
  const list = $(id),
    was = list.value;
  list.innerHTML = bySeries(books)
    .map(
      ([series, some]) =>
        `<optgroup label="${esc(series)}">${some.map((b) => `<option value="${esc(b.id)}">${esc(label(b))}</option>`).join('')}</optgroup>`,
    )
    .join('');
  if (was && [...list.options].some((option) => option.value === was)) list.value = was;
}

export function drawBookOptions() {
  const was = $('scan-book').value,
    count = {};
  for (const r of state.recipes) count[r.book] = (count[r.book] || 0) + 1;
  const name = (b) => (b.done ? '✓ ' : '') + b.full,
    toScan = state.books.filter(
      (b) => !b.done || b.id === state.reopenedBook || b.id === reviewBookId(),
    );
  fillBookList('scan-book', toScan, (b) => name(b) + (count[b.id] ? ` (${count[b.id]})` : ''));
  fillBookList('recipe-book', state.books, name);
  $('scan-book').hidden = $('scan-book-edit').hidden = !toScan.length;
  $('scan-book-note').textContent = finishedNote(toScan.length);
  const picked = bookById($('scan-book').value);
  if (!state.busy && !state.review.length && picked && picked.id !== was)
    setMode(isWholeRecipes(picked));
}

function finishedNote(left) {
  const finished = state.books.filter((b) => b.done).length;
  if (!left && state.books.length)
    return 'Every book is finished. To add more to one, open it under Your books.';
  return finished
    ? `${finished} finished ${finished === 1 ? 'book is' : 'books are'} hidden. To add more to one, open it under Your books.`
    : '';
}

$('scan-book').onchange = () => {
  const picked = $('scan-book').value;
  if (picked !== state.reopenedBook) {
    state.reopenedBook = '';
    drawBookOptions();
    $('scan-book').value = picked;
  }
  drawBookStatus();
  if (!state.busy) setMode(isWholeRecipes(bookById(picked)));
};

$('finish-book').onclick = async () => {
  const b = bookById($('scan-book').value);
  if (!b || !state.db) return;
  try {
    const was = b.done;
    await state.db.doc('books/' + b.id).update({ done: !was });
    state.reopenedBook = '';
    drawBookOptions();
    draw();
    $('scan-status').textContent = was
      ? `${b.full} is back in the list.`
      : `${b.full} is finished. Open it under Your books to add or change anything.`;
  } catch (x) {
    $('scan-status').textContent = saveError(x);
  }
};

export const setMode = (whole) => {
  state.wholeRecipes = whole;
  $('mode-index').setAttribute('aria-pressed', !whole);
  $('mode-whole').setAttribute('aria-pressed', whole);
  $('help-index').hidden = whole;
  $('help-whole').hidden = $('sides').hidden = !whole;
  drawTray();
};

$('mode-index').onclick = () => state.busy || setMode(false);

$('mode-whole').onclick = () => state.busy || setMode(true);

$('sides-per-recipe').onchange = () => drawTray();
