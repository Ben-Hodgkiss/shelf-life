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

let colour = colours[0];

let editingBook = null;

const isPale = (c) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140;
};

const drawColours = () =>
  ($('sw').innerHTML = [...new Set([...colours, colour])]
    .map(
      (c) =>
        `<button type="button" data-w="${esc(c)}" style="background:${esc(c)}" aria-pressed="${c === colour}" aria-label="Colour ${esc(c)}"></button>`,
    )
    .join(''));

export function openBookDialog(b) {
  editingBook = b || null;
  $('bh').textContent = b ? 'Edit book' : 'Add a new book';
  $('b1').value = b ? b.full : '';
  $('b2').value = b ? b.short : '';
  $('b5').value = b ? seriesOf(b) : '';
  $('b6').value = b?.todo || '';
  $('sl').innerHTML = [...new Set(state.books.map(seriesOf).filter(Boolean))]
    .map((x) => `<option value="${esc(x)}">`)
    .join('');
  const T = [
    ...new Set([
      'General',
      'Air fryer',
      'Slow cooker',
      'Quick',
      'One-pot',
      'Vegetarian',
      'Vegan',
      'Budget',
      'Slimming',
      'Meal prep',
      'Baking',
      ...state.books.map((x) => x.theme),
    ]),
  ];
  $('b3').innerHTML = T.map((t) => `<option>${esc(t)}</option>`).join('');
  $('b3').value = b ? b.theme : 'General';
  $('b4').value = b && isWholeRecipes(b) ? (isHandwritten(b) ? '2' : '1') : '';
  colour = b ? b.color : colours[state.books.length % colours.length];
  drawColours();
  $('bm').textContent = '';
  $('bx').hidden = !b;
  $('bx').textContent = 'Remove book';
  $('bd').showModal();
}

$('sw').onclick = (e) => {
  const c = e.target.dataset.w;
  if (c) {
    colour = c;
    drawColours();
  }
};

$('nb').onclick = () => state.busy || openBookDialog();

$('xb').onclick = () => state.busy || openBookDialog(bookById($('bk').value));

$('bc').onclick = () => $('bd').close();

$('bf').onsubmit = async (e) => {
  e.preventDefault();
  const full = $('b1').value.trim();
  if (!full) return;
  if (!state.db) {
    $('bm').textContent = 'Sign in to Claude to save.';
    return;
  }
  if (
    state.books.some(
      (b) => b !== editingBook && b.id !== editingBook?.id && phrase(b.full) === phrase(full),
    )
  ) {
    $('bm').textContent = 'That book is already on your shelf.';
    return;
  }
  const d = {
    full,
    series: $('b5').value.trim() || guessSeries(full),
    short: $('b2').value.trim() || full.slice(0, 24),
    theme: $('b3').value,
    todo: $('b6').value.trim(),
    whole: !!$('b4').value,
    hand: $('b4').value !== '1',
    color: colour,
    light: isPale(colour),
  };
  $('bs').disabled = true;
  try {
    let i = editingBook?.id;
    if (i) await state.db.doc('books/' + i).update(d);
    else {
      i = (
        await state.db.collection('books').add({
          ...d,
          order: Math.max(-1, ...state.books.map((b) => b.order || 0)) + 1,
          done: false,
        })
      ).id;
    }
    if (!bookById(i)) state.books.push({ ...d, id: i, order: 1e6, done: false });
    else Object.assign(bookById(i), d);
    if (bookById(i).done) state.reopenedBook = state.reopenedBook === i ? i : '';
    drawBookOptions();
    if (!bookById(i).done || state.reopenedBook === i) {
      $('bk').value = i;
      setMode(d.whole);
    }
    drawBookStatus();
    $('st').textContent = editingBook
      ? bookById(i).done && state.reopenedBook !== i
        ? ''
        : 'Book updated.'
      : `${full} is on the shelf. Add its recipes here.`;
    if (!editingBook) state.scanOpen = true;
    $('bd').close();
    draw();
    if (!editingBook) $('add').scrollIntoView();
  } catch (x) {
    $('bm').textContent = saveError(x);
  }
  $('bs').disabled = false;
};

$('bx').onclick = async () => {
  const n = state.recipes.filter((r) => r.book === editingBook.id).length;
  if ($('bx').textContent === 'Remove book') {
    $('bx').textContent = n ? `Tap again to remove it and ${n} recipes` : 'Tap again to remove it';
    return;
  }
  try {
    for (const b of state.batches.filter((b) => b.book === editingBook.id))
      await state.db.doc('batches/' + b.id).delete();
    await state.db.doc('books/' + editingBook.id).delete();
    if (state.pickedBook === editingBook.id) state.pickedBook = '';
    if (state.openBook === editingBook.id) state.openBook = '';
    $('st').textContent = 'Book removed.';
    $('bd').close();
  } catch (x) {
    $('bm').textContent = saveError(x);
  }
};
