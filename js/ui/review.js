// Checking scanned recipes, then saving them.
import { state } from '../lib/state.js';
import { esc, pageSpan, splitLines, splitList } from '../lib/text.js';
import { NEEDS_LOOK } from '../lib/flags.js';
import { identity } from '../lib/identity.js';
import { bookById, recipeKey } from '../lib/library.js';
import { removeRecipe, saveError } from '../services/store.js';
import { tagBatches } from '../services/tagger.js';
import { saveScanLog, scanLog } from '../services/scan-log.js';
import {
  alphabetNotes,
  indexInOrder,
  joinHeadings,
  missingPages,
  orderByLetter,
  savedIndexPages,
} from '../scan/index-pages.js';
import { doubts, findings, needsChecking, settlePage, survey } from '../scan/checks.js';
import { $ } from './dom.js';
import { pageChoices } from './page-choice.js';
import { drawBookStatus, showPicture } from './add.js';
import { releasePictures } from './reading.js';

// Each unreadable word, shown in its sentence. Tapping one goes to it in the text box
export function unreadableWords(fs) {
  let o = '';
  for (const [id, l] of fs) {
    const v = (l || []).join('\n');
    let n = 0,
      at = -1;
    while ((at = v.indexOf('[?]', at + 1)) >= 0) {
      const a = v.lastIndexOf('\n', at) + 1,
        z = v.indexOf('\n', at),
        e = z < 0 ? v.length : z,
        x = Math.max(a, at - 45),
        y = Math.min(e, at + 45);
      o += `<button type="button" class="unread-word" data-j="${id}" data-n="${n++}">${x > a ? '...' : ''}${esc(v.slice(x, at))}<mark>[?]</mark>${esc(v.slice(at + 3, y))}${y < e ? '...' : ''}</button>`;
    }
  }
  return o;
}

export function jumpToWord(e) {
  const b = e.target.closest('[data-j]');
  if (!b) return false;
  const t = $(b.dataset.j);
  let at = -1;
  for (let i = 0; i <= +b.dataset.n; i++) {
    const x = t.value.indexOf('[?]', at + 1);
    if (x < 0) break;
    at = x;
  }
  t.focus();
  if (at >= 0) {
    t.setSelectionRange(at, at + 3);
    const n = t.value.slice(0, at).length / Math.max(1, t.value.length);
    t.scrollTop = n * t.scrollHeight - t.clientHeight / 2;
  }
  t.scrollIntoView({ block: 'center' });
  return true;
}

function drawIndexPages() {
  const box = $('review-index-pages');
  box.hidden = !state.indexPages.length;
  if (!state.indexPages.length) return;
  const a = [...savedIndexPages(state.reviewBook), ...state.indexPages],
    num = [...new Set(a.flatMap((g) => g.n))].sort((x, y) => x - y),
    { miss, jumps } = missingPages(a),
    un = num.length ? state.indexPages.filter((g) => !g.n.length) : [],
    az = num.length ? null : orderByLetter(a),
    mv = az && a.length > 1,
    cards = mv ? az.list : state.indexPages,
    notes = [
      ...alphabetNotes(a),
      ...findings.notes,
      ...jumps.map(
        ([x, y]) =>
          `The page numbers jump from ${x} to ${y}. If one was misread, correct it below.`,
      ),
    ];
  scanLog().index = {
    pages: num,
    missing: miss,
    unnumbered: state.indexPages.filter((g) => !g.n.length).length,
    workedOut: state.indexPages.filter((g) => g.inf).length,
    second: state.log.index.second || null,
    notes: notes.length,
    order: az ? az.how : 'numbers',
  };
  box.innerHTML = `<p>${num.length ? `<b>Index ${num.length > 1 ? 'pages' : 'page'} ${pageSpan(num)} read.</b>${miss.length || un.length || jumps.length ? '' : ' None missing in between.'}` : `<b>${state.indexPages.length} index ${state.indexPages.length > 1 ? 'pictures' : 'picture'} read.</b> ${{ sorted: 'No page numbers on this index, so the pictures have been put in A to Z order.', fine: 'No page numbers on this index, but the pictures are in A to Z order.', hand: 'In the order you chose.', one: 'No page number on it.' }[az.how] || (az.how === 'film' ? 'There are no page numbers or A to Z order to go by, so the pictures are in the order you added them.' : 'No page numbers on this index.')}${notes.length || !['sorted', 'fine'].includes(az.how) ? '' : ' Nothing looks missing.'}`}</p>${az?.how === 'ask' ? '<p class="problem">Is this the right order?</p><p>The alphabet does not settle it. Use the arrows to put the pages in book order, so ingredients that run over a page join up.</p>' : ''}${state.foundAgain.length ? `<p>Found ${pageSpan(state.foundAgain)} by looking at the video again.</p>` : ''}${miss.length && !state.busy ? `<p class="problem">Missing ${miss.length > 1 ? 'pages' : 'page'} ${pageSpan(miss)}</p><p>Take a photo and add it here. Any order is fine, and you can save first and add it later.</p><button data-ph>Add a photo</button>` : ''}${notes.map((n) => `<p>${esc(n)}</p>`).join('')}${un.length ? `<p class="problem">${un.length === 1 ? 'One picture has' : un.length + ' pictures have'} no page number. Type it in below if you know it.</p>` : ''}<details${un.length || az?.how === 'ask' || az?.how === 'hand' || box.querySelector('details')?.open ? ' open' : ''}><summary>${mv ? 'Page order' : 'Page numbers'}</summary><div class="page-cards">${cards.map((g, i) => `<div>${mv ? `<p class="small"><b>${i + 1}.</b> ${esc(g.from && g.to ? g.from + ' to ' + g.to : 'Page ' + (i + 1))}${g.saved ? ' (saved earlier)' : ''}</p>` : ''}${thumbs([g.id])}${mv ? `<div class="move-buttons"><button data-o="${esc(g.id)}" data-d="-1" aria-label="Move page ${i + 1} earlier"${i ? '' : ' disabled'}>←</button><button data-o="${esc(g.id)}" data-d="1" aria-label="Move page ${i + 1} later"${i < cards.length - 1 ? '' : ' disabled'}>→</button></div>` : ''}${g.saved ? '' : `<input data-pg="${g.id}" inputmode="text" aria-label="Page numbers of this picture" placeholder="${mv ? 'Page, if known' : '262-263'}" value="${esc(g.n.length ? pageSpan(g.n).replace(' and ', ', ') : '')}">`}</div>`).join('')}</div></details>`;
}

