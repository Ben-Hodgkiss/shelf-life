// "Not sure what to pick?": meal ideas from Claude.
import { state } from '../lib/state.js';
import { ideaList } from '../lib/idea-list.js';
import { esc } from '../lib/text.js';
import { bookById, pageText } from '../lib/library.js';
import { findRecipes } from '../lib/search.js';
import { askClaude, claudeErrors } from '../services/claude.js';
import { ideasPrompt } from '../services/prompts.js';
import { $ } from './dom.js';

$('meal-ideas-form').onsubmit = async (e) => {
  e.preventDefault();
  const mood = $('meal-ideas-mood').value,
    recipes = ideaList(findRecipes(), mood);
  $('meal-ideas-ask').disabled = true;
  $('meal-ideas').innerHTML = '<p class="thinking">Thinking...</p>';
  try {
    const d = await askClaude('ideas', ideasPrompt(recipes, mood));
    const ps = (d.picks || []).filter((p) => recipes[p.n - 1]);
    $('meal-ideas').innerHTML =
      (ps.length
        ? '<h3>From your books</h3><ul>' +
          ps
            .map((p) => {
              const r = recipes[p.n - 1];
              return `<li><b>${esc(r.t)}</b>, ${esc(bookById(r.book).full)}${r.p ? ' p.' + esc(pageText(r)) : ''}<br>${esc(p.why)}</li>`;
            })
            .join('') +
          '</ul>'
        : '') +
      ((d.own || []).length
        ? "<h3>Claude's own ideas</h3><ul>" +
          d.own.map((o) => `<li><b>${esc(o.title)}</b><br>${esc(o.how)}</li>`).join('') +
          '</ul>'
        : '') +
      `<p class="soft small">Suggested by ${esc(state.lastModel)}.</p>`;
  } catch (x) {
    $('meal-ideas').textContent =
      claudeErrors[x.code] && x.code !== 'invalid_json'
        ? claudeErrors[x.code]
        : 'No ideas came back. Try again.';
    if (x.code === 'not_granted')
      $('meal-ideas').textContent = 'Ideas need your permission to use Claude.';
  }
  $('meal-ideas-ask').disabled = false;
};
