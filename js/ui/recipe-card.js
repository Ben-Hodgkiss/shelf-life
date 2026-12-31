// The card that opens when a recipe is tapped: where to find it, and what is known about it.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { joinFlags } from '../lib/flags.js';
import { bookById, pageText } from '../lib/library.js';
import { addTag, ownTags, removeTag, shortlist, shortlistLimit, tidyTag } from '../lib/marks.js';
import { BARE_BONES, FULL_RECIPE, MAIN_INGREDIENTS } from '../lib/quality.js';
import { usedElsewhere } from '../lib/surprise.js';
import { isKnownTag, tagGroups } from '../lib/tags.js';
import { nameOf } from '../services/people.js';
import { saveError, saveMark } from '../services/store.js';
import { $ } from './dom.js';
import { levelBar } from './level-bar.js';
import { offerPageScan } from './page-scan.js';
import { openEditor } from './recipe-dialogs.js';
import { bookmark, heart } from './results.js';
import { clearSearch, draw, show } from './views.js';

let open = '';
const current = () => state.recipes.find((r) => r.k === open);

// Each ingredient, to tap for other recipes that use it. One that nothing else uses is only words
const useUp = (r) =>
  `<div class="tags use-up">${r.i
    .map((x) =>
      usedElsewhere(r, x)
        ? `<button data-use="${esc(x)}">${esc(x)}</button>`
        : `<span>${esc(x)}</span>`,
    )
    .join('')}</div>`;

const howMuch = {
  [FULL_RECIPE]: 'We have the full recipe',
  [MAIN_INGREDIENTS]: 'We have the main ingredients',
  [BARE_BONES]: 'We only have the bare bones',
};

// "another" is for a recipe picked at random, which can be swapped for the next
export function openRecipe(r, another = false) {
  if (!r) return;
  open = r.k;
  const f = r.full,
    b = bookById(r.book),
    list = (tag, items) =>
      `<${tag}>${(items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`,
    about = f && [f.serves && 'Serves ' + f.serves, f.time, f.by && 'By ' + f.by].filter(Boolean);
  $('card-top').style.background = b.color;
  $('card-top').className = b.light ? 'pale' : '';
  $('card-title').textContent = r.t;
  $('card-book').textContent = b.full;
  $('card-page').innerHTML = r.p ? `<small>page</small> ${esc(pageText(r))}` : '';
  $('card-body').innerHTML =
    `<p class="level">${levelBar(r.level)}${howMuch[r.level]}</p>` +
    (r.look.length
      ? `<p class="warning">${esc(joinFlags(r.look))}. Tap Edit to sort it.</p>`
      : '') +
    (about?.length ? `<p>${esc(about.join(', '))}</p>` : '') +
    (f
      ? `<h3>Ingredients</h3>${list('ul', f.ing)}<h3>Method</h3>${list('ol', f.steps)}${f.tip ? `<p>Tip: ${esc(f.tip)}</p>` : ''}${r.i.length ? `<h3>Use up the rest</h3><p class="soft small">Tap one to see what else uses it.</p>${useUp(r)}` : ''}`
      : `<h3>What’s in it</h3>${r.i.length ? `<p class="soft small">Tap one to see what else uses it.</p>${useUp(r)}` : '<p>The index does not say.</p>'}<p class="soft small">${r.level === BARE_BONES ? 'The index says very little, so check the book.' : 'From the index, so check the book for the rest.'}</p>`);
  drawMarks();
  drawHistory(r);
  offerPageScan(r);
  $('card-note').textContent = '';
  $('tag-new').value = '';
  $('card-another').hidden = !another;
  if (!$('recipe-card').open) $('recipe-card').showModal();
  $('recipe-card').scrollTop = 0;
}

const howAdded = {
  index: 'Scanned from the index',
  card: 'Scanned',
  photo: 'Full recipe photographed',
  typed: 'Typed in',
};

const shortDate = (at) =>
  new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

async function describe({ how, by, at }) {
  const name = await nameOf(by).catch(() => ''),
    who = name === 'You' ? 'you' : name;
  return `${howAdded[how]}${who ? ' by ' + who : ''} on ${shortDate(at)}.`;
}

// Who added the recipe, and who added the rest of it later. Names take a moment to look up
async function drawHistory(r) {
  $('card-history').textContent = '';
  const lines = await Promise.all([r.added, r.completed].filter(Boolean).map(describe));
  if (open === r.k) $('card-history').textContent = lines.join(' ');
}

