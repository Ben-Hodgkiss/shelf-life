// The menu on every page: along the top on a wide screen, and along the bottom on a phone.
import { state } from '../lib/state.js';
import { shortlist } from '../lib/marks.js';
import { $ } from './dom.js';

const finding = ['home', 'choose', 'results'];

export function drawMenu() {
  for (const button of $('menu').querySelectorAll('button:not(.brand)')) {
    const here =
      button.dataset.view === state.view ||
      ('find' in button.dataset && finding.includes(state.view));
    if (here) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  const count = shortlist().length;
  $('shortlist-count').textContent = count;
  $('shortlist-count').hidden = !count;
}
