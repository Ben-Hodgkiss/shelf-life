// The top of the review: which index pages were read, whether any are missing, and putting them in order.
import { state } from '../lib/state.js';
import { esc, pageSpan } from '../lib/text.js';
import { scanLog } from '../services/scan-log.js';
import {
  alphabetNotes,
  indexInOrder,
  joinHeadings,
  missingPages,
  orderByLetter,
  savedIndexPages,
} from '../scan/index-pages.js';
import { findings } from '../scan/checks.js';
import { $ } from './dom.js';
import { enlargeTapped, thumbnails } from './pictures-read.js';
import { drawReview } from './review.js';

// What to say when there are no page numbers, by how the pages were put in order
const orderNotes = {
  sorted: 'No page numbers on this index, so the pictures have been put in A to Z order.',
  fine: 'No page numbers on this index, but the pictures are in A to Z order.',
  hand: 'In the order you chose.',
  one: 'No page number on it.',
  ask: 'No page numbers on this index.',
  film: 'There are no page numbers or A to Z order to go by, so the pictures are in the order you added them.',
};

// Everything the panel shows, worked out before any of it is drawn
function checkIndex() {
  const pages = [...savedIndexPages(state.reviewBook), ...state.indexPages],
    numbers = [...new Set(pages.flatMap((page) => page.numbers))].sort((a, b) => a - b),
    unnumbered = state.indexPages.filter((page) => !page.numbers.length).length,
    order = numbers.length ? null : orderByLetter(pages),
    { missing, jumps } = missingPages(pages);
  return {
    numbers,
    missing,
    jumps,
    unnumbered,
    how: order?.how || 'numbers',
    canMove: !!order && pages.length > 1,
    cards: order && pages.length > 1 ? order.list : state.indexPages,
    // Without a number, a page can only be placed if some of the others have one
    toNumber: numbers.length ? unnumbered : 0,
    notes: [
      ...alphabetNotes(pages),
      ...findings.notes,
      ...jumps.map(
        ([from, to]) =>
          `The page numbers jump from ${from} to ${to}. If one was misread, correct it below.`,
      ),
    ],
  };
}

function readNote({ numbers, missing, jumps, toNumber, how, notes }) {
  if (numbers.length) {
    const complete = !missing.length && !toNumber && !jumps.length;
    return `<b>Index ${numbers.length > 1 ? 'pages' : 'page'} ${pageSpan(numbers)} read.</b>${complete ? ' None missing in between.' : ''}`;
  }
  const count = state.indexPages.length,
    complete = !notes.length && ['sorted', 'fine'].includes(how);
  return `<b>${count} index ${count > 1 ? 'pictures' : 'picture'} read.</b> ${orderNotes[how]}${complete ? ' Nothing looks missing.' : ''}`;
}

const missingNote = ({ missing }) =>
  missing.length
    ? `<p class="problem">Missing ${missing.length > 1 ? 'pages' : 'page'} ${pageSpan(missing)}</p><p>Take a photo and add it here. Any order is fine, and you can save first and add it later.</p><button data-add-photo>Add a photo</button>`
    : '';

const askOrder = ({ how }) =>
  how === 'ask'
    ? '<p class="problem">Is this the right order?</p><p>The alphabet does not settle it. Use the arrows to put the pages in book order, so ingredients that run over a page join up.</p>'
    : '';

const numberNote = ({ toNumber }) =>
  toNumber
    ? `<p class="problem">${toNumber === 1 ? 'One picture has' : toNumber + ' pictures have'} no page number. Type it in below if you know it.</p>`
    : '';

const moveButtons = (page, i, count) =>
  `<div class="move-buttons"><button data-move="${esc(page.id)}" data-by="-1" aria-label="Move page ${i + 1} earlier"${i ? '' : ' disabled'}>←</button><button data-move="${esc(page.id)}" data-by="1" aria-label="Move page ${i + 1} later"${i < count - 1 ? '' : ' disabled'}>→</button></div>`;

function pageCard(page, i, { canMove, cards }) {
  const name = page.from && page.to ? `${page.from} to ${page.to}` : `Page ${i + 1}`,
    numbers = page.numbers.length ? pageSpan(page.numbers).replace(' and ', ', ') : '';
  return `<div>${canMove ? `<p class="small"><b>${i + 1}.</b> ${esc(name)}${page.saved ? ' (saved earlier)' : ''}</p>` : ''}${thumbnails([page.id])}${canMove ? moveButtons(page, i, cards.length) : ''}${page.saved ? '' : `<input data-numbers-of="${page.id}" inputmode="text" aria-label="Page numbers of this picture" placeholder="${canMove ? 'Page, if known' : '262-263'}" value="${esc(numbers)}">`}</div>`;
}

export function drawIndexReview() {
  const box = $('review-index-pages');
  box.hidden = !state.indexPages.length;
  if (!state.indexPages.length) return;
  const check = checkIndex(),
    open =
      check.toNumber || ['ask', 'hand'].includes(check.how) || box.querySelector('details')?.open;
  scanLog().index = {
    pages: check.numbers,
    missing: check.missing,
    unnumbered: check.unnumbered,
    workedOut: state.indexPages.filter((page) => page.workedOut).length,
    second: state.log.index.second || null,
    notes: check.notes.length,
    order: check.how,
  };
  box.innerHTML = [
    `<p>${readNote(check)}</p>`,
    askOrder(check),
    state.foundAgain.length
      ? `<p>Found ${pageSpan(state.foundAgain)} by looking at the video again.</p>`
      : '',
    missingNote(check),
    ...check.notes.map((note) => `<p>${esc(note)}</p>`),
    numberNote(check),
    `<details${open ? ' open' : ''}><summary>${check.canMove ? 'Page order' : 'Page numbers'}</summary>`,
    `<div class="page-cards">${check.cards.map((page, i) => pageCard(page, i, check)).join('')}</div></details>`,
  ].join('');
}

// An index page's ID is a number if it is from this scan, and text if it was saved earlier
function movePage(id, by) {
  const order = indexInOrder().map((page) => page.id),
    from = order.findIndex((x) => String(x) === id),
    to = from + by;
  if (order[to] == null) return;
  [order[from], order[to]] = [order[to], order[from]];
  state.pageOrder = order;
  joinHeadings();
  drawReview();
  $('review-index-pages')
    .querySelector(`[data-move="${CSS.escape(id)}"][data-by="${by}"]`)
    ?.focus();
}

$('review-index-pages').onclick = (e) => {
  if (e.target.closest('[data-add-photo]')) {
    state.insertNext = null;
    $('picture-files').click();
    return;
  }
  const { move, by } = e.target.closest('button')?.dataset || {};
  if (move && !state.busy) movePage(move, +by);
  else enlargeTapped(e);
};

$('review-index-pages').onchange = (e) => {
  const page = state.indexPages.find((x) => x.id === +e.target.dataset.numbersOf);
  if (!page || state.busy) return;
  const typed = e.target.value.match(/\d+/g)?.map(Number) || [];
  page.numbers = typed.slice(0, 2).sort((a, b) => a - b);
  page.typedIn = true;
  page.workedOut = false;
  joinHeadings();
  drawReview();
};
