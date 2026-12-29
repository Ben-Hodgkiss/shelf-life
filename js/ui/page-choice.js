// "Which page is right?": the choice shown when a recipe is listed on more than one page.
import { state } from '../lib/state.js';
import { esc, phrase } from '../lib/text.js';
import { recipeKey } from '../lib/library.js';

// Evidence for each page a recipe is listed on: what the index has it under there, and what else is on that page
function pageChoice(o, all, book, t, attr) {
  const n = (x) => new Set(x.i.map(phrase)).size,
    top = [...all].sort((a, b) => n(b) - n(a)),
    sure = n(top[0]) > 2 * n(top[1]) && n(top[0]) > 2,
    on = [
      ...state.review.filter(() => state.reviewBook === book),
      ...state.recipes.filter((r) => r.book === book),
    ]
      .filter((r) => r.p === o.p && recipeKey(book, r.t) !== recipeKey(book, t))
      .map((r) => r.t),
    l = [...new Set(o.i)];
  return `<button class="page-option" ${attr} data-page="${esc(o.p)}">Page ${esc(o.p)}${sure && o === top[0] ? ' <em>- most likely</em>' : ''}<span>${o.saved ? 'Saved already. ' : ''}${l.length ? `Listed under ${esc(l.slice(0, 5).join(', '))}${l.length > 5 ? ` and ${l.length - 5} more` : ''}.` : 'No ingredients listed with this page.'}${on.length ? ` Also on this page: ${esc([...new Set(on)].slice(0, 2).join(', '))}.` : ''}</span></button>`;
}

export const pageChoices = (all, book, t, attr) =>
  `<b>Which page is right?</b> <span class="small">Check the book, then tap it. Its ingredients are kept either way.</span>${all.map((o) => pageChoice(o, all, book, t, attr)).join('')}<button class="page-option" ${attr} data-page="both">${all.length > 2 ? 'All' : 'Both'} are right</button>`;
