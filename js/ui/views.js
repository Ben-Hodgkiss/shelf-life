// Moving between the screens. The address keeps up, so the phone's back button works.
import { state } from '../lib/state.js';
import { $ } from './dom.js';
import { drawHome } from './home.js';
import { drawChoose } from './choose.js';
import { drawResults } from './results.js';
import { drawManage } from './manage.js';
import { drawIdeas } from './ideas-page.js';
import { drawShortlist, forgetTakenOff } from './shortlist-page.js';
import { drawFavourites } from './favourites-page.js';
import { drawMenu } from './menu.js';
import { drawBookOptions } from './add.js';
import { buildRecipes } from '../lib/library.js';
import { shuffleAgain } from '../lib/shuffle.js';

const views = {
  home: { draw: drawHome, title: 'Shelf Life' },
  choose: { draw: drawChoose, title: 'I really fancy - Shelf Life' },
  results: { draw: drawResults, title: 'Recipes - Shelf Life' },
  shortlist: { draw: drawShortlist, title: 'Shortlist - Shelf Life' },
  favourites: { draw: drawFavourites, title: 'Favourites - Shelf Life' },
  ideas: { draw: drawIdeas, title: 'Ideas - Shelf Life' },
  manage: { draw: drawManage, title: 'Manage books - Shelf Life' },
};

export const searching = () => !!(state.chips.length || state.choices.length || state.pickedBook);

export function clearSearch() {
  Object.assign(state, { chips: [], choices: [], pickedBook: '', limit: 40, resultsPlace: 0 });
  $('meal-ideas').textContent = '';
  shuffleAgain();
}

// Redraw what is on screen. The others are drawn when they are opened
export function draw() {
  for (const name in views) $(name).hidden = name !== state.view;
  document.title = views[state.view].title;
  views[state.view].draw();
  drawMenu();
}

export const refresh = () => {
  buildRecipes();
  drawBookOptions();
  draw();
};

// The slash stops the browser scrolling to the part of the page with the same name
const fromAddress = () => {
  const name = location.hash.replace(/^#\/?/, '');
  return views[name] ? name : 'home';
};

export function show(name) {
  if (state.busy && name !== 'manage') {
    // Leaving would hide the video while it is being read, which stops it
    $('scan-status').textContent =
      'Still reading. Wait for it to finish, or tap Stop, before leaving.';
    $('scan-status').scrollIntoView({ block: 'center' });
    if (fromAddress() !== 'manage') location.hash = '/manage';
    return;
  }
  if (name === 'home') clearSearch();
  if (name === 'results' && !searching()) name = 'home';
  const before = state.view,
    moved = before !== name;
  if (moved && before === 'results') state.resultsPlace = window.scrollY;
  if (moved && name === 'shortlist') forgetTakenOff();
  state.view = name;
  if (fromAddress() !== name) location.hash = '/' + name;
  draw();
  if (moved) {
    // Back from another page in the menu, carry on from the same place in the list
    const goingBack = name === 'results' && !['home', 'choose'].includes(before);
    window.scrollTo(0, goingBack ? state.resultsPlace : 0);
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

// "Find a recipe" goes back to the search in hand. Tapped again, it starts a new one
function find() {
  const inHand = searching() && !['choose', 'results'].includes(state.view);
  show(inHand ? 'results' : 'home');
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-find]')) find();
  const to = e.target.closest('[data-view]')?.dataset.view;
  if (to) show(to);
});
