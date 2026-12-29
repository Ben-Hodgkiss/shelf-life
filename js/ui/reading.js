// Reading the pictures in the tray.
import { state } from '../lib/state.js';
import { uniqueIngredients } from '../lib/text.js';
import { bookById, isHandwritten } from '../lib/library.js';
import { askClaude, claudeErrors } from '../services/claude.js';
import { cardPrompt, indexPrompt } from '../services/prompts.js';
import { saveScanLog, scanLog } from '../services/scan-log.js';
import { splitPictures } from '../scan/split.js';
import { secondLook, withVideo } from '../scan/video.js';
import {
  inferPageNumbers,
  joinHeadings,
  missingPages,
  savedIndexPages,
} from '../scan/index-pages.js';
import { addFound, doubts, mergeFound, sortReview } from '../scan/checks.js';
import { indexPageFrom, pageReferences, recipesFrom } from '../scan/replies.js';
import { $ } from './dom.js';
import { drawTray, newPicture, picturesPerRecipe } from './tray.js';
import { drawReview } from './review.js';

const say = (text) => ($('scan-status').textContent = text);

// Pictures sent to Claude at the same time
const atOnce = 2;

// The most extra pictures taken from films to find missing pages, for each book
const mostExtraLooks = 4;

// After one of these, the next picture may still work. After anything else it will not
const oneBadPicture = ['invalid_json', 'image_rejected', 'empty_completion', 'upstream_error'];

export function releasePictures() {
  for (const picture of state.pictures.values()) URL.revokeObjectURL(picture.url);
  state.pictures.clear();
  if (!state.tray.length) state.films.clear();
  state.indexPages = [];
  state.pageOrder = null;
  state.foundAgain = [];
  state.extraLooks = 0;
  state.fineOpen = false;
}

$('stop-reading').onclick = () => state.reading?.abort();

$('read-pictures').onclick = async () => {
  const book = bookById($('scan-book').value);
  if (!book && state.tray.length) say('Choose a book first, or add a new one.');
  if (!book || !state.sample || !state.tray.length || state.busy) return;
  if (state.review.length && state.reviewBook !== book.id) {
    say('Save or discard the recipes below before starting another book.');
    return;
  }
  const run = startRun(book);
  await readAll(run, run.jobs);
  if (!run.whole && !run.halted && state.indexPages.length) await lookForMissing(run);
  tidyFound(run);
  finishRun(run);
};

// Everything about this go at reading. Each job is the pictures sent together
function startRun(book) {
  const together = picturesPerRecipe(),
    jobs = [];
  for (let i = 0; i < state.tray.length; i += together)
    jobs.push(state.tray.slice(i, i + together));
  state.reviewBook = book.id;
  state.reading = new AbortController();
  const run = {
    book,
    jobs,
    together,
    whole: state.wholeRecipes,
    kind: !state.wholeRecipes ? 'index' : isHandwritten(book) ? 'hand' : 'cards',
    signal: state.reading.signal,
    began: Date.now(),
    done: 0,
    halted: false,
    problem: '',
  };
  Object.assign(scanLog(), { book: book.id, mode: run.kind });
  setBusy(true);
  sayProgress(run);
  return run;
}

function setBusy(busy) {
  state.busy = busy;
  $('stop-reading').hidden = !busy;
  $('picture-files').disabled = $('scan-book').disabled = $('sides-per-recipe').disabled = busy;
  drawReview();
  drawTray();
}

const sayProgress = (run) =>
  say(
    `Read ${run.done} of ${run.jobs.length}. ${state.review.length} recipes found so far. Keep this page open, and you can check them once every picture is read.`,
  );

// Reads each job, a few at once. "wanted" is for a second look: only pages with those numbers are kept
async function readAll(run, jobs, wanted) {
  const left = [...jobs];
  const work = async () => {
    while (left.length && !run.halted) {
      const pictures = left.shift();
      try {
        await readPictures(run, pictures, wanted);
      } catch (error) {
        readingFailed(run, pictures, error.code || 'other', wanted);
      }
      drawReview();
      drawTray();
    }
  };
  await Promise.all(Array.from({ length: atOnce }, work));
}

async function readPictures(run, pictures, wanted) {
  const images = await splitPictures(
    pictures.map((picture) => picture.blob),
    run.together,
  );
  scanLog().read.sent += pictures.length;
  const reply = await askClaude(
    run.kind,
    run.whole ? cardPrompt(run.book.full, run.together) : indexPrompt(run.book.full),
    { images, signal: run.signal },
  );
  state.log.read.ok += pictures.length;
  state.log.model = state.lastModel;
  if (!run.whole && !keepIndexPage(reply, pictures[0], wanted)) {
    for (const picture of pictures) URL.revokeObjectURL(picture.url);
    return;
  }
  const pictureIds = pictures.map((picture) => picture.id);
  for (const recipe of recipesFrom(reply, run.whole, pictureIds)) addFound(recipe);
  for (const picture of pictures) state.pictures.set(picture.id, picture);
  state.tray = state.tray.filter((picture) => !pictures.includes(picture));
  if (!wanted) {
    run.done++;
    sayProgress(run);
  }
}