$('review-index-pages').onclick = (e) => {
  if (e.target.closest('[data-ph]')) {
    state.insertNext = null;
    $('picture-files').click();
    return;
  }
  const o = e.target.closest('[data-o]');
  if (o && !state.busy) {
    const l = indexInOrder().map((g) => g.id),
      i = l.findIndex((x) => String(x) === o.dataset.o),
      j = i + +o.dataset.d;
    if (l[j] != null) {
      [l[i], l[j]] = [l[j], l[i]];
      state.pageOrder = l;
      joinHeadings();
      drawReview();
      $('review-index-pages')
        .querySelector(`[data-o="${o.dataset.o}"][data-d="${o.dataset.d}"]`)
        ?.focus();
    }
    return;
  }
  peekPicture(e);
};

$('review-index-pages').onchange = (e) => {
  const g = state.indexPages.find((x) => x.id === +e.target.dataset.pg);
  if (!g || state.busy) return;
  const m = e.target.value.match(/\d+/g)?.map(Number) || [];
  g.n = m.length > 1 ? [m[0], m[1]].sort((a, b) => a - b) : m;
  g.set = true;
  g.inf = false;
  joinHeadings();
  drawReview();
};

const thumbs = (ids) => {
  const l = (ids || []).filter((i) => state.pictures.has(i));
  return l.length
    ? `<div class="thumbnails">${l.map((i) => `<button data-z="${i}" aria-label="Enlarge the picture"><img src="${state.pictures.get(i).url}" alt="The picture this came from"></button>`).join('')}</div>`
    : '';
};

const peekPicture = (e) => {
  const b = e.target.closest('[data-z]');
  if (b) showPicture(state.pictures.get(+b.dataset.z));
  return !!b;
};

const doubtList = (r) => {
  const d = doubts(r),
    i = state.review.indexOf(r);
  return d.length
    ? d.map((x) => `<b>${esc(x.m)}</b>`).join('') +
        (r.full
          ? unreadableWords([
              ['g' + i, r.full.ing],
              ['s' + i, r.full.steps],
            ])
          : '')
    : '<b class="sorted">Sorted</b>';
};

