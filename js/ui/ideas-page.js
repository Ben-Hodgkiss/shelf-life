// The Ideas page: what the household would like the app to do next.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { nameOf } from '../services/people.js';
import { saveError } from '../services/store.js';
import { $ } from './dom.js';
import { heart } from './results.js';

const lists = [
  ['next', 'Next'],
  ['idea', 'Ideas'],
  ['done', 'Done'],
];

const likes = (idea) => Object.values(idea.likes || {}).filter(Boolean).length;
const listOf = (idea) => (lists.some(([id]) => id === idea.list) ? idea.list : 'idea');

function ideaRow(idea, open) {
  const n = likes(idea),
    mine = !!idea.likes?.[state.me],
    id = esc(idea.id);
  return `<div class="idea"><div><strong>${esc(idea.text)}</strong><span class="soft small" data-by="${esc(idea.by)}"></span></div><button data-like="${id}" aria-pressed="${mine}" aria-label="${mine ? 'Take your heart off' : 'Add your heart to'} ${esc(idea.text)}, ${n} so far">${heart.replace('role="img" aria-label="Favourite"', 'aria-hidden="true"')}${n || ''}</button><details data-id="${id}"${open ? ' open' : ''}><summary>Change</summary><div class="actions"><select data-move="${id}" aria-label="Which list">${lists.map(([l, name]) => `<option value="${l}"${l === listOf(idea) ? ' selected' : ''}>${name}</option>`).join('')}</select><button data-remove="${id}">Remove</button></div></details></div>`;
}

export function drawIdeas() {
  const open = [...$('idea-lists').querySelectorAll('details[open]')].map((d) => d.dataset.id);
  $('idea-form').hidden = !state.db;
  $('idea-lists').innerHTML = lists
    .map(([list, name]) => {
      const some = state.ideas
        .filter((i) => listOf(i) === list)
        .sort((a, b) => likes(b) - likes(a) || a.at - b.at);
      return some.length
        ? `<h2>${name}</h2>${some.map((i) => ideaRow(i, open.includes(i.id))).join('')}`
        : '';
    })
    .join('');
  for (const spot of $('idea-lists').querySelectorAll('[data-by]'))
    nameOf(spot.dataset.by)
      .then((name) => (spot.textContent = name === 'You' ? 'Your idea' : name && `From ${name}`))
      .catch(() => {});
}

async function save(change) {
  $('idea-note').textContent = '';
  try {
    await change();
    return true;
  } catch (x) {
    $('idea-note').textContent = saveError(x);
    drawIdeas();
    return false;
  }
}

$('idea-form').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('idea-new').value.trim();
  if (!text) return;
  $('idea-add').disabled = true;
  const idea = { text, list: 'idea', by: state.me, at: Date.now(), likes: {} };
  if (state.me) idea.likes[state.me] = true;
  if (await save(() => state.db.collection('ideas').add(idea))) $('idea-new').value = '';
  $('idea-add').disabled = false;
};

$('idea-lists').onclick = (e) => {
  const { like, remove } = e.target.closest('button')?.dataset || {};
  if (like && state.me) {
    const mine = !!state.ideas.find((i) => i.id === like)?.likes?.[state.me];
    save(() => state.db.doc('ideas/' + like).update({ likes: { [state.me]: !mine } }));
  }
  if (remove) {
    const b = e.target.closest('button');
    if (b.textContent === 'Remove') b.textContent = 'Tap again to remove';
    else save(() => state.db.doc('ideas/' + remove).delete());
  }
};

$('idea-lists').onchange = (e) => {
  const id = e.target.dataset.move,
    list = e.target.value;
  if (id) save(() => state.db.doc('ideas/' + id).update({ list }));
};
