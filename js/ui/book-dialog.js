// Adding or editing a book.
import { state } from '../lib/state.js';
import { esc, phrase } from '../lib/text.js';
import { bookById, guessSeries, isHandwritten, isWholeRecipes, seriesOf } from '../lib/library.js';
import { saveError } from '../services/store.js';
import { $ } from './dom.js';
import { draw } from './views.js';
import { drawBookOptions, drawBookStatus, setMode } from './add.js';

const colours =
  '#c4175c #e8472f #e8731c #fbbd13 #f3d521 #0b6a45 #25a383 #1f7568 #5fa9b8 #2450b0 #4b5796 #35354d'.split(
    ' ',
  );

const themes =
  'General, Air fryer, Slow cooker, Quick, One-pot, Vegetarian, Vegan, Budget, Slimming, Meal prep, Baking'.split(
    ', ',
  );

let colour = colours[0],
  editingBook = null;

const say = (text) => ($('book-error').textContent = text);

const isPale = (hex) => {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 140;
};

const drawColours = () =>
  ($('book-colours').innerHTML = [...new Set([...colours, colour])]
    .map(
      (c) =>
        `<button type="button" data-colour="${esc(c)}" style="background:${esc(c)}" aria-pressed="${c === colour}" aria-label="Colour ${esc(c)}"></button>`,
    )
    .join(''));

export function openBookDialog(book) {
  editingBook = book || null;
  $('book-heading').textContent = book ? 'Edit book' : 'Add a new book';
  $('book-title').value = book?.full || '';
  $('book-spine-name').value = book?.short || '';
  $('book-series').value = book ? seriesOf(book) : '';
  $('book-todo').value = book?.todo || '';
  $('series-ideas').innerHTML = [...new Set(state.books.map(seriesOf).filter(Boolean))]
    .map((series) => `<option value="${esc(series)}">`)
    .join('');
  $('book-theme').innerHTML = [...new Set([...themes, ...state.books.map((b) => b.theme)])]
    .map((theme) => `<option>${esc(theme)}</option>`)
    .join('');
  $('book-theme').value = book?.theme || 'General';
  $('book-kind').value = !book || !isWholeRecipes(book) ? '' : isHandwritten(book) ? '2' : '1';
  colour = book ? book.color : colours[state.books.length % colours.length];
  drawColours();
  say('');
  $('book-remove').hidden = !book;
  $('book-remove').textContent = 'Remove book';
  $('book-dialog').showModal();
}

$('book-colours').onclick = (e) => {
  const picked = e.target.dataset.colour;
  if (picked) {
    colour = picked;
    drawColours();
  }
};

$('new-book').onclick = () => state.busy || openBookDialog();

$('scan-book-edit').onclick = () => state.busy || openBookDialog(bookById($('scan-book').value));

$('book-cancel').onclick = () => $('book-dialog').close();

const readForm = (full) => ({
  full,
  series: $('book-series').value.trim() || guessSeries(full),
  short: $('book-spine-name').value.trim() || full.slice(0, 24),
  theme: $('book-theme').value,
  todo: $('book-todo').value.trim(),
  whole: !!$('book-kind').value,
  hand: $('book-kind').value !== '1',
  color: colour,
  light: isPale(colour),
});

// Saves it, puts it on the shelf without waiting for the database, and says its ID
async function saveBook(details) {
  if (editingBook) {
    await state.db.doc('books/' + editingBook.id).update(details);
    Object.assign(bookById(editingBook.id), details);
    return editingBook.id;
  }
  const order = Math.max(-1, ...state.books.map((b) => b.order || 0)) + 1,
    { id } = await state.db.collection('books').add({ ...details, order, done: false });
  if (!bookById(id)) state.books.push({ ...details, id, order: 1e6, done: false });
  return id;
}

// Points the scanning panel at the book, unless it is finished and out of the way
function showInPanel(book) {
  if (book.done) state.reopenedBook = state.reopenedBook === book.id ? book.id : '';
  drawBookOptions();
  const inPanel = !book.done || state.reopenedBook === book.id;
  if (inPanel) {
    $('scan-book').value = book.id;
    setMode(book.whole);
  }
  drawBookStatus();
  return inPanel;
}

$('book-form').onsubmit = async (e) => {
  e.preventDefault();
  const full = $('book-title').value.trim();
  if (!full) return;
  if (!state.db) {
    say('Sign in to Claude to save.');
    return;
  }
  if (state.books.some((b) => b.id !== editingBook?.id && phrase(b.full) === phrase(full))) {
    say('That book is already on your shelf.');
    return;
  }
  $('book-save').disabled = true;
  try {
    const id = await saveBook(readForm(full)),
      inPanel = showInPanel(bookById(id));
    $('scan-status').textContent = !editingBook
      ? `${full} is on the shelf. Add its recipes here.`
      : inPanel
        ? 'Book updated.'
        : '';
    if (!editingBook) state.scanOpen = true;
    $('book-dialog').close();
    draw();
    if (!editingBook) $('add-recipes').scrollIntoView();
  } catch (error) {
    say(saveError(error));
  }
  $('book-save').disabled = false;
};

$('book-remove').onclick = async () => {
  const { id } = editingBook,
    n = state.recipes.filter((r) => r.book === id).length;
  if ($('book-remove').textContent === 'Remove book') {
    $('book-remove').textContent = n
      ? `Tap again to remove it and ${n} recipes`
      : 'Tap again to remove it';
    return;
  }
  try {
    for (const batch of state.batches.filter((b) => b.book === id))
      await state.db.doc('batches/' + batch.id).delete();
    await state.db.doc('books/' + id).delete();
    if (state.pickedBook === id) state.pickedBook = '';
    if (state.openBook === id) state.openBook = '';
    $('scan-status').textContent = 'Book removed.';
    $('book-dialog').close();
  } catch (error) {
    say(saveError(error));
  }
};
