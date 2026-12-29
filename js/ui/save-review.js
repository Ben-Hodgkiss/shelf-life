// Saving the recipes in the review, or throwing them away.
import { state } from '../lib/state.js';
import { NEEDS_LOOK } from '../lib/flags.js';
import { identity } from '../lib/identity.js';
import { recipeKey } from '../lib/library.js';
import { removeRecipe, saveError } from '../services/store.js';
import { tagBatches } from '../services/tagger.js';
import { saveScanLog, scanLog } from '../services/scan-log.js';
import { joinHeadings, toStored } from '../scan/index-pages.js';
import { doubts, sortReview, survey } from '../scan/checks.js';
import { $ } from './dom.js';
import { releasePictures } from './reading.js';
import { drawReview } from './review.js';

const say = (text) => ($('scan-status').textContent = text);

// One document can only hold so much, and whole recipes are far bigger than lines from an index
const mostTogether = { whole: 20, index: 300 };

function finishReview(outcome) {
  if (state.log) {
    state.log.outcome = outcome;
    saveScanLog();
    state.log = null;
  }
  releasePictures();
}

$('discard-recipes').onclick = () => {
  if (state.busy) return;
  finishReview('discarded');
  state.review = [];
  state.reviewRefs = {};
  drawReview();
  say('Discarded.');
};

// The recipes are already saved, so if this fails they just wait under Manage books for another go
async function tagInBackground(batchIds) {
  const saved = $('scan-status').textContent;
  say(saved + ' Choosing tags for the new ones.');
  try {
    await tagBatches(batchIds);
  } catch {}
  if ($('scan-status').textContent.startsWith(saved)) say(saved);
}

// A recipe as it is stored. The rest of what the review knows about it is only for checking
function toSave(recipe) {
  const key = recipe.replaces || recipeKey(state.reviewBook, recipe.t),
    // Two pages for one recipe is left out, as the app works that out from the pages themselves
    flags = doubts(recipe).filter((doubt) => doubt.kind !== 'twice'),
    saved = {
      ...identity(state.recipes.find((r) => r.k === key)),
      t: recipe.t,
      p: recipe.p,
      i: recipe.i,
      q: recipe.q || '',
    };
  if (recipe.ps) saved.ps = recipe.ps;
  if (recipe.full) saved.full = recipe.full;
  if (flags.length || recipe.accepted) saved.look = flags.map((doubt) => doubt.message);
  return saved;
}

// Saves a part at a time. Each part leaves the review as it is saved, so trying again after an error adds nothing twice.
// The first part also takes the index pages, and additions to recipes saved earlier
async function saveParts(additions) {
  const waiting = state.review.map((recipe) => [recipe, toSave(recipe)]),
    most = waiting.some(([recipe]) => recipe.full) ? mostTogether.whole : mostTogether.index,
    batchIds = [];
  let indexPages = state.indexPages.map((page) => toStored(page, state.log?.at || Date.now())),
    extra = additions;
  while (waiting.length) {
    const part = waiting.splice(0, most),
      batch = {
        book: state.reviewBook,
        recipes: [...part.map(([, saved]) => saved), ...extra],
        refs: state.reviewRefs,
        added: Date.now(),
      };
    if (indexPages.length) batch.idx = indexPages;
    batchIds.push((await state.db.collection('batches').add(batch)).id);
    indexPages = extra = [];
    state.reviewRefs = {};
    state.indexPages = [];
    const done = part.map(([recipe]) => recipe);
    state.review = state.review.filter((recipe) => !done.includes(recipe));
  }
  return batchIds;
}

$('save-recipes').onclick = async () => {
  if (!state.db) return;
  if (state.busy) {
    say('Still reading. Save once it has finished.');
    $('scan-status').scrollIntoView({ block: 'center' });
    return;
  }
  $('save-recipes').disabled = true;
  state.review = state.review.filter((r) => r.t.trim());
  survey();
  const additions = state.indexPages.length ? joinHeadings() : [],
    count = state.review.length,
    flagged = sortReview().toCheck.length,
    replaced = state.review.map((r) => r.replaces).filter(Boolean);
  Object.assign(scanLog().recipes, {
    edited: state.review.filter((r) => r.edited).length,
    saved: count,
    savedFlagged: flagged,
  });
  try {
    const batchIds = await saveParts(additions);
    for (const key of replaced) await removeRecipe(key, batchIds);
    finishReview('saved');
    drawReview();
    say(
      `Saved ${count} ${count === 1 ? 'recipe' : 'recipes'}. ${flagged ? `${flagged} still flagged, under "${NEEDS_LOOK}" at the top of this page.` : 'Ready to search.'}`,
    );
    if (state.sample) tagInBackground(batchIds);
  } catch (error) {
    say(saveError(error));
    drawReview();
  }
  $('save-recipes').disabled = false;
  $('scan-status').scrollIntoView({ block: 'center' });
};
