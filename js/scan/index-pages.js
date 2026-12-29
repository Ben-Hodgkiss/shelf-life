// Index pages: which were read, in what order, and what is missing.
import { state } from '../lib/state.js';
import { identity } from '../lib/identity.js';
import { phrase } from '../lib/text.js';
import { recipeKey } from '../lib/library.js';

export const savedIndexPages = (bookId) =>
  state.batches
    .filter((batch) => batch.book === bookId)
    .flatMap((batch) =>
      (batch.idx || []).map(({ n, k, ...page }, i) => ({
        ...page,
        numbers: n,
        group: k,
        id: batch.id + '-' + i,
        saved: true,
      })),
    );

// The other way round, for saving. "scanId" keeps apart groups of pictures from different scans
export const toStored = ({ numbers, first, last, from, to, kind, group }, scanId) => ({
  n: numbers,
  first,
  last,
  from,
  to,
  kind,
  k: group + '-' + scanId,
});

const inOrder = (a, b) => a - b;
const firstNumber = (page) => page.numbers[0];
const lastNumber = (page) => page.numbers[page.numbers.length - 1];
const isContents = (page) => page.kind === 'contents';

const allPages = () => [...savedIndexPages(state.reviewBook), ...state.indexPages];

// A gap of more than this is more likely a misread number than missing pages
const biggestGap = 11;

export function missingPages(pages) {
  const missing = [],
    jumps = [];
  for (const contents of [false, true]) {
    const some = pages.filter((page) => isContents(page) === contents),
      numbers = [...new Set(some.flatMap((page) => page.numbers))].sort(inOrder);
    for (let i = 1; i < numbers.length; i++) {
      const before = numbers[i - 1],
        after = numbers[i];
      if (after - before > biggestGap) jumps.push([before, after]);
      else for (let page = before + 1; page < after; page++) missing.push(page);
    }
  }
  return { missing: missing.sort(inOrder), jumps };
}

function giveNumber(page, number) {
  page.numbers = page.pagesInPicture > 1 ? [number, number + 1] : [number];
  page.workedOut = true;
}

const needsNumber = (page) => !page.numbers.length && !page.typedIn;

// A picture without a number, filmed between two that have them, can be worked out
export function inferPageNumbers() {
  state.indexPages.sort((a, b) => a.id - b.id);
  state.indexPages.forEach((page, i) => {
    if (!needsNumber(page)) return;
    const numberedInSameFilm = (other) =>
        other?.filmId &&
        other.filmId === page.filmId &&
        other.numbers.length &&
        other.kind === page.kind,
      before = state.indexPages[i - 1],
      after = state.indexPages[i + 1];
    if (!numberedInSameFilm(after)) return;
    if (numberedInSameFilm(before)) {
      if (firstNumber(after) - lastNumber(before) - 1 === page.pagesInPicture)
        giveNumber(page, lastNumber(before) + 1);
    } else if (!i && firstNumber(after) > page.pagesInPicture)
      giveNumber(page, firstNumber(after) - page.pagesInPicture);
  });
  for (const page of state.indexPages)
    if (needsNumber(page) && !isContents(page) && page.from && page.to) numberByLetter(page);
}

// Or by where it falls in the alphabet, if the gap is just the right size
function numberByLetter(page) {
  const numbered = allPages()
    .filter((x) => x.numbers.length && !isContents(x) && x.from && x.to)
    .sort((a, b) => firstNumber(a) - firstNumber(b));
  for (let i = 1; i < numbered.length; i++) {
    const before = numbered[i - 1],
      after = numbered[i],
      next = lastNumber(before) + 1;
    if (
      firstNumber(after) - next === page.pagesInPicture &&
      phrase(before.to) <= phrase(page.from) &&
      phrase(page.to) <= phrase(after.from)
    ) {
      giveNumber(page, next);
      return;
    }
  }
}

export function indexInOrder() {
  const pages = allPages(),
    numbered = pages.filter((page) => page.numbers.length);
  return numbered.length
    ? numbered.sort((a, b) => firstNumber(a) - firstNumber(b))
    : orderByLetter(pages).list;
}

const compareWords = (a, b) => (phrase(a) < phrase(b) ? -1 : phrase(a) > phrase(b) ? 1 : 0);

// No page numbers: go by the alphabet, unless the pages overlap in a way that can't be right. Then keep the order they came in and ask
export function orderByLetter(pages) {
  if (pages.length < 2) return { list: pages, how: 'one' };
  const chosen = state.pageOrder;
  if (chosen && pages.every((page) => chosen.includes(page.id)))
    return {
      list: [...pages].sort((a, b) => chosen.indexOf(a.id) - chosen.indexOf(b.id)),
      how: 'hand',
    };
  if (pages.some((page) => isContents(page) || !page.from || !page.to))
    return {
      list: pages,
      how: new Set(pages.map((page) => page.group)).size > 1 ? 'ask' : 'film',
    };
  const sorted = [...pages].sort(
      (a, b) => compareWords(a.from, b.from) || compareWords(a.to, b.to),
    ),
    overlaps = sorted.some(
      (page, i) =>
        phrase(page.from) > phrase(page.to) || (i && phrase(sorted[i - 1].to) > phrase(page.from)),
    );
  if (overlaps) return { list: pages, how: 'ask' };
  return { list: sorted, how: sorted.some((page, i) => page !== pages[i]) ? 'sorted' : 'fine' };
}

