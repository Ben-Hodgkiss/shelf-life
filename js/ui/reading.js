// Reading the pictures in the tray.
import { state } from '../lib/state.js';
import { phrase, uniqueIngredients } from '../lib/text.js';
import { bookById, isHandwritten } from '../lib/library.js';
import { askClaude, claudeErrors } from '../services/claude.js';
import { cardPrompt, indexPrompt } from '../services/prompts.js';
import { saveScanLog, scanLog } from '../services/scan-log.js';
import { filmPages, secondLook } from '../scan/video.js';
import {
  inferPageNumbers,
  joinHeadings,
  missingPages,
  savedIndexPages,
} from '../scan/index-pages.js';
import { doubts, mergeFound, needsChecking } from '../scan/checks.js';
import { $ } from './dom.js';
import { drawTray, picturesPerRecipe } from './add.js';
import { drawReview } from './review.js';

async function splitPicture(f) {
  try {
    const im = await createImageBitmap(f),
      out = [],
      wide = im.width > im.height && state.maxImages >= 4 * picturesPerRecipe();
    for (const y of [0, 0.46])
      for (const x of wide ? [0, 0.46] : [0]) {
        const w = im.width * (wide ? 0.54 : 1),
          h = im.height * 0.54,
          k = Math.min(1, 1500 / Math.max(w, h)),
          c = document.createElement('canvas');
        c.width = w * k;
        c.height = h * k;
        c.getContext('2d').drawImage(
          im,
          im.width * x,
          im.height * y,
          w,
          h,
          0,
          0,
          c.width,
          c.height,
        );
        out.push(await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92)));
      }
    return out;
  } catch {
    return [f];
  }
}

export function releasePictures() {
  for (const t of state.pictures.values()) URL.revokeObjectURL(t.url);
  state.pictures.clear();
  if (!state.tray.length) state.films.clear();
  state.indexPages = [];
  state.pageOrder = null;
  state.foundAgain = [];
  state.extraLooks = 0;
  state.fineOpen = false;
}

