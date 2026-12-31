// The filters down the side of the results on a wide screen. A phone has the Filters button instead.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { tagCounts } from '../lib/tags.js';
import { $ } from './dom.js';
import { dietWarning, matchesBeforeFilters, toggleChoice } from './choose.js';
import { draw } from './views.js';

const few = 6;

// The same width as in styles.css, where the results make room for them
const wide = window.matchMedia('(min-width: 900px)');

function row({ tag, choice, n }) {
  const on = state.choices.includes(choice);
  return `<button data-pick="${esc(choice)}" aria-pressed="${on}"${n || on ? '' : ' disabled'}><i></i><span>${esc(tag)}</span><small>${n.toLocaleString('en-GB')}</small></button>`;
}

function groupHtml({ group, tags }) {
  const all = tags.length <= few + 2 || state.openGroups.includes(group),
    shown = tags.filter((t, i) => all || i < few || state.choices.includes(t.choice)),
    more = all
      ? ''
      : `<button class="link" data-all="${esc(group)}" aria-label="See all ${tags.length} under ${esc(group)}">See all ${tags.length}</button>`;
  return `<h3>${esc(group)}</h3>${group === 'Diet' ? dietWarning : ''}${shown.map(row).join('')}${more}`;
}

// Leaves out tags that nothing in the search has. One that only another filter rules out stays, greyed out,
// so that the rows hold still while filters are ticked
function groupsToShow() {
  const recipes = matchesBeforeFilters(),
    possible = new Set(
      tagCounts(recipes)
        .flatMap(({ tags }) => tags)
        .filter((t) => t.n)
        .map((t) => t.choice),
    );
  return tagCounts(recipes, state.choices)
    .map(({ group, tags }) => ({
      group,
      tags: tags.filter((t) => possible.has(t.choice) || state.choices.includes(t.choice)),
    }))
    .filter(({ tags }) => tags.length);
}

export function drawSideFilters() {
  const panel = $('side-filters'),
    groups = wide.matches ? groupsToShow() : [],
    place = panel.scrollTop;
  panel.hidden = !groups.length;
  panel.innerHTML = groups.map(groupHtml).join('');
  panel.scrollTop = place;
}

// Someone part way down the list goes back to the top of it, as it is now a different list
function backToTopOfList() {
  const top = $('matches').getBoundingClientRect().top - $('menu').offsetHeight - 20;
  if (top < 0) window.scrollBy(0, top);
}

const rowsIn = (group) =>
  $('side-filters').querySelectorAll(`[data-pick^="${CSS.escape(group)}:"]`);

$('side-filters').onclick = (e) => {
  const { pick, all } = e.target.closest('button')?.dataset || {};
  if (all) {
    const next = rowsIn(all).length;
    state.openGroups.push(all);
    drawSideFilters();
    rowsIn(all)[next]?.focus({ preventScroll: true });
  }
  if (!pick) return;
  toggleChoice(pick);
  draw();
  backToTopOfList();
  $('side-filters')
    .querySelector(`[data-pick="${CSS.escape(pick)}"]`)
    ?.focus({ preventScroll: true });
};

wide.addEventListener('change', () => {
  if (state.view === 'results') draw();
});
