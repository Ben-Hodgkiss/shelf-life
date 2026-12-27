// "Not sure what to pick?": meal ideas from Claude.
import { state } from '../lib/state.js';
import { esc } from '../lib/text.js';
import { bookById, pageText } from '../lib/library.js';
import { findRecipes } from '../lib/search.js';
import { tagOf } from '../lib/tags.js';
import { askClaude, claudeErrors } from '../services/claude.js';
import { $ } from './dom.js';

$('ask').onsubmit = async (e) => {
  e.preventDefault();
  const c = findRecipes().slice(0, 30),
    want = [
      state.chips.length && 'want to use up: ' + state.chips.join(', '),
      state.choices.length && 'fancy: ' + state.choices.map(tagOf).join(', '),
    ]
      .filter(Boolean)
      .join('. They ');
  $('askb').disabled = true;
  $('out').innerHTML = '<p style="margin-top:12px">Thinking...</p>';
  try {
    const d = await askClaude(
      'ideas',
      `Two people at home ${want}. ${$('mood').value ? 'They also said: ' + $('mood').value + '. ' : ''}UK kitchen.
Recipes from their own cookbooks that match, numbered:
${c.map((x, i) => `${i + 1}. ${x.r.t} (${bookById(x.r.book).full}; known ingredients: ${x.r.i.join(', ') || 'not listed'})`).join('\n') || 'none'}
Pick up to 3 that suit best, using only the numbers above, and suggest 1 or 2 simple ideas of your own not from the books. You only know the titles and listed ingredients, so don't claim details of a recipe.
Reply with only JSON: {"picks":[{"n":1,"why":"one short sentence"}],"own":[{"title":"","how":"one or two sentences"}]}`,
    );
    const ps = (d.picks || []).filter((p) => c[p.n - 1]);
    $('out').innerHTML =
      (ps.length
        ? '<h3 style="margin-top:18px">From your books</h3><ul>' +
          ps
            .map((p) => {
              const r = c[p.n - 1].r;
              return `<li><b>${esc(r.t)}</b>, ${esc(bookById(r.book).full)}${r.p ? ' p.' + esc(pageText(r)) : ''}<br>${esc(p.why)}</li>`;
            })
            .join('') +
          '</ul>'
        : '') +
      ((d.own || []).length
        ? '<h3 style="margin-top:18px">Claude\'s own ideas</h3><ul>' +
          d.own.map((o) => `<li><b>${esc(o.title)}</b><br>${esc(o.how)}</li>`).join('') +
          '</ul>'
        : '') +
      `<p class="soft sm">Suggested by ${esc(state.lastModel)}.</p>`;
  } catch (x) {
    $('out').textContent =
      claudeErrors[x.code] && x.code !== 'invalid_json'
        ? claudeErrors[x.code]
        : 'No ideas came back. Try again.';
    if (x.code === 'not_granted')
      $('out').textContent = 'Ideas need your permission to use Claude.';
  }
  $('askb').disabled = false;
};