// The same page photographed twice. Neighbouring pages can share many recipes, so numbers count for more
function samePage(a, b) {
  if (a.numbers.length || b.numbers.length)
    return (
      a.numbers.length === b.numbers.length && firstNumber(a) === firstNumber(b) && a.id !== b.id
    );
  const shared = a.titles?.filter((title) => b.titles?.includes(title)).length || 0;
  return shared > 3 && shared >= Math.min(a.titles.length, b.titles.length) * 0.9;
}

const inReview = (title) => {
  const wanted = phrase(title);
  return state.review.find(
    (r) => phrase(r.t) === wanted || (r.otherTitles || []).some((x) => phrase(x) === wanted),
  );
};

function markHeadingMissing(page) {
  for (const title of page.first) {
    const recipe = inReview(title);
    if (recipe) recipe.headingMissing = true;
  }
}

// The page just before this one, if it has been read
function pageBefore(pages, i) {
  const page = pages[i];
  let at = i - 1;
  while (at >= 0 && samePage(pages[at], page)) at--;
  const before = pages[at];
  if (!before) return null;
  const follows =
    !before.numbers.length ||
    !page.numbers.length ||
    [0, 1].includes(firstNumber(page) - lastNumber(before));
  return follows ? before : null;
}

// Gives the heading left open on one page to the recipes at the top of the next. Returns additions to recipes saved earlier
function carryHeading(before, page) {
  const additions = [],
    heading = before.last;
  if (!heading) return additions;
  for (const title of page.first) {
    const recipe = page.saved ? null : inReview(title);
    if (recipe) {
      if (!recipe.i.some((x) => phrase(x) === phrase(heading))) {
        recipe.i.push(heading);
        recipe.fromHeadings.push(heading);
      }
    } else if (page.saved && !before.saved) {
      const old = state.recipes.find((x) => x.k === recipeKey(state.reviewBook, title));
      if (old) additions.push({ ...identity(old), t: old.t, p: old.p, i: [heading], fix: true });
    }
  }
  return additions;
}

// Headings run on from one page to the next, whatever order the pictures came in. Returns ingredients to add to recipes saved earlier
export function joinHeadings() {
  inferPageNumbers();
  for (const r of state.review) {
    if (r.fromHeadings?.length) r.i = r.i.filter((x) => !r.fromHeadings.includes(x));
    r.fromHeadings = [];
    r.headingMissing = false;
  }
  const pages = indexInOrder(),
    additions = [],
    scannedBefore = state.batches.some(
      (batch) => batch.book === state.reviewBook && (batch.recipes || []).length > 4,
    );
  pages.forEach((page, i) => {
    if (!page.first.length) return;
    const before = pageBefore(pages, i);
    if (before) additions.push(...carryHeading(before, page));
    else if (!page.saved && (i > 0 || scannedBefore)) markHeadingMissing(page);
  });
  for (const page of state.indexPages) if (!pages.includes(page)) markHeadingMissing(page);
  return additions;
}

const firstLetter = (text) => phrase(text)[0] || '';
const isLetter = (x) => /[a-z]/.test(x);

export function alphabetNotes(pages) {
  if (!pages.length || pages.some((page) => isContents(page) || !page.from || !page.to)) return [];
  const spans = pages
      .map((page) => [firstLetter(page.from), firstLetter(page.to)])
      .filter(([from, to]) => isLetter(from) && isLetter(to)),
    notes = [];
  if (!spans.length) return notes;
  const lowest = spans.map(([from]) => from).sort()[0],
    highest = spans
      .map(([, to]) => to)
      .sort()
      .pop();
  if (lowest > 'c')
    notes.push(`The index starts at ${lowest.toUpperCase()}, so the first page may be missing.`);
  if (highest < 't')
    notes.push(`The index stops at ${highest.toUpperCase()}, so the last page may be missing.`);
  if (!pages.some((page) => page.numbers.length)) notes.push(...letterGaps(spans.sort()));
  return notes;
}

function letterGaps(spans) {
  const notes = [];
  let reached = spans[0][1];
  for (const [from, to] of spans.slice(1)) {
    if (from.charCodeAt(0) - reached.charCodeAt(0) > 2)
      notes.push(
        `Nothing between ${reached.toUpperCase()} and ${from.toUpperCase()}, so a page may be missing.`,
      );
    if (to > reached) reached = to;
  }
  return notes;
}