export function drawReview() {
  $('review').hidden = state.busy || (!state.review.length && !state.indexPages.length);
  if (state.busy) return;
  survey();
  drawIndexPages();
  const { o: nd, seen } = needsChecking(),
    ok = [];
  state.review.forEach((r, i) => {
    if (!seen.has(r) && !doubts(r).length) ok.push([r, i]);
  });
  const dup = state.review.filter((r) =>
    findings.saved.has(recipeKey(state.reviewBook, r.t)),
  ).length;
  $('review-heading').textContent =
    `${state.review.length} ${state.review.length === 1 ? 'recipe' : 'recipes'} from ${bookById(state.reviewBook)?.full || ''}`;
  const full = (r, i, l) =>
    r.full
      ? `${l ? `<label for="g${i}">Ingredients in full</label>` : ''}<textarea id="g${i}" data-f="ing" data-i="${i}" rows="6" aria-label="Full ingredients"${l && /\[\?\]/.test(r.full.ing.join()) ? ' class="in-doubt"' : ''}>${esc(r.full.ing.join('\n'))}</textarea>${l ? `<label for="s${i}">Method</label>` : ''}<textarea id="s${i}" data-f="steps" data-i="${i}" rows="8" aria-label="Method"${l && /\[\?\]/.test(r.full.steps.join()) ? ' class="in-doubt"' : ''}>${esc(r.full.steps.join('\n'))}</textarea>`
      : '';
  $('review-recipes').innerHTML =
    (dup
      ? `<p class="merge-note">${dup} of these ${dup === 1 ? 'is' : 'are'} already in the book and will be merged, not added twice.</p>`
      : '') +
    (nd.length
      ? `<h3>${nd.length} ${nd.length === 1 ? 'needs' : 'need'} a look</h3>` +
        nd
          .map(([r, i, at]) => {
            if (at.length)
              return `<div class="card"><div class="card-head">${thumbs([...new Set(at.flatMap((o) => o.rs).flatMap((x) => x.src || []))])}<div class="card-doubts"><strong>${esc(r.t)}</strong><br>Listed on pages ${esc(pageSpan(at.map((o) => +o.p || o.p).sort((a, b) => a - b)))}</div></div><div>${pageChoices(at, state.reviewBook, r.t, `data-group="${i}"`)}</div></div>`;
            const f = new Set(doubts(r).map((x) => x.f)),
              c = (x) => (f.has(x) ? ' in-doubt' : '');
            return `<div class="card"><div class="card-head">${thumbs(r.src)}<div class="card-doubts" id="d${i}">${doubtList(r)}</div></div><label class="title-field" for="t${i}">Recipe</label>${r.full ? '' : `<label class="page-field" for="p${i}">Page</label>`}<input id="t${i}" class="${r.full ? '' : 'title-field'}" data-f="t" data-i="${i}" value="${esc(r.t)}">${r.full ? '' : `<input id="p${i}" class="page-field${c('p')}" data-f="p" data-i="${i}" value="${esc(r.p)}">`}<label for="i${i}">${r.full ? 'Ingredients to search by' : 'Ingredients'}</label><input id="i${i}" class="${c('i')}" data-f="i" data-i="${i}" value="${esc(r.i.join(', '))}">${full(r, i, true)}<div class="buttons"><button data-ok="${i}">Looks right</button><button class="plain-button" data-x="${i}">Remove this recipe</button></div></div>`;
          })
          .join('')
      : '') +
    (ok.length
      ? `<details id="review-fine"${state.fineOpen ? ' open' : ''}><summary>${nd.length ? ok.length + (ok.length === 1 ? ' looks' : ' look') + ' fine' : ok.length === 1 ? 'It looks fine' : 'All ' + ok.length + ' look fine'}</summary>${ok.map(([r, i]) => `<div class="fine-row"><input id="t${i}" data-f="t" data-i="${i}" aria-label="Recipe" value="${esc(r.t)}"><input id="p${i}" data-f="p" data-i="${i}" aria-label="Page" value="${esc(r.p)}"><button data-x="${i}" aria-label="Remove ${esc(r.t)}">×</button><input id="i${i}" class="ingredients-field" data-f="i" data-i="${i}" aria-label="Ingredients" placeholder="Ingredients" value="${esc(r.i.join(', '))}">${full(r, i)}</div>`).join('')}</details>`
      : '');
  $('save-recipes').hidden = !state.review.length;
  $('save-recipes').textContent = nd.length
    ? `Save all ${state.review.length}, keep ${nd.length} flagged`
    : 'Save these recipes';
  if ($('review-fine')) $('review-fine').ontoggle = () => (state.fineOpen = $('review-fine').open);
  drawBookStatus();
}

$('review-recipes').oninput = (e) => {
  const d = e.target.dataset;
  const r = state.review[d.i];
  if (!r) return;
  r.ed = true;
  if (d.f === 'ing' || d.f === 'steps') r.full[d.f] = splitLines(e.target.value);
  else r[d.f] = d.f === 'i' ? splitList(e.target.value) : e.target.value.trim();
  survey();
  const x = $('d' + d.i);
  if (x) x.innerHTML = doubtList(r);
};

