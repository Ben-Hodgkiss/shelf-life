// Checking scanned recipes before they are saved.
import { state } from '../lib/state.js';
import { esc, pageSpan, splitLines, splitList } from '../lib/text.js';
import { bookById, recipeKey } from '../lib/library.js';
import { scanLog } from '../services/scan-log.js';
import { doubts, findings, settlePage, sortReview, survey } from '../scan/checks.js';
import { $ } from './dom.js';
import { drawBookStatus } from './add.js';
import { drawIndexReview } from './index-review.js';
import { pageChoices } from './page-choice.js';
import { enlargeTapped, thumbnails } from './pictures-read.js';
import { jumpToWord, unreadableWords } from './unread-words.js';

// "index" is a recipe's place in state.review. It names the boxes for that recipe, and finds it again when one changes
const boxId = (field, index) => `review-${field}-${index}`;

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

const input = (field, recipe, index, value, extra = '') =>
  `<input id="${boxId(field, index)}" data-field="${field}" data-index="${index}" value="${esc(value)}" ${extra}>`;

function longBox(field, recipe, index, label, rows, marked) {
  const text = recipe.full[field].join('\n');
  return `<textarea id="${boxId(field, index)}" data-field="${field}" data-index="${index}" rows="${rows}" aria-label="${label}"${marked && text.includes('[?]') ? ' class="in-doubt"' : ''}>${esc(text)}</textarea>`;
}

// The tip is only worth showing here if part of it could not be read
const tipInDoubt = (full) => String(full.tip || '').includes('[?]');

const doubtList = (recipe, index) => {
  const list = doubts(recipe);
  if (!list.length) return '<b class="sorted">Sorted</b>';
  return (
    list.map((doubt) => `<b>${esc(doubt.message)}</b>`).join('') +
    (recipe.full
      ? unreadableWords([
          ...['ing', 'steps'].map((field) => [boxId(field, index), recipe.full[field]]),
          ...(tipInDoubt(recipe.full) ? [[boxId('tip', index), [recipe.full.tip]]] : []),
        ])
      : '')
  );
};

// A recipe listed on more than one page, to pick the right one
const clashCard = ({ recipe, index, places }) => {
  const pictureIds = places.flatMap((place) => place.rows).flatMap((r) => r.pictureIds || []),
    pages = places.map((place) => +place.p || place.p).sort((a, b) => a - b);
  return `<div class="card">
    <div class="card-head">${thumbnails([...new Set(pictureIds)])}<div class="card-doubts"><strong>${esc(recipe.t)}</strong><br>Listed on pages ${esc(pageSpan(pages))}</div></div>
    <div>${pageChoices(places, state.reviewBook, recipe.t, `data-settle="${index}"`)}</div></div>`;
};

function checkCard({ recipe, index, places }) {
  if (places.length) return clashCard({ recipe, index, places });
  const inDoubt = new Set(doubts(recipe).map((doubt) => doubt.field)),
    look = (field, more = '') => `class="${more}${inDoubt.has(field) ? ' in-doubt' : ''}"`,
    label = (field, text, more = '') =>
      `<label for="${boxId(field, index)}"${more}>${text}</label>`,
    { full } = recipe;
  return `<div class="card">
    <div class="card-head">${thumbnails(recipe.pictureIds)}<div class="card-doubts" id="${boxId('doubts', index)}">${doubtList(recipe, index)}</div></div>
    ${label('t', 'Recipe', ' class="title-field"')}
    ${full ? '' : label('p', 'Page', ' class="page-field"')}
    ${input('t', recipe, index, recipe.t, full ? '' : 'class="title-field"')}
    ${full ? '' : input('p', recipe, index, recipe.p, look('p', 'page-field'))}
    ${label('i', full ? 'Ingredients to search by' : 'Ingredients')}
    ${input('i', recipe, index, recipe.i.join(', '), look('i'))}
    ${
      full
        ? label('ing', 'Ingredients in full') +
          longBox('ing', recipe, index, 'Full ingredients', 6, true) +
          label('steps', 'Method') +
          longBox('steps', recipe, index, 'Method', 8, true) +
          (tipInDoubt(full)
            ? label('tip', 'Tips') + input('tip', recipe, index, full.tip, 'class="in-doubt"')
            : '')
        : ''
    }
    <div class="buttons"><button data-accept="${index}">Looks right</button><button class="plain-button" data-remove="${index}">Remove this recipe</button></div></div>`;
}

