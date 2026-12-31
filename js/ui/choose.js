// "I really fancy...": every tag there is, to choose from.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { visibleRecipes } from '../lib/library.js';
import { tagCounts } from '../lib/tags.js';
import { findRecipes, matchRecipes } from '../lib/search.js';
import { $ } from './dom.js';
import { searching, show } from './views.js';

const few = 8;

export const dietWarning =
  '<p class="soft small">Worked out from titles and books, so do not rely on it for allergies.</p>';

// What fits the ingredients and the book, whatever tags are chosen
export const matchesBeforeFilters = () =>
  matchRecipes(
    visibleRecipes().filter((r) => !state.pickedBook || r.book === state.pickedBook),
  ).map((x) => x.r);

export function toggleChoice(choice) {
  state.choices = state.choices.includes(choice)
    ? state.choices.filter((c) => c !== choice)
    : [...state.choices, choice];
  state.limit = 40;
  $('meal-ideas').textContent = '';
}

export function drawChoose() {
  const recipes = matchesBeforeFilters();
  $('groups').innerHTML = tagCounts(recipes, state.choices)
    .map(({ group, tags }) => {
      const all = tags.length <= few + 2 || state.openGroups.includes(group);
      return `<h2>${esc(group)}</h2>${group === 'Diet' ? dietWarning : ''}<div class="tiles">${tags
        .filter((t, i) => all || i < few || state.choices.includes(t.choice))
        .map(({ tag, choice, n }) => {
          const on = state.choices.includes(choice);
          return `<button data-pick="${esc(choice)}" aria-pressed="${on}"${n || on ? '' : ' disabled'}><b>${esc(tag)}</b><span>${n} ${n === 1 ? 'recipe' : 'recipes'}</span></button>`;
        })
        .join(
          '',
        )}</div>${all ? '' : `<button class="link" data-all="${esc(group)}">See all ${tags.length}</button>`}`;
    })
    .join('');
  const n = searching() ? findRecipes().length : 0;
  $('show-recipes').disabled = !n;
  $('show-recipes').textContent = !searching()
    ? 'Tap something you fancy'
    : n
      ? `Show ${n} ${n === 1 ? 'recipe' : 'recipes'}`
      : 'Nothing matches all of that';
  $('also-using').hidden = !state.chips.length;
  $('also-using').textContent = state.chips.length
    ? 'Using up ' + state.chips.join(', ') + '.'
    : '';
}

$('groups').onclick = (e) => {
  const { pick, all } = e.target.closest('button')?.dataset || {};
  if (all) {
    state.openGroups.push(all);
    drawChoose();
  }
  if (!pick) return;
  toggleChoice(pick);
  drawChoose();
  $('groups')
    .querySelector(`[data-pick="${CSS.escape(pick)}"]`)
    ?.focus({ preventScroll: true });
};

$('show-recipes').onclick = () => show('results');
$('choose-back').onclick = () => show(searching() ? 'results' : 'home');
