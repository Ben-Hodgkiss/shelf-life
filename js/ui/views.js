// Moving between the four screens. The address keeps up, so the phone's back button works.
import { state } from '../lib/state.js';
import { $ } from './dom.js';
import { drawHome } from './home.js';
import { drawChoose } from './choose.js';
import { drawResults } from './results.js';
import { drawManage } from './manage.js';
import { drawIdeas } from './ideas-page.js';
import { drawBookOptions } from './add.js';
import { buildRecipes } from '../lib/library.js';
import { shuffleAgain } from '../lib/shuffle.js';

const views = {
  home: { draw: drawHome, title: 'Shelf Life' },
  choose: { draw: drawChoose, title: 'I really fancy - Shelf Life' },
  results: { draw: drawResults, title: 'Recipes - Shelf Life' },
  ideas: { draw: drawIdeas, title: 'Ideas - Shelf Life' },
  manage: { draw: drawManage, title: 'Manage books - Shelf Life' },
};

export const searching = () => !!(state.chips.length || state.choices.length || state.pickedBook);

export function clearSearch() {
  Object.assign(state, { chips: [], choices: [], pickedBook: '', limit: 40 });
  $('meal-ideas').textContent = '';
  shuffleAgain();
}

// Redraw what is on screen. The others are drawn when they are opened
export function draw() {
  for (const name in views) $(name).hidden = name !== state.view;
  document.title = views[state.view].title;
  views[state.view].draw();
}

export const refresh = () => {
  buildRecipes();
  drawBookOptions();
  draw();
};

const fromAddress = () => {
  const name = location.hash.slice(1);
  return views[name] ? name : 'home';
};

export function show(name) {
  if (state.busy && name !== 'manage') {
    // Leaving would hide the video while it is being read, which stops it
    $('scan-status').textContent =
      'Still reading. Wait for it to finish, or tap Stop, before leaving.';
    $('scan-status').scrollIntoView({ block: 'center' });
    if (fromAddress() !== 'manage') location.hash = 'manage';
    return;
  }
  if (name === 'home') clearSearch();
  if (name === 'results' && !searching()) name = 'home';
  const moved = state.view !== name;
  state.view = name;
  if (fromAddress() !== name) location.hash = name;
  draw();
  if (moved) {
    window.scrollTo(0, 0);
    $(name).querySelector('h1, h2')?.focus({ preventScroll: true });
  }
}

// Which screen to open on: the one in the address, else the one open before a reload
export const firstView = (before) => {
  const asked = fromAddress();
  if (asked !== 'home') return asked;
  return views[before] ? before : 'home';
};

window.addEventListener('hashchange', () => {
  if (fromAddress() !== state.view) show(fromAddress());
});

document.addEventListener('click', (e) => {
  const to = e.target.closest('[data-view]')?.dataset.view;
  if (to) show(to);
});
