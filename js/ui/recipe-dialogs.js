// Adding or editing one recipe.
import { state } from '../lib/state.js';
import { esc, splitLines, splitList } from '../lib/text.js';
import { NO_INGREDIENTS, NO_PAGE, UNREADABLE, hasUnread, joinFlags } from '../lib/flags.js';
import { identity } from '../lib/identity.js';
import { bookById, pageText, recipeKey } from '../lib/library.js';
import { removeRecipe, saveError } from '../services/store.js';
import { $ } from './dom.js';
import { jumpToWord, unreadableWords } from './unread-words.js';

let justRead = false,
  // the edited copy, so trying again reuses it
  savedCopyId = null;

const say = (text) => ($('recipe-error').textContent = text);

// "found" is what was just read from a photo of the recipe's page, to check before saving
export function openEditor(recipe, bookId, found) {
  state.editing = recipe || null;
  savedCopyId = null;
  justRead = !!found;
  const full = found?.full || recipe?.full,
    flags = recipe?.look || [];
  $('recipe-heading').textContent = heading(recipe, found);
  $('recipe-book').value = recipe?.book || bookId || $('scan-book').value || state.books[0]?.id;
  fillMainFields(recipe, found);
  fillFullRecipe(full);
  $('recipe-warning').hidden = !flags.length && !found;
  $('recipe-warning').innerHTML = warnings(recipe, flags, full, found);
  $('recipe-fine-label').hidden = !flags.length;
  $('recipe-fine').checked = false;
  $('recipe-delete').hidden = !recipe || !!found;
  $('recipe-delete').textContent = 'Delete';
  say('');
  $('recipe-dialog').returnValue = '';
  $('recipe-dialog').showModal();
  $('recipe-dialog').scrollTop = 0;
}

function heading(recipe, found) {
  if (found) return 'Check the recipe';
  return recipe ? 'Edit recipe' : 'Add a recipe';
}

function fillMainFields(recipe, found) {
  $('recipe-title').value = recipe?.t || '';
  $('recipe-page').value = recipe?.p || '';
  $('recipe-main-ingredients').value = (found?.i || recipe?.i || []).join(', ');
}

function fillFullRecipe(full) {
  $('recipe-ingredients').value = (full?.ing || []).join('\n');
  $('recipe-method').value = (full?.steps || []).join('\n');
  $('recipe-creator').value = full?.by || '';
  $('recipe-tips').value = full?.tip || '';
  $('recipe-serves').value = full?.serves || '';
  $('recipe-time').value = full?.time || '';
  // Room to read a whole recipe without scrolling inside a small box
  for (const box of [$('recipe-ingredients'), $('recipe-method')]) {
    const lines = splitLines(box.value).reduce((n, line) => n + Math.ceil(line.length / 32), 1);
    box.rows = Math.min(16, Math.max(3, lines));
  }
}

// What to check, in the yellow box at the top
const warnings = (recipe, flags, full, found) =>
  [
    found &&
      '<p>Check this against the book, above all the amounts. Nothing is saved until you tap Save.</p>',
    ...(found?.notes || []).map((note) => `<p><b>${esc(note)}</b></p>`),
    flags.length && `<b>${esc(joinFlags(flags))}</b>`,
    recipe?.multi && '<br>Put the right one in Page and save.',
    (flags.length || found) &&
      full &&
      unreadableWords([
        ['recipe-ingredients', full.ing],
        ['recipe-method', full.steps],
      ]),
  ]
    .filter(Boolean)
    .join('');

const typed = (id) => $(id).value.trim();

// The recipe as typed in the form
function readForm(editing) {
  const recipe = {
      t: typed('recipe-title'),
      p: typed('recipe-page'),
      i: splitList($('recipe-main-ingredients').value),
      q: editing?.q || '',
    },
    ing = splitLines($('recipe-ingredients').value),
    steps = splitLines($('recipe-method').value);
  if (ing.length || steps.length)
    recipe.full = {
      ...(editing?.full || {}),
      ing,
      steps,
      by: typed('recipe-creator'),
      tip: typed('recipe-tips'),
      serves: typed('recipe-serves'),
      time: typed('recipe-time'),
    };
  if (!recipe.i.length && ing.length) recipe.i = ing;
  const flags = flagsLeft(recipe, editing);
  if (flags) recipe.look = flags;
  if (editing?.ps && recipe.p === editing.p) recipe.ps = editing.ps;
  return recipe;
}

// The reasons to look at it that this change has not settled. None at all leaves the app to work it out
function flagsLeft(recipe, editing) {
  const before = editing?.look || [],
    settled = !editing || editing.clr || $('recipe-fine').checked,
    unread = hasUnread(recipe.full || {});
  if (!settled && !before.length) return null;
  const samePage = recipe.p === editing?.p,
    left = settled
      ? []
      : before.filter((flag) => {
          if (flag === UNREADABLE) return unread;
          if (flag === NO_PAGE) return !recipe.p;
          if (flag === NO_INGREDIENTS) return !recipe.i.length;
          if (/^Listed on pages/.test(flag)) return false;
          return !/ (page|Page) |^Page /.test(' ' + flag) || samePage;
        });
  // Having been fine before does not cover words that could not be read just now
  if (justRead && unread && !left.includes(UNREADABLE)) left.push(UNREADABLE);
  return left;
}

// Two recipes in a book cannot share a title, as they would be shown as one
function titleTaken(editing, bookId, title) {
  const same = state.recipes.find((r) => r.k === recipeKey(bookId, title));
  if (!editing || !same || same.k === editing.k || (same.id && same.id === editing.id)) return '';
  return `${bookById(same.book).full} already has "${same.t}"${same.p ? ' on page ' + pageText(same) : ''}. Give this one a different title, or cancel and delete the one you don't need.`;
}

$('recipe-form').onsubmit = async (e) => {
  e.preventDefault();
  const { editing } = state,
    bookId = $('recipe-book').value,
    recipe = readForm(editing);
  if (!recipe.t) return;
  if (!state.db) {
    say('Sign in to Claude to save.');
    return;
  }
  const taken = titleTaken(editing, bookId, recipe.t);
  if (taken) {
    say(taken);
    return;
  }
  $('recipe-save').disabled = true;
  try {
    const before = editing || state.recipes.find((r) => r.k === recipeKey(bookId, recipe.t)),
      batch = { book: bookId, recipes: [{ ...identity(before), ...recipe }], added: Date.now() };
    // Write the new version before removing the old one, so a dropped connection can't lose it
    if (savedCopyId) await state.db.doc('batches/' + savedCopyId).set(batch);
    else savedCopyId = (await state.db.collection('batches').add(batch)).id;
    if (await removeOld(editing)) $('recipe-dialog').close('saved');
  } catch (error) {
    say(saveError(error));
  }
  $('recipe-save').disabled = false;
};

async function removeOld(editing) {
  try {
    if (editing) await removeRecipe(editing.k, savedCopyId);
    return true;
  } catch {
    say(
      'Your change is saved, but the old version is still there too. Tap Save again to remove it.',
    );
    return false;
  }
}

$('recipe-warning').onclick = (e) => jumpToWord(e);

$('recipe-cancel').onclick = () => $('recipe-dialog').close();

$('recipe-delete').onclick = async () => {
  if ($('recipe-delete').textContent === 'Delete') {
    $('recipe-delete').textContent = 'Tap again to delete';
    return;
  }
  try {
    await removeRecipe(state.editing.k);
    $('recipe-dialog').close();
  } catch (error) {
    say(saveError(error));
  }
};

$('type-recipe').onclick = () => openEditor();
