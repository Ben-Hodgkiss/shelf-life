// The "Add recipes from a book" panel: choosing a book and gathering pictures.
import { state } from '../lib/state.js';
import { esc, pageSpan } from '../lib/text.js';
import { bookById, isWholeRecipes, reviewBookId, seriesOf } from '../lib/library.js';
import { saveError } from '../services/store.js';
import { saveScanLog, scanLog } from '../services/scan-log.js';
import { checkPicture } from '../scan/frames.js';
import { filmPages } from '../scan/video.js';
import { missingPages, savedIndexPages } from '../scan/index-pages.js';
import { $ } from './dom.js';
import { drawHome } from './home.js';

export function drawBookStatus() {
  const b = bookById($('bk').value);
  $('fin').textContent = b ? (b.done ? 'Mark as not finished' : 'Mark this book as finished') : '';
  const m = b && !state.review.length ? missingPages(savedIndexPages(b.id)).miss : [];
  $('gp').hidden = !m.length;
  $('gp').textContent = m.length
    ? `Index ${m.length > 1 ? 'pages' : 'page'} ${pageSpan(m)} still missing. Add a photo any time.`
    : '';
}

export function drawBookOptions() {
  const was = $('bk').value;
  for (const id of ['bk', 'eb']) {
    const v = $(id).value,
      c = {};
    for (const r of state.recipes) c[r.book] = (c[r.book] || 0) + 1;
    const g = new Map();
    for (const b of state.books) {
      if (id === 'bk' && b.done && b.id !== state.reopenedBook && b.id !== reviewBookId()) continue;
      const k = seriesOf(b);
      g.has(k) ? g.get(k).push(b) : g.set(k, [b]);
    }
    const rest = [];
    for (const [k, l] of [...g])
      if (!k || (l.length < 2 && !l[0].series)) {
        rest.push(...l);
        g.delete(k);
      }
    if (rest.length) g.set('Other books', rest);
    $(id).innerHTML = [...g]
      .map(
        ([k, l]) =>
          `<optgroup label="${esc(k)}">${l.map((b) => `<option value="${esc(b.id)}">${b.done ? '✓ ' : ''}${esc(b.full)}${id === 'bk' && c[b.id] ? ` (${c[b.id]})` : ''}</option>`).join('')}</optgroup>`,
      )
      .join('');
    if (v && [...$(id).options].some((o) => o.value === v)) $(id).value = v;
  }
  const n = state.books.filter((b) => b.done).length,
    none = !$('bk').options.length;
  $('bk').hidden = $('xb').hidden = none;
  $('bn').textContent =
    none && state.books.length
      ? 'Every book is finished. To add more to one, tap it on the shelf at the top.'
      : n
        ? `${n} finished ${n === 1 ? 'book is' : 'books are'} hidden. To add more to one, tap it on the shelf at the top.`
        : '';
  if (
    !state.busy &&
    !state.review.length &&
    bookById($('bk').value) &&
    state.wholeRecipes !== isWholeRecipes(bookById($('bk').value)) &&
    $('bk').value !== was
  )
    setMode(!state.wholeRecipes);
}

$('bk').onchange = () => {
  if ($('bk').value !== state.reopenedBook) {
    state.reopenedBook = '';
    const v = $('bk').value;
    drawBookOptions();
    $('bk').value = v;
  }
  drawBookStatus();
  if (!state.busy) setMode(isWholeRecipes(bookById($('bk').value)));
};

$('fin').onclick = async () => {
  const b = bookById($('bk').value);
  if (!b || !state.db) return;
  try {
    const was = b.done;
    await state.db.doc('books/' + b.id).update({ done: !was });
    state.reopenedBook = '';
    drawBookOptions();
    drawHome();
    $('st').textContent = was
      ? `${b.full} is back in the list.`
      : `${b.full} is finished. Tap it on the shelf to add or change anything.`;
  } catch (x) {
    $('st').textContent = saveError(x);
  }
};

export const setMode = (w) => {
  state.wholeRecipes = w;
  $('mi').setAttribute('aria-pressed', !w);
  $('mw').setAttribute('aria-pressed', w);
  $('hi').hidden = w;
  $('hw').hidden = $('sd').hidden = !w;
  drawTray();
};

$('mi').onclick = () => state.busy || setMode(false);

$('mw').onclick = () => state.busy || setMode(true);

$('per').onchange = () => drawTray();

export const picturesPerRecipe = () => (state.wholeRecipes ? +$('per').value : 1);

export function addPicture(blob, x) {
  const t = {
    id: ++state.lastPictureId,
    blob,
    url: URL.createObjectURL(blob),
    k: state.groupNo,
    ...x,
  };
  if (state.insertAt != null) state.tray.splice(state.insertAt++, 0, t);
  else state.tray.push(t);
  scanLog().pics.found++;
  checkPicture(blob).then((n) => {
    t.note = n;
    if (/soft/.test(n)) scanLog().pics.soft++;
    if (/Blurry/.test(n)) scanLog().pics.blurry++;
    drawTray();
  });
  return t;
}