const fineRow = ({ recipe, index }) => `<div class="fine-row">
  ${input('t', recipe, index, recipe.t, 'aria-label="Recipe"')}
  ${input('p', recipe, index, recipe.p, 'aria-label="Page"')}
  <button data-remove="${index}" aria-label="Remove ${esc(recipe.t)}">×</button>
  ${input('i', recipe, index, recipe.i.join(', '), 'class="ingredients-field" aria-label="Ingredients" placeholder="Ingredients"')}
  ${recipe.full ? longBox('ing', recipe, index, 'Full ingredients', 6) + longBox('steps', recipe, index, 'Method', 8) : ''}</div>`;

const mergeNote = (count) =>
  count
    ? `<p class="merge-note">${plural(count, 'of these is', 'of these are')} already in the book and will be merged, not added twice.</p>`
    : '';

function fineTitle(fine, anyToCheck) {
  if (anyToCheck) return plural(fine, 'looks fine', 'look fine');
  return fine === 1 ? 'It looks fine' : `All ${fine} look fine`;
}

const fineList = (fine, anyToCheck) =>
  fine.length
    ? `<details id="review-fine"${state.fineOpen ? ' open' : ''}><summary>${fineTitle(fine.length, anyToCheck)}</summary>${fine.map(fineRow).join('')}</details>`
    : '';

export function drawReview() {
  $('review').hidden = state.busy || (!state.review.length && !state.indexPages.length);
  if (state.busy) return;
  survey();
  drawIndexReview();
  const { toCheck, fine } = sortReview(),
    count = state.review.length,
    alreadySaved = state.review.filter((r) =>
      findings.saved.has(recipeKey(state.reviewBook, r.t)),
    ).length;
  $('review-heading').textContent =
    `${plural(count, 'recipe', 'recipes')} from ${bookById(state.reviewBook)?.full || ''}`;
  $('review-recipes').innerHTML =
    mergeNote(alreadySaved) +
    (toCheck.length ? `<h3>${plural(toCheck.length, 'needs', 'need')} a look</h3>` : '') +
    toCheck.map(checkCard).join('') +
    fineList(fine, toCheck.length > 0);
  $('save-recipes').hidden = !count;
  $('save-recipes').textContent = toCheck.length
    ? `Save all ${count}, keep ${toCheck.length} flagged`
    : 'Save these recipes';
  // It can still tell us once it has gone, if the review was saved straight after
  if ($('review-fine'))
    $('review-fine').ontoggle = ({ target }) => {
      if (target.isConnected) state.fineOpen = target.open;
    };
  drawBookStatus();
}

$('review-recipes').oninput = (e) => {
  const { field, index } = e.target.dataset,
    recipe = state.review[index],
    typed = e.target.value;
  if (!recipe) return;
  recipe.edited = true;
  if (field === 'ing' || field === 'steps') recipe.full[field] = splitLines(typed);
  else if (field === 'tip') recipe.full.tip = typed.trim();
  else recipe[field] = field === 'i' ? splitList(typed) : typed.trim();
  if (field === 'i') recipe.ingredientsTyped = true;
  survey();
  const list = $(boxId('doubts', index));
  if (list) list.innerHTML = doubtList(recipe, index);
};

// Drawing the review again loses the place on the page, so move to the next thing to do
const focusNext = (selector) =>
  ($('review-recipes').querySelector(selector) || $('save-recipes')).focus({ preventScroll: true });

const countInLog = (what) => (scanLog().recipes[what] = (state.log.recipes[what] || 0) + 1);

$('review-recipes').onclick = (e) => {
  if (jumpToWord(e) || enlargeTapped(e) || state.busy) return;
  const { settle, page, remove, accept } = e.target.closest('button')?.dataset || {};
  if (settle) {
    settlePage(+settle, page);
    drawReview();
    focusNext('.card button:not([data-picture])');
  }
  if (remove) {
    state.review.splice(+remove, 1);
    countInLog('removed');
    drawReview();
  }
  if (accept) {
    state.review[+accept].accepted = true;
    countInLog('cleared');
    drawReview();
    focusNext('.card input');
  }
};
