// Adding or editing one recipe.
import { state } from '../lib/state.js';
import { esc, splitLines, splitList } from '../lib/text.js';
import { NO_INGREDIENTS, NO_PAGE, UNREADABLE, hasUnread, joinFlags } from '../lib/flags.js';
import { identity } from '../lib/identity.js';
import { bookById, pageText, recipeKey } from '../lib/library.js';
import { removeRecipe, saveError } from '../services/store.js';
import { $ } from './dom.js';
import { jumpToWord, unreadableWords } from './review.js';

// "found" is what was just read from a photo of the recipe's page, to check before saving
export function openEditor(r, book, found) {
  state.editing = r || null;
  justRead = !!found;
  const full = found?.full || r?.full;
  savedCopyId = null;
  $('eh').textContent = found ? 'Check the recipe' : r ? 'Edit recipe' : 'Add a recipe';
  $('eb').value = r ? r.book : book || $('bk').value || state.books[0]?.id;
  $('et').value = r ? r.t : '';
  $('ep').value = r ? r.p : '';
  $('ei').value = (found?.i || r?.i || []).join(', ');
  $('ef1').value = (full?.ing || []).join('\n');
  $('ef2').value = (full?.steps || []).join('\n');
  $('ef3').value = full?.by || '';
  $('ef4').value = full?.tip || '';
  $('ef5').value = full?.serves || '';
  $('ef6').value = full?.time || '';
  // Room to read a whole recipe without scrolling inside a small box
  for (const id of ['ef1', 'ef2']) {
    const lines = splitLines($(id).value).reduce((n, x) => n + Math.ceil(x.length / 32), 1);
    $(id).rows = Math.min(16, Math.max(3, lines));
  }
  $('em').textContent = '';
  const lk = r?.look || [];
  $('en').hidden = !lk.length && !found;
  $('el').hidden = !lk.length;
  $('el').style.display = lk.length ? 'flex' : 'none';
  $('ek').checked = false;
  $('en').innerHTML = [
    found &&
      '<p>Check this against the book, above all the amounts. Nothing is saved until you tap Save.</p>',
    ...(found?.notes || []).map((x) => `<p><b>${esc(x)}</b></p>`),
    lk.length && `<b>${esc(joinFlags(lk))}</b>`,
    r?.multi && '<br>Put the right one in Page and save.',
    (lk.length || found) &&
      full &&
      unreadableWords([
        ['ef1', full.ing],
        ['ef2', full.steps],
      ]),
  ]
    .filter(Boolean)
    .join('');
  $('ed').hidden = !r || !!found;
  $('ed').textContent = 'Delete';
  $('dlg').returnValue = '';
  $('dlg').showModal();
  $('dlg').scrollTop = 0;
}

let justRead = false;
let savedCopyId = null; // the edited copy, so trying again reuses it

$('ef').onsubmit = async (e) => {
  e.preventDefault();
  const r = {
      t: $('et').value.trim(),
      p: $('ep').value.trim(),
      i: splitList($('ei').value),
      q: state.editing?.q || '',
    },
    g = splitLines($('ef1').value),
    st = splitLines($('ef2').value);
  if (!r.t) return;
  if (g.length || st.length)
    r.full = {
      ...(state.editing?.full || {}),
      ing: g,
      steps: st,
      by: $('ef3').value.trim(),
      tip: $('ef4').value.trim(),
      serves: $('ef5').value.trim(),
      time: $('ef6').value.trim(),
    };
  if (!r.i.length && g.length) r.i = g;
  const lk = state.editing?.look || [];
  if (!state.editing || state.editing.clr || $('ek').checked) r.look = [];
  else if (lk.length)
    r.look = lk.filter((x) =>
      x === UNREADABLE
        ? hasUnread(r.full || {})
        : x === NO_PAGE
          ? !r.p
          : x === NO_INGREDIENTS
            ? !r.i.length
            : /^Listed on pages/.test(x)
              ? false
              : !/ (page|Page) |^Page /.test(' ' + x) || r.p === state.editing.p,
    );
  // Marks from before do not cover words that could not be read just now
  if (justRead && r.look && hasUnread(r.full || {}) && !r.look.includes(UNREADABLE))
    r.look.push(UNREADABLE);
  if (state.editing?.ps && r.p === state.editing.p) r.ps = state.editing.ps;
  if (!state.db) {
    $('em').textContent = 'Sign in to Claude to save.';
    return;
  }
  // Two recipes in a book cannot share a title, as they would be shown as one
  const editing = state.editing,
    same = state.recipes.find((x) => x.k === recipeKey($('eb').value, r.t));
  if (editing && same && same.k !== editing.k && !(same.id && same.id === editing.id)) {
    $('em').textContent =
      `${bookById(same.book).full} already has "${same.t}"${same.p ? ' on page ' + pageText(same) : ''}. Give this one a different title, or cancel and delete the one you don't need.`;
    return;
  }
  $('es').disabled = true;
  try {
    const old = state.editing && state.editing.k,
      bookId = $('eb').value,
      nk = recipeKey(bookId, r.t),
      was = state.editing || state.recipes.find((x) => x.k === nk),
      d = { book: bookId, recipes: [{ ...identity(was), ...r }], added: Date.now() }; // Write the new version before removing the old one, so a dropped connection can't lose it
    if (savedCopyId) await state.db.doc('batches/' + savedCopyId).set(d);
    else savedCopyId = (await state.db.collection('batches').add(d)).id;
    try {
      if (old) await removeRecipe(old, savedCopyId);
    } catch {
      $('em').textContent =
        'Your change is saved, but the old version is still there too. Tap Save again to remove it.';
      $('es').disabled = false;
      return;
    }
    $('dlg').close('saved');
  } catch (x) {
    $('em').textContent = saveError(x);
  }
  $('es').disabled = false;
};

$('en').onclick = (e) => jumpToWord(e);

$('ec').onclick = () => $('dlg').close();

$('ed').onclick = async () => {
  if ($('ed').textContent === 'Delete') {
    $('ed').textContent = 'Tap again to delete';
    return;
  }
  try {
    await removeRecipe(state.editing.k);
    $('dlg').close();
  } catch (x) {
    $('em').textContent = saveError(x);
  }
};

$('one').onclick = () => openEditor();
