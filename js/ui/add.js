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
import { draw } from './views.js';

export function drawBookStatus() {
  const b = bookById($('scan-book').value);
  $('finish-book').textContent = b
    ? b.done
      ? 'Mark as not finished'
      : 'Mark this book as finished'
    : '';
  const m = b && !state.review.length ? missingPages(savedIndexPages(b.id)).miss : [];
  $('missing-pages-note').hidden = !m.length;
  $('missing-pages-note').textContent = m.length
    ? `Index ${m.length > 1 ? 'pages' : 'page'} ${pageSpan(m)} still missing. Add a photo any time.`
    : '';
}

export function drawBookOptions() {
  const was = $('scan-book').value;
  for (const id of ['scan-book', 'recipe-book']) {
    const v = $(id).value,
      c = {};
    for (const r of state.recipes) c[r.book] = (c[r.book] || 0) + 1;
    const g = new Map();
    for (const b of state.books) {
      if (id === 'scan-book' && b.done && b.id !== state.reopenedBook && b.id !== reviewBookId())
        continue;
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
          `<optgroup label="${esc(k)}">${l.map((b) => `<option value="${esc(b.id)}">${b.done ? '✓ ' : ''}${esc(b.full)}${id === 'scan-book' && c[b.id] ? ` (${c[b.id]})` : ''}</option>`).join('')}</optgroup>`,
      )
      .join('');
    if (v && [...$(id).options].some((o) => o.value === v)) $(id).value = v;
  }
  const n = state.books.filter((b) => b.done).length,
    none = !$('scan-book').options.length;
  $('scan-book').hidden = $('scan-book-edit').hidden = none;
  $('scan-book-note').textContent =
    none && state.books.length
      ? 'Every book is finished. To add more to one, open it under Your books.'
      : n
        ? `${n} finished ${n === 1 ? 'book is' : 'books are'} hidden. To add more to one, open it under Your books.`
        : '';
  if (
    !state.busy &&
    !state.review.length &&
    bookById($('scan-book').value) &&
    state.wholeRecipes !== isWholeRecipes(bookById($('scan-book').value)) &&
    $('scan-book').value !== was
  )
    setMode(!state.wholeRecipes);
}

$('scan-book').onchange = () => {
  if ($('scan-book').value !== state.reopenedBook) {
    state.reopenedBook = '';
    const v = $('scan-book').value;
    drawBookOptions();
    $('scan-book').value = v;
  }
  drawBookStatus();
  if (!state.busy) setMode(isWholeRecipes(bookById($('scan-book').value)));
};

$('finish-book').onclick = async () => {
  const b = bookById($('scan-book').value);
  if (!b || !state.db) return;
  try {
    const was = b.done;
    await state.db.doc('books/' + b.id).update({ done: !was });
    state.reopenedBook = '';
    drawBookOptions();
    draw();
    $('scan-status').textContent = was
      ? `${b.full} is back in the list.`
      : `${b.full} is finished. Open it under Your books to add or change anything.`;
  } catch (x) {
    $('scan-status').textContent = saveError(x);
  }
};

export const setMode = (w) => {
  state.wholeRecipes = w;
  $('mode-index').setAttribute('aria-pressed', !w);
  $('mode-whole').setAttribute('aria-pressed', w);
  $('help-index').hidden = w;
  $('help-whole').hidden = $('sides').hidden = !w;
  drawTray();
};

$('mode-index').onclick = () => state.busy || setMode(false);

$('mode-whole').onclick = () => state.busy || setMode(true);

$('sides-per-recipe').onchange = () => drawTray();

export const picturesPerRecipe = () => (state.wholeRecipes ? +$('sides-per-recipe').value : 1);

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
        `<figure class="${t.bad ? 'failed' : ''}"><button class="preview" data-p="${t.id}" aria-label="Enlarge picture ${i + 1}"><img src="${t.url}" alt=""></button>${state.busy ? '' : `<button class="remove" data-t="${t.id}" aria-label="Remove picture ${i + 1}"><span>×</span></button>`}<figcaption>${state.wholeRecipes ? 'Recipe ' + (Math.floor(i / picturesPerRecipe()) + 1) + (picturesPerRecipe() > 1 ? (i % 2 ? ', back' : ', front') : '') : 'Picture ' + (i + 1)}${t.bad ? ', try again' : ''}${t.note ? `<br><b class="${t.note[0]}">${t.note}</b>` : ''}<br>Tap to enlarge</figcaption>${state.wholeRecipes && !state.busy ? `<div class="move-buttons"><button data-l="${t.id}" aria-label="Move picture ${i + 1} earlier"${i ? '' : ' disabled'}>←</button><button data-n="${t.id}" aria-label="Add a photo after picture ${i + 1}">+</button><button data-r="${t.id}" aria-label="Move picture ${i + 1} later"${i < state.tray.length - 1 ? '' : ' disabled'}>→</button></div>` : ''}</figure>`,
    )
    .join('');
  const odd = state.wholeRecipes && state.tray.length % picturesPerRecipe();
  $('odd-pictures-note').hidden = !odd;
  $('odd-pictures-note').textContent = odd
    ? 'Odd number of pictures, so a side is missing or there is one too many. Check the pairs below.'
    : '';
  $('read-pictures').hidden = !state.tray.length || state.busy;
  $('read-pictures').textContent = state.wholeRecipes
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
    $('picture-files').click();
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
  $('picture-enlarged').src = t.url;
  $('picture-remove').dataset.t = t.id;
  $('picture-remove').hidden = state.busy || !rm;
  $('picture-dialog').showModal();
};

$('picture-files').onclick = () => {
  state.insertAt = state.insertNext;
  state.insertNext = null;
};

$('picture-close').onclick = () => $('picture-dialog').close();

$('picture-remove').onclick = () => {
  removePicture(+$('picture-remove').dataset.t);
  $('picture-dialog').close();
};

let failedVideos = [];

$('retry-video').onclick = () => gatherFiles(failedVideos);

$('picture-files').onchange = () => gatherFiles([...$('picture-files').files]);

async function gatherFiles(fs) {
  if (!fs.length || state.busy) return;
  state.busy = true;
  state.groupNo++;
  failedVideos = [];
  $('retry-video').hidden = true;
  let halt = false,
    msg = '';
  state.reading = {
    abort() {
      halt = true;
    },
  };
  $('stop-reading').hidden = false;
  $('picture-files').disabled = true;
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
        $('scan-status').textContent = 'Opening the video';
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
  $('stop-reading').hidden = true;
  $('picture-files').disabled = false;
  $('picture-files').value = '';
  drawTray();
  $('retry-video').hidden = !failedVideos.length;
  const n = state.tray.length - before;
  $('scan-status').textContent =
    msg ||
    (n
      ? `${n} ${n === 1 ? 'picture' : 'pictures'} ready. Tap each one to check nothing is cut off, then read them.`
      : '');
}
