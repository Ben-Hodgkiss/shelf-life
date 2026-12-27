// "Check what a search covers".
import { esc } from '../lib/text.js';
import { displayNames, homeCooking, mainNameOf, searchPlan } from '../lib/foods.js';
import { $ } from './dom.js';

$('mt').innerHTML = Object.entries(homeCooking)
  .sort()
  .map(([g, v]) => `<p><b>${esc(g)}</b>: ${esc(v)}</p>`)
  .join('');

$('wf').onsubmit = (e) => {
  e.preventDefault();
  const c = $('wq').value.trim().toLowerCase();
  if (!c) return;
  const p = searchPlan(c),
    seen = new Set(),
    o = [];
  for (const x of p.wide) {
    const m = mainNameOf(x);
    if (seen.has(m) || x === p.raw.join(' ')) continue;
    seen.add(m);
    o.push(displayNames.get(m) || displayNames.get(x) || x);
  }
  o.sort((a, b) => a.split(' ').length - b.split(' ').length || a.localeCompare(b));
  $('wo').textContent = o.length
    ? `"${c}" also finds ${o.length} other names, including ${o.slice(0, 60).join(', ')}.`
    : `"${c}" only finds recipes that use that word.`;
};