$('review-recipes').onclick = (e) => {
  if (jumpToWord(e) || peekPicture(e)) return;
  const c = e.target.closest('[data-group]');
  if (c && !state.busy) {
    settlePage(+c.dataset.group, c.dataset.page);
    drawReview();
    ($('review-recipes').querySelector('.card button:not([data-z])') || $('save-recipes')).focus({
      preventScroll: true,
    });
    return;
  }
  const { x, ok } = e.target.dataset;
  if (state.busy) return;
  if (x) {
    state.review.splice(+x, 1);
    scanLog().recipes.removed = (state.log.recipes.removed || 0) + 1;
    drawReview();
  }
  if (ok) {
    state.review[+ok].ok = true;
    scanLog().recipes.cleared = (state.log.recipes.cleared || 0) + 1;
    drawReview();
    ($('review-recipes').querySelector('.card input') || $('save-recipes')).focus({
      preventScroll: true,
    });
  }
};

const finishReview = (how) => {
  if (state.log) {
    state.log.outcome = how;
    saveScanLog();
    state.log = null;
  }
  releasePictures();
};

$('discard-recipes').onclick = () => {
  if (state.busy) return;
  finishReview('discarded');
  state.review = [];
  state.reviewRefs = {};
  drawReview();
  $('scan-status').textContent = 'Discarded.';
};

// The recipes are already saved, so if this fails they just wait under Manage books for another go
const tagInBackground = async (made) => {
  const saved = $('scan-status').textContent;
  $('scan-status').textContent = saved + ' Choosing tags for the new ones.';
  try {
    await tagBatches(made);
  } catch {}
  if ($('scan-status').textContent.startsWith(saved)) $('scan-status').textContent = saved;
};

$('save-recipes').onclick = async () => {
  if (!state.db) return;
  if (state.busy) {
    $('scan-status').textContent = 'Still reading. Save once it has finished.';
    $('scan-status').scrollIntoView({ block: 'center' });
    return;
  }
  $('save-recipes').disabled = true;
  state.review = state.review.filter((r) => r.t.trim());
  survey();
  const tot = state.review.length,
    more = state.indexPages.length ? joinHeadings() : [],
    rs = state.review.map((r) => {
      const d = doubts(r)
          .filter((x) => x.k !== 'twice')
          .map((x) => x.m),
        k = r.over || recipeKey(state.reviewBook, r.t),
        o = {
          ...identity(state.recipes.find((x) => x.k === k)),
          t: r.t,
          p: r.p,
          i: r.i,
          q: r.q || '',
        };
      if (r.ps) o.ps = r.ps;
      if (r.full) o.full = r.full;
      if (d.length || r.ok) o.look = d;
      return o;
    }),
    nd = needsChecking().o.length,
    all = [...state.review],
    over = state.review.filter((r) => r.over).map((r) => r.over),
    made = [];
  let idx = state.indexPages.map(({ n, first, last, from, to, kind, k }) => ({
    n,
    first,
    last,
    from,
    to,
    kind,
    k: String(k) + '-' + (state.log?.at || Date.now()),
  }));
  Object.assign(scanLog().recipes, {
    edited: state.review.filter((r) => r.ed).length,
    saved: tot,
    savedFlagged: nd,
  });
  try {
    const z = rs.some((r) => r.full) ? 20 : 300;
    let at = 0;
    while (at < rs.length) {
      const d = {
        book: state.reviewBook,
        recipes: [...rs.slice(at, at + z), ...(at ? [] : more)],
        refs: state.reviewRefs,
        added: Date.now(),
      };
      if (idx.length) d.idx = idx;
      made.push((await state.db.collection('batches').add(d)).id);
      state.reviewRefs = {};
      idx = [];
      const gone = all.slice(at, at + z);
      at += z;
      state.review = state.review.filter((r) => !gone.includes(r));
      state.indexPages = [];
    }
    for (const k of over) await removeRecipe(k, made);
    finishReview('saved');
    state.review = [];
    drawReview();
    $('scan-status').textContent =
      `Saved ${tot} ${tot === 1 ? 'recipe' : 'recipes'}. ${nd ? `${nd} still flagged, under "${NEEDS_LOOK}" at the top of this page.` : 'Ready to search.'}`;
    if (state.sample) tagInBackground(made);
  } catch (x) {
    $('scan-status').textContent = saveError(x);
    drawReview();
  }
  $('save-recipes').disabled = false;
  $('scan-status').scrollIntoView({ block: 'center' });
};
