// The card that opens when a recipe is tapped: where to find it, and what is known about it.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { joinFlags } from '../lib/flags.js';
import { bookById, pageText } from '../lib/library.js';
import { $ } from './dom.js';
import { openEditor } from './recipe-dialogs.js';

let open = '';

export function openRecipe(r) {
  if (!r) return;
  open = r.k;
  const f = r.full,
    b = bookById(r.book),
    list = (tag, items) =>
      `<${tag}>${(items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`,
    about = f && [f.serves && 'Serves ' + f.serves, f.time, f.by && 'By ' + f.by].filter(Boolean);
  $('card-top').style.background = b.color;
  $('card-top').className = b.light ? 'lt' : '';
  $('card-title').textContent = r.t;
  $('card-book').textContent = b.full;
  $('card-page').innerHTML = r.p ? `<small>page</small> ${esc(pageText(r))}` : '';
  $('card-body').innerHTML =
    (r.look.length ? `<p class="nb">${esc(joinFlags(r.look))}. Tap Edit to sort it.</p>` : '') +
    (about?.length ? `<p>${esc(about.join(', '))}</p>` : '') +
    (f
      ? `<h3>Ingredients</h3>${list('ul', f.ing)}<h3>Method</h3>${list('ol', f.steps)}${f.tip ? `<p>Tip: ${esc(f.tip)}</p>` : ''}`
      : `<h3>What’s in it</h3><p>${r.i.length ? esc(r.i.join(', ')) : 'The index does not say.'}</p><p class="soft sm">From the index, so check the book for the rest.</p>`) +
    (r.tags?.length
      ? `<h3>Tags</h3><div class="tags">${r.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>`
      : '');
  $('vd').showModal();
  $('vd').scrollTop = 0;
}

$('card-back').onclick = () => $('vd').close();

$('card-edit').onclick = () => {
  $('vd').close();
  openEditor(state.recipes.find((r) => r.k === open));
};