export function drawTray() {
  const n = Math.ceil(state.tray.length / picturesPerRecipe());
  $('tray').innerHTML = state.tray
    .map(
      (t, i) =>
        `<figure class="${t.bad ? 'bad' : ''}"><button class="pv" data-p="${t.id}" aria-label="Enlarge picture ${i + 1}"><img src="${t.url}" alt=""></button>${state.busy ? '' : `<button class="rm" data-t="${t.id}" aria-label="Remove picture ${i + 1}"><span>×</span></button>`}<figcaption>${state.wholeRecipes ? 'Recipe ' + (Math.floor(i / picturesPerRecipe()) + 1) + (picturesPerRecipe() > 1 ? (i % 2 ? ', back' : ', front') : '') : 'Picture ' + (i + 1)}${t.bad ? ', try again' : ''}${t.note ? `<br><b class="${t.note[0]}">${t.note}</b>` : ''}<br>Tap to enlarge</figcaption>${state.wholeRecipes && !state.busy ? `<div class="mv"><button data-l="${t.id}" aria-label="Move picture ${i + 1} earlier"${i ? '' : ' disabled'}>←</button><button data-n="${t.id}" aria-label="Add a photo after picture ${i + 1}">+</button><button data-r="${t.id}" aria-label="Move picture ${i + 1} later"${i < state.tray.length - 1 ? '' : ' disabled'}>→</button></div>` : ''}</figure>`,
    )
    .join('');
  const odd = state.wholeRecipes && state.tray.length % picturesPerRecipe();
  $('tw').hidden = !odd;
  $('tw').textContent = odd
    ? 'Odd number of pictures, so a side is missing or there is one too many. Check the pairs below.'
    : '';
  $('read').hidden = !state.tray.length || state.busy;
  $('read').textContent = state.wholeRecipes
    ? `Read ${n} ${n === 1 ? 'recipe' : 'recipes'}`
    : `Read ${n} ${n === 1 ? 'picture' : 'pictures'}`;
}

const removePicture = (id) => {
  const t = state.tray.find((x) => x.id === id);
  if (!t || state.busy) return;
  scanLog().pics.removed++;
  if (t.note && !/sharp/.test(t.note)) scanLog().pics.removedSoft++;
  URL.revokeObjectURL(t.url);
  state.tray = state.tray.filter((x) => x !== t);
  drawTray();
};

$('tray').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { t: rm, l, r, n, p } = b.dataset;
  if (rm) removePicture(+rm);
  const i = state.tray.findIndex((x) => x.id === +(l || r || n));
  if (state.busy) i;
  else if (n) {
    state.insertNext = i + 1;
    $('files').click();
  } else if (l || r) {
    const j = i + (l ? -1 : 1);
    if (state.tray[j]) {
      [state.tray[i], state.tray[j]] = [state.tray[j], state.tray[i]];
      scanLog().pics.moved++;
      drawTray();
      $('tray')
        .querySelector(`[data-${l ? 'l' : 'r'}="${l || r}"]`)
        ?.focus();
    }
  }
  if (p)
    showPicture(
      state.tray.find((x) => x.id === +p),
      true,
    );
};

export const showPicture = (t, rm) => {
  if (!t) return;
  $('pi').src = t.url;
  $('pr').dataset.t = t.id;
  $('pr').hidden = state.busy || !rm;
  $('pd').showModal();
};

$('files').onclick = () => {
  state.insertAt = state.insertNext;
  state.insertNext = null;
};

$('pc').onclick = () => $('pd').close();

$('pr').onclick = () => {
  removePicture(+$('pr').dataset.t);
  $('pd').close();
};

let failedVideos = [];

$('retry').onclick = () => gatherFiles(failedVideos);

$('files').onchange = () => gatherFiles([...$('files').files]);

async function gatherFiles(fs) {
  if (!fs.length || state.busy) return;
  state.busy = true;
  state.groupNo++;
  failedVideos = [];
  $('retry').hidden = true;
  let halt = false,
    msg = '';
  state.reading = {
    abort() {
      halt = true;
    },
  };
  $('stop').hidden = false;
  $('files').disabled = true;
  const before = state.tray.length;
  for (const f of fs) {
    if (halt) break;
    if (f.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(f.name)) {
      const V = { mb: +(f.size / 1e6).toFixed(1), type: f.type },
        t0 = Date.now();
      scanLog().videos.push(V);
      filmPages.id = state.groupNo + '-' + f.name;
      filmPages.way = '';
      filmPages.n = null;
      try {
        const log = [];
        filmPages.log = log;
        $('st').textContent = 'Opening the video';
        if (!(await filmPages(f, () => halt, log)) && !halt)
          msg = 'No still pages found. Hold each page still for about two seconds, or add photos.';
        state.films.set(filmPages.id, f);
        Object.assign(V, filmPages.v, filmPages.n, { way: filmPages.way });
      } catch {
        failedVideos.push(f);
        msg =
          'The video would not open, even after several tries. Try again, or add photos of the pages. Detail: ' +
          filmPages.log.join('; ') +
          ' (' +
          (f.type || 'no type') +
          ', ' +
          Math.round(f.size / 1e6) +
          ' MB)';
      }
      V.tries = filmPages.log.slice();
      V.took = Math.round((Date.now() - t0) / 1000);
      if (!V.way) saveScanLog();
    } else {
      scanLog().photos++;
      addPicture(f);
    }
  }
  state.insertAt = null;
  state.busy = false;
  $('stop').hidden = true;
  $('files').disabled = false;
  $('files').value = '';
  drawTray();
  $('retry').hidden = !failedVideos.length;
  const n = state.tray.length - before;
  $('st').textContent =
    msg ||
    (n
      ? `${n} ${n === 1 ? 'picture' : 'pictures'} ready. Tap each one to check nothing is cut off, then read them.`
      : '');
}