// Notes which index page this is. Returns false if it is not one that was wanted
function keepIndexPage(reply, picture, wanted) {
  const page = indexPageFrom(reply, picture);
  if (wanted) {
    const found = page.numbers.filter((number) => wanted.includes(number));
    if (!found.length) return false;
    state.foundAgain = [...new Set([...state.foundAgain, ...found])].sort((a, b) => a - b);
  }
  state.indexPages = [...state.indexPages.filter((x) => x.id !== page.id), page];
  for (const [ingredient, pages] of pageReferences(reply))
    state.reviewRefs[ingredient] = [
      ...new Set([...(state.reviewRefs[ingredient] || []), ...pages]),
    ];
  return true;
}

function readingFailed(run, pictures, code, wanted) {
  const { failed } = scanLog().read;
  failed[code] = (failed[code] || 0) + 1;
  if (!oneBadPicture.includes(code)) run.halted = true;
  if (wanted) return;
  for (const picture of pictures) picture.failed = code !== 'cancelled';
  run.problem =
    code === 'cancelled'
      ? 'Stopped. The pages left are still here.'
      : claudeErrors[code] ||
        'Claude could not read some pages. They are marked so you can try again.';
}

const inRuns = (numbers) => {
  const runs = [];
  for (const number of numbers) {
    const last = runs.at(-1);
    if (last && number === last.at(-1) + 1) last.push(number);
    else runs.push([number]);
  }
  return runs;
};

// Pages missing between two that came from the same video: look at that stretch again
async function lookForMissing(run) {
  inferPageNumbers();
  const { missing } = missingPages([...savedIndexPages(state.reviewBook), ...state.indexPages]),
    second = { stretches: 0, sent: 0, found: 0 };
  for (const numbers of inRuns(missing)) {
    if (run.signal.aborted || run.halted || state.extraLooks >= mostExtraLooks) break;
    const either = pagesEitherSide(numbers);
    if (!either) continue;
    second.stretches++;
    const extra = await extraPictures(run, either, numbers.length);
    state.extraLooks += extra.length;
    second.sent += extra.length;
    if (!extra.length) continue;
    say('Reading what the second look found');
    await readAll(
      run,
      extra.map((picture) => [picture]),
      numbers,
    );
  }
  second.found = state.foundAgain.length;
  if (second.stretches) scanLog().index.second = second;
}

// The pictures just before and after some missing pages, if both are from one film that is still here
function pagesEitherSide(numbers) {
  const pageWith = (number) => state.indexPages.find((page) => page.numbers.includes(number)),
    pages = [pageWith(numbers[0] - 1), pageWith(numbers.at(-1) + 1)],
    [before, after] = pages.map((page) => page && state.pictures.get(page.id));
  if (!before?.edges || !after?.edges) return null;
  if (before.filmId !== after.filmId || !state.films.has(before.filmId)) return null;
  return { before, after, pagesInPicture: Math.max(...pages.map((page) => page.pagesInPicture)) };
}

async function extraPictures(run, { before, after, pagesInPicture }, pagesMissing) {
  const { filmId, group } = before,
    most = Math.min(mostExtraLooks - state.extraLooks, Math.ceil(pagesMissing / pagesInPicture));
  try {
    const opened = await withVideo(state.films.get(filmId), secondLook(before, after, most), {
      stopped: () => run.signal.aborted,
      jumpOnly: true,
    });
    return (opened?.result || []).map(({ blob, ...details }) =>
      newPicture(blob, { filmId, group, ...details }),
    );
  } catch {
    return [];
  }
}

function tidyFound(run) {
  mergeFound();
  if (!run.whole) joinHeadings();
  for (const r of state.review) r.i = uniqueIngredients(r.i);
}

function finishRun(run) {
  setBusy(false);
  const flagged = sortReview().toCheck.length,
    found = state.review.length,
    why = {};
  for (const r of state.review) for (const { kind } of doubts(r)) why[kind] = (why[kind] || 0) + 1;
  state.log.read.secs += Math.round((Date.now() - run.began) / 1000);
  state.log.recipes = { removed: 0, ...state.log.recipes, found, flagged, why };
  saveScanLog();
  const problem = run.problem && run.problem + ' ',
    readBy = run.done ? `, read by ${state.log.model}` : '';
  if (found)
    say(
      `${problem}Found ${found} ${found === 1 ? 'recipe' : 'recipes'}${readBy}. ${flagged ? flagged + ' to look at below, then save.' : 'Save them below.'}`,
    );
  else say(problem || 'No recipes found in those pictures.');
}
