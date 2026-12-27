// Downloading and restoring a backup.
import { state } from '../lib/state.js';
import { pause } from '../lib/wait.js';
import { saveError } from '../services/store.js';
import { $ } from './dom.js';

const withoutId = ({ id, ...d }) => d;

$('dl').onclick = async () => {
  if (!state.loaded) return;
  const n = new Date(),
    day = [n.getFullYear(), n.getMonth() + 1, n.getDate()]
      .map((x) => String(x).padStart(2, '0'))
      .join('-');
  try {
    await state.fileSaver.save({
      filename: `shelf-life-backup-${day}.json`,
      data: JSON.stringify(
        {
          app: 'Shelf Life',
          version: 1,
          saved: n.toISOString(),
          books: Object.fromEntries(state.books.map((b) => [b.id, withoutId(b)])),
          batches: Object.fromEntries(state.batches.map((b) => [b.id, withoutId(b)])),
          marks: state.marks,
          settings: state.settings,
          ideas: Object.fromEntries(state.ideas.map((i) => [i.id, withoutId(i)])),
        },
        null,
        1,
      ),
    });
    $('bo').textContent =
      `Backup made: ${state.books.length} books and ${state.recipes.length} recipes.`;
  } catch (e) {
    $('bo').textContent =
      e.code === 'declined'
        ? 'Backup cancelled.'
        : e.code === 'host_unavailable'
          ? 'This app cannot save files. Open the page in a browser to download the backup.'
          : 'The backup did not download. Try again in a minute.';
  }
};

$('rs').onclick = () => $('rf').click();

$('rf').onchange = async () => {
  const f = $('rf').files[0];
  $('rf').value = '';
  if (!f || !state.loaded) return;
  let d;
  try {
    d = JSON.parse(await f.text());
    if (!['Shelf Life', 'Use it up'].includes(d.app) || !d.books || !d.batches) throw 0;
  } catch {
    $('bo').textContent = 'That is not a backup from this page.';
    return;
  }
  $('rs').disabled = true;
  let n = 0;
  const c = {
    books: new Set(state.books.map((b) => b.id)),
    batches: new Set(state.batches.map((b) => b.id)),
    marks: new Set(Object.keys(state.marks)),
    settings: new Set(Object.keys(state.settings)),
    ideas: new Set(state.ideas.map((i) => i.id)),
  };
  try {
    for (const k of ['books', 'batches', 'marks', 'ideas', 'settings'])
      for (const [i, v] of Object.entries(d[k] || {})) {
        if (c[k].has(i) || !/^[\w.~:@+-]+$/.test(i) || !v || typeof v !== 'object') continue;
        await state.db.doc(k + '/' + i).set(v);
        $('bo').textContent = `Restoring: ${++n} added`;
        await pause(120);
      }
    $('bo').textContent = n
      ? 'Restored. Everything missing is back.'
      : 'Nothing was missing, so nothing changed.';
  } catch (x) {
    $('bo').textContent = saveError(x);
  }
  $('rs').disabled = false;
};
