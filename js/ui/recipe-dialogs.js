// Opening, adding or editing one recipe.
import { state } from '../lib/state.js';
import { esc, splitLines, splitList } from '../lib/text.js';
import { NO_INGREDIENTS, NO_PAGE, UNREADABLE, hasUnread, joinFlags } from '../lib/flags.js';
import { identity } from '../lib/identity.js';
import { bookById, pageText, recipeKey } from '../lib/library.js';
import { removeRecipe, saveError } from '../services/store.js';
import { $ } from './dom.js';
import { jumpToWord, unreadableWords } from './review.js';

export function openRecipe(r) {
  const f = r.full;
  $('vt').textContent = r.t;
  $('vm').textContent = [
    bookById(r.book).full,
    r.p && 'p.' + pageText(r),
    f.serves && 'Serves ' + f.serves,
    f.time,
    f.by && 'By ' + f.by,
  ]
    .filter(Boolean)
    .join(', ');
  for (const [id, a] of [
    ['vi', f.ing],
    ['vs', f.steps],
  ])
    $(id).innerHTML = (a || []).map((x) => `<li>${esc(x)}</li>`).join('');
  $('vn').hidden = !r.look.length;
  $('vn').textContent = joinFlags(r.look) + '. Tap Edit on the recipe to sort it.';
  $('vp').textContent = f.tip ? 'Tip: ' + f.tip : '';
  $('vd').showModal();
  $('vd').scrollTop = 0;
}

$('vc').onclick = () => $('vd').close();

export function openEditor(r, book) {
  state.editing = r || null;
  savedCopyId = null;
  $('eh').textContent = r ? 'Edit recipe' : 'Add a recipe';
  $('eb').value = r ? r.book : book || $('bk').value || state.books[0]?.id;
  $('et').value = r ? r.t : '';
  $('ep').value = r ? r.p : '';
  $('ei').value = r ? r.i.join(', ') : '';
  $('ef1').value = (r?.full?.ing || []).join('\n');
  $('ef2').value = (r?.full?.steps || []).join('\n');
  $('ef3').value = r?.full?.by || '';
  $('ef4').value = r?.full?.tip || '';
  $('em').textContent = '';
  const lk = r?.look || [];
  $('en').hidden = $('el').hidden = !lk.length;
  $('el').style.display = lk.length ? 'flex' : 'none';
  $('ek').checked = false;
  $('en').innerHTML = lk.length
    ? `<b>${esc(joinFlags(lk))}</b>${r.multi ? '<br>Put the right one in Page and save.' : ''}${
        r.full
          ? unreadableWords([
              ['ef1', r.full.ing],
              ['ef2', r.full.steps],
            ])
          : ''
      }`
    : '';
  $('ed').hidden = !r;
  $('ed').textContent = 'Delete';
  $('dlg').showModal();
}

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
    $('dlg').close();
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