$('card-back').onclick = () => $('recipe-card').close();

$('card-body').onclick = (e) => {
  const use = e.target.closest('button')?.dataset.use;
  if (!use) return;
  clearSearch();
  state.chips = [use.toLowerCase()];
  $('recipe-card').close();
  show('results');
  window.scrollTo(0, 0);
};

$('card-edit').onclick = () => {
  $('recipe-card').close();
  openEditor(current());
};

const notForUs =
  '<svg class="no-entry" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/></svg>';

// Who put it on the shortlist or in the favourites. Names take a moment to look up
async function drawWho({ k, fav, shortlisted, hidden }) {
  $('card-who').textContent = hidden ? 'Left out of every search.' : '';
  if (hidden) return;
  const find = (stamped) => stamped && nameOf(stamped.by).catch(() => ''),
    [lister, fan] = await Promise.all([find(shortlisted), find(fav)]),
    now = current();
  if (open !== k || !now) return;
  $('card-who').textContent = [
    lister && now.shortlisted && `${lister} shortlisted this.`,
    fan && now.fav && `${fan} added this to your favourites.`,
  ]
    .filter(Boolean)
    .join(' ');
}

// The shortlist, the heart, "Not for us" and the tags
function drawMarks() {
  const r = current(),
    can = !!(r?.id && state.db);
  $('card-marks').hidden = $('card-tags').hidden = !can;
  if (!can) return;
  const { fav, hidden, shortlisted } = r;
  $('card-shortlist').innerHTML = `${bookmark}Shortlist`;
  $('card-shortlist').setAttribute('aria-pressed', !!shortlisted);
  $('card-stamp').hidden = !hidden;
  $('card-fav').innerHTML = `${heart}Favourite`;
  $('card-fav').setAttribute('aria-pressed', !!fav);
  $('card-hide').innerHTML = `${notForUs}${hidden ? 'Bring back' : 'Not for us'}`;
  $('card-hide').setAttribute('aria-pressed', !!hidden);
  drawWho(r);
  $('tag-list').innerHTML = r.shown
    .map(
      (t) =>
        `<button data-tag="${esc(t)}" class="${isKnownTag(t) ? '' : 'own'}" aria-label="Take off ${esc(t)}">${esc(t)} ×</button>`,
    )
    .join('');
  $('tag-help').hidden = !r.shown.some((t) => !isKnownTag(t));
  $('tag-ideas').innerHTML = [...ownTags(), ...Object.values(tagGroups).flat()]
    .filter((t) => !r.shown.includes(t))
    .map((t) => `<option value="${esc(t)}">`)
    .join('');
}

async function mark(change) {
  const r = current();
  if (!r?.id) return;
  $('card-note').textContent = '';
  const saved = saveMark(r.id, change);
  drawMarks();
  try {
    await saved;
  } catch (x) {
    $('card-note').textContent = saveError(x);
    drawMarks();
  }
}

const stamp = () => ({ by: state.me, at: Date.now() });

$('card-shortlist').onclick = () => {
  if (current().shortlisted) mark({ shortlist: null });
  else if (shortlist().length < shortlistLimit) mark({ shortlist: stamp(), hide: null });
  else
    $('card-note').textContent =
      `The shortlist is full, at ${shortlistLimit}. Take one off on the Shortlist page first.`;
};

$('card-fav').onclick = () => mark(current().fav ? { fav: null } : { fav: stamp(), hide: null });

$('card-hide').onclick = () =>
  mark(current().hidden ? { hide: null } : { hide: stamp(), fav: null, shortlist: null });

$('tag-list').onclick = (e) => {
  const tag = e.target.closest('button')?.dataset.tag;
  if (!tag) return;
  mark(removeTag(current(), tag));
  $('tag-new').focus({ preventScroll: true });
};

$('tag-form').onsubmit = (e) => {
  e.preventDefault();
  const tag = tidyTag($('tag-new').value);
  $('tag-new').value = '';
  if (tag && !current().shown.includes(tag)) mark(addTag(current(), tag));
};

// Whatever changed on the card shows in the list behind it
$('recipe-card').addEventListener('close', () => {
  $('recipe-card').classList.remove('dealt');
  offerPageScan(null);
  draw();
});