$('read').onclick = async () => {
  const b = bookById($('bk').value);
  if (!b && state.tray.length)
    $('st').textContent = 'Tap a book on the shelf first, or add a new one.';
  if (!b || !state.sample || !state.tray.length || state.busy) return;
  if (state.review.length && state.reviewBook !== b.id) {
    $('st').textContent = 'Save or discard the recipes below before starting another book.';
    return;
  }
  state.reviewBook = b.id;
  state.busy = true;
  const my = (state.reading = new AbortController()),
    W1 = state.wholeRecipes,
    k = picturesPerRecipe(),
    jobs = [],
    began = Date.now();
  for (let i = 0; i < state.tray.length; i += k) jobs.push(state.tray.slice(i, i + k));
  Object.assign(scanLog(), {
    book: b.id,
    mode: W1 ? (isHandwritten(b) ? 'hand' : 'cards') : 'index',
  });
  $('stop').hidden = false;
  $('files').disabled = $('bk').disabled = $('per').disabled = true;
  drawTray();
  drawReview();
  const total = jobs.length;
  let done = 0,
    msg = '',
    halt = false;
  const say = () =>
    ($('st').textContent =
      `Read ${done} of ${total}. ${state.review.length} recipes found so far. Keep this page open, and you can check them once every picture is read.`);
  say();
  const addR = (r) => {
    const o = state.review
      .filter(
        (y) => phrase(y.t) === phrase(r.t) || (y.al || []).some((a) => phrase(a) === phrase(r.t)),
      )
      .find((o) => r.full || !o.p || !r.p || o.p === r.p || o.p === r.q || o.q === r.p);
    if (!o) {
      state.review.push(r);
      return;
    }
    o.p = o.p || r.p;
    o.full = o.full || r.full;
    o.src = [...new Set([...(o.src || []), ...r.src])];
    for (const y of r.i) if (!o.i.includes(y)) o.i.push(y);
  };
  const arr = (x) => (Array.isArray(x) ? x.map(String).filter(Boolean) : []);
  const read = async (jobs, want) => {
    let next = 0;
    const work = async () => {
      while (next < jobs.length && !halt) {
        const j = jobs[next++];
        try {
          let im = [];
          for (const t of j) im.push(...(await splitPicture(t.blob)));
          if (im.length > state.maxImages) im = j.map((t) => t.blob).slice(0, state.maxImages);
          scanLog().read.sent += j.length;
          const d = await askClaude(
              W1 ? (isHandwritten(b) ? 'hand' : 'cards') : 'index',
              W1 ? cardPrompt(b.full, k) : indexPrompt(b.full),
              { images: im, signal: my.signal },
            ),
            src = j.map((t) => t.id);
          state.log.read.ok += j.length;
          state.log.model = state.lastModel;
          if (!W1) {
            const q = (Array.isArray(d?.pages) ? d.pages : [])
              .slice(0, 2)
              .map((x) => parseInt(x) || 0);
            if (q.length > 1) {
              if (q[0] && !q[1]) q[1] = q[0] + 1;
              else if (q[1] > 1 && !q[0]) q[0] = q[1] - 1;
            }
            const n = [...new Set(q.filter(Boolean))].sort((x, y) => x - y);
            if (want && !n.some((x) => want.includes(x))) {
              for (const t of j) URL.revokeObjectURL(t.url);
              continue;
            }
            state.indexPages = state.indexPages.filter((g) => g.id !== src[0]);
            state.indexPages.push({
              id: src[0],
              k: j[0].k,
              fid: j[0].fid || '',
              n,
              c: q.length || 1,
              kind: d?.kind === 'contents' ? 'contents' : 'index',
              first: arr(d?.first),
              last: String(d?.last || ''),
              from: String(d?.from || ''),
              to: String(d?.to || ''),
              ts: (Array.isArray(d?.recipes) ? d.recipes : []).map((x) => phrase(x?.[0] || '')),
            });
            if (want)
              state.foundAgain = [
                ...new Set([...state.foundAgain, ...n.filter((x) => want.includes(x))]),
              ].sort((x, y) => x - y);
            for (const x of Array.isArray(d?.refs) ? d.refs : [])
              if (Array.isArray(x) && x[0])
                state.reviewRefs[String(x[0])] = [
                  ...new Set([...(state.reviewRefs[String(x[0])] || []), ...arr(x[1])]),
                ];
          }
          for (const x of Array.isArray(d) ? d : Array.isArray(d?.recipes) ? d.recipes : []) {
            if (W1) {
              if (x && x.title)
                addR({
                  t: String(x.title),
                  p: '',
                  i: arr(x.key),
                  src,
                  full: {
                    serves: String(x.serves || ''),
                    time: String(x.time || ''),
                    ing: arr(x.ingredients),
                    steps: arr(x.steps),
                    by: String(x.by || ''),
                    tip: String(x.tips || ''),
                  },
                  warn: String(x.check || ''),
                });
            } else if (Array.isArray(x) && x[0])
              addR({
                t: String(x[0]),
                p: String(x[1] ?? ''),
                i: arr(x[2]),
                q: String(x[3] ?? ''),
                src,
              });
          }
          for (const t of j) state.pictures.set(t.id, t);
          state.tray = state.tray.filter((t) => !j.includes(t));
          if (!want) {
            done++;
            say();
          }
        } catch (e) {
          const c = e.code || 'other';
          scanLog().read.failed[c] = (state.log.read.failed[c] || 0) + 1;
          if (!want) {
            for (const t of j) t.bad = c !== 'cancelled';
            msg =
              c === 'cancelled'
                ? 'Stopped. The pages left are still here.'
                : claudeErrors[c] ||
                  'Claude could not read some pages. They are marked so you can try again.';
          }
          if (!['invalid_json', 'image_rejected', 'empty_completion', 'upstream_error'].includes(c))
            halt = true;
        }
        drawReview();
        drawTray();
      }
    };
    await Promise.all([work(), work()]);
  };
  await read(jobs);
  // Pages missing between two that came from the same video: look at that stretch again, and read at most 4 more pictures per book
  if (!W1 && !halt && state.indexPages.length) {
    inferPageNumbers();
    const { miss } = missingPages([...savedIndexPages(state.reviewBook), ...state.indexPages]),
      runs = [];
    for (const n of miss) {
      const l = runs[runs.length - 1];
      l && n === l[l.length - 1] + 1 ? l.push(n) : runs.push([n]);
    }
    const sec = { stretches: 0, sent: 0, found: 0 };
    for (const r of runs) {
      if (my.signal.aborted || halt || state.extraLooks >= 4) break;
      const A = state.indexPages.find((g) => g.n.includes(r[0] - 1)),
        B = state.indexPages.find((g) => g.n.includes(r[r.length - 1] + 1)),
        a = A && state.pictures.get(A.id),
        z = B && state.pictures.get(B.id);
      if (!a?.e || !z?.e || a.fid !== z.fid || !state.films.has(a.fid)) continue;
      sec.stretches++;
      let more = [];
      try {
        more =
          (await filmPages(
            state.films.get(a.fid),
            () => my.signal.aborted,
            [],
            secondLook(
              a,
              z,
              Math.min(4 - state.extraLooks, Math.ceil(r.length / Math.max(A.c, B.c))),
            ),
            'jump',
          )) || [];
      } catch {}
      state.extraLooks += more.length;
      sec.sent += more.length;
      if (!more.length) continue;
      $('st').textContent = 'Reading what the second look found';
      await read(
        more.map((m) => [
          { id: ++state.lastPictureId, url: URL.createObjectURL(m.blob), k: a.k, fid: a.fid, ...m },
        ]),
        r,
      );
    }
    sec.found = state.foundAgain.length;
    if (sec.stretches) scanLog().index.second = sec;
  }
  mergeFound();
  if (!W1) joinHeadings();
  for (const r of state.review) r.i = uniqueIngredients(r.i);
  state.busy = false;
  $('stop').hidden = true;
  $('files').disabled = $('bk').disabled = $('per').disabled = false;
  drawReview();
  drawTray();
  const nd = needsChecking().o.length,
    why = {};
  for (const r of state.review) for (const x of doubts(r)) why[x.k] = (why[x.k] || 0) + 1;
  state.log.read.secs += Math.round((Date.now() - began) / 1000);
  state.log.recipes = {
    removed: 0,
    ...state.log.recipes,
    found: state.review.length,
    flagged: nd,
    why,
  };
  saveScanLog();
  $('st').textContent =
    (msg ? msg + ' ' : '') +
    (state.review.length
      ? `Found ${state.review.length} ${state.review.length === 1 ? 'recipe' : 'recipes'}${done ? ', read by ' + state.log.model : ''}. ${nd ? nd + ' to look at below, then save.' : 'Save them below.'}`
      : msg
        ? ''
        : 'No recipes found in those pictures.');
};

$('stop').onclick = () => state.reading?.abort();
