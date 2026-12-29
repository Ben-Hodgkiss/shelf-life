// Adding or editing one recipe.
import { state } from '../lib/state.js';
import { esc, splitLines, splitList } from '../lib/text.js';
import { countProblems, joinFlags, onlyFromScan } from '../lib/flags.js';
import { completing, identity } from '../lib/identity.js';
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
  for (const box of [$('recipe-ingredients'), $('recipe-method'), $('recipe-tips')]) {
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
        ['recipe-tips', [full.tip]],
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
  if (editing?.ps && recipe.p === editing.p) recipe.ps = editing.ps;
  return { ...recipe, ...settled(recipe, editing) };
}

// What is still in doubt after this change, and what is fine
function settled(recipe, editing) {
  const accepted = countProblems(recipe);
  // Having typed it, or said it is fine, does not cover words that could not be read just now
  if (justRead) delete accepted.unread;
  if (!editing || $('recipe-fine').checked) return { look: [], accepted };
  const samePage = recipe.p === editing.p,
    aboutPage = (reason) => / page |^page /i.test(reason);
  return {
    look: onlyFromScan(editing.look).filter((reason) => samePage || !aboutPage(reason)),
    accepted: editing.accepted,
  };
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
      saved = {
        ...identity(before, 'typed'),
        ...completing(before, recipe, justRead ? 'photo' : 'typed'),
        ...recipe,
      },
      batch = { book: bookId, recipes: [saved], added: Date.now() };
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
