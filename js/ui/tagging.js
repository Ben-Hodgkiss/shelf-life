// The bar along the bottom while Claude chooses tags. It shows on every screen, as leaving the app stops the work.
import { batchesWithoutTags, tagBatches } from '../services/tagger.js';
import { claudeErrors } from '../services/claude.js';
import { $ } from './dom.js';

const secondsToShowDone = 8;

// The rest talk about photos
const usefulErrors = ['rate_limited', 'session_expired'];

let queue = Promise.resolve(),
  hiding = 0;

function show(heading, more, { done, total, canCarryOn } = {}) {
  clearTimeout(hiding);
  $('tagging').hidden = false;
  $('tagging-heading').textContent = heading;
  $('tagging-more').textContent = more;
  $('tagging-bar').hidden = !total;
  $('tagging-bar').max = total || 1;
  $('tagging-bar').value = done || 0;
  $('tagging-again').hidden = $('tagging-close').hidden = !canCarryOn;
}

const recipes = (count) => `${count} ${count === 1 ? 'recipe' : 'recipes'}`;

function notFinished(count, why) {
  show(
    `${recipes(count)} still ${count === 1 ? 'needs' : 'need'} tags`,
    why || 'It stopped before it finished. The recipes themselves are saved.',
    { canCarryOn: true },
  );
}

async function run(ids) {
  let left = 0,
    total = 0;
  const progress = (done, all) => {
    left = all - done;
    total = all;
    show(`Choosing tags: ${done} of ${all}`, 'Keep Shelf Life open until this finishes.', {
      done,
      total,
    });
  };
  try {
    await tagBatches(ids, progress);
  } catch (error) {
    notFinished(left, usefulErrors.includes(error?.code) && claudeErrors[error.code]);
    return;
  }
  if (left) notFinished(left);
  else if (total) {
    show(`Tags chosen for ${recipes(total)}`, 'All done. You can leave the app now.');
    hiding = setTimeout(() => ($('tagging').hidden = true), secondsToShowDone * 1000);
  }
}

// One lot is done at a time, in turn
export function chooseTagsFor(ids) {
  queue = queue.then(() => run(ids));
  return queue;
}

export const tagEverything = () => chooseTagsFor(batchesWithoutTags().map((batch) => batch.id));

$('tagging-again').onclick = () => tagEverything();

$('tagging-close').onclick = () => ($('tagging').hidden = true);
