// "Photograph the page" on a recipe card: reads the full recipe from the book, for checking in the
// edit form. The photos are only ever in memory. What is saved is the text, once it has been checked.
import { state } from '../lib/state.js';
import { esc, phrase, uniqueIngredients } from '../lib/text.js';
import { tidyIngredients, usualWording } from '../lib/tidy.js';
import { bookById, isHandwritten, isWholeRecipes, pageText } from '../lib/library.js';
import { askClaude, claudeErrors } from '../services/claude.js';
import { pagePrompt } from '../services/prompts.js';
import { logPageScan } from '../services/scan-log.js';
import { checkPicture } from '../scan/frames.js';
import { textList } from '../scan/replies.js';
import { splitPictures } from '../scan/split.js';
import { showPicture } from './tray.js';
import { $ } from './dom.js';
import { openRecipe } from './recipe-card.js';
import { openEditor } from './recipe-dialogs.js';

let recipe = null,
  shots = [],
  reading = null;

const most = () => Math.min(4, state.maxImages);

const release = (list) => list.forEach((s) => URL.revokeObjectURL(s.url));

// Starts afresh for the recipe on the card, or for none when the card closes
export function offerPageScan(r) {
  reading?.abort();
  reading = null;
  release(shots);
  shots = [];
  recipe = r;
  $('card-scan').hidden = !(
    r?.id &&
    !r.full &&
    state.db &&
    state.sample &&
    !$('scan-pictures').hidden
  );
  say('');
  drawShots();
}

const say = (text) => ($('scan-note').textContent = text);

const thumbnails = (list, remove) =>
  list
    .map(
      (s, i) =>
        `<figure><button type="button" data-shot="${i}" aria-label="Enlarge photo ${i + 1}"><img src="${s.url}" alt=""></button>${remove ? `<button type="button" class="take-off" data-off="${i}" aria-label="Remove photo ${i + 1}">×</button>` : ''}${s.note && !/sharp/.test(s.note) ? `<figcaption>${esc(s.note)}</figcaption>` : ''}</figure>`,
    )
    .join('');

function drawShots() {
  $('scan-shots').innerHTML = thumbnails(shots, !reading);
  $('scan-add').textContent = shots.length ? 'Add another photo' : 'Photograph the page';
  $('scan-pick').hidden = !!reading || shots.length >= most();
  $('scan-read').hidden = !shots.length || !!reading;
  $('scan-stop').hidden = !reading;
}

$('scan-files').onchange = () => {
  const files = [...$('scan-files').files],
    room = most() - shots.length;
  $('scan-files').value = '';
  if (!recipe || reading) return;
  for (const blob of files.slice(0, room)) {
    const s = { blob, url: URL.createObjectURL(blob), note: '' };
    shots.push(s);
    checkPicture(blob).then((note) => {
      s.note = note || '';
      if (shots.includes(s)) drawShots();
    });
  }
  say(
    files.length > room
      ? `Only ${most()} photos can be read at once.`
      : 'If the recipe runs on to another page, add that too.',
  );
  drawShots();
};

const enlarge = (e, list) => {
  const n = e.target.closest('[data-shot]')?.dataset.shot;
  if (n) showPicture(list[n]);
};

$('scan-shots').onclick = (e) => {
  const off = e.target.closest('[data-off]')?.dataset.off;
  if (!off) return enlarge(e, shots);
  release(shots.splice(off, 1));
  say('');
  drawShots();
};

function understand(d) {
  const x = Array.isArray(d) ? d[0] : d,
    text = (v) => String(v || '').trim(),
    ing = textList(x?.ingredients),
    steps = textList(x?.steps);
  if (!ing.length && !steps.length) throw { code: 'no_recipe' };
  return {
    full: { serves: text(x.serves), time: text(x.time), ing, steps, by: '', tip: text(x.tips) },
    key: textList(x.key),
    notes: [
      x.same === false &&
        `The page says "${text(x.title)}". Check it is the right recipe before saving.`,
      text(x.check),
    ].filter(Boolean),
  };
}

$('scan-read').onclick = async () => {
  if (!recipe || !shots.length || reading) return;
  const r = recipe,
    b = bookById(r.book),
    my = (reading = new AbortController()),
    began = Date.now(),
    log = (outcome) =>
      logPageScan({
        book: b.id,
        photos: shots.length,
        model: state.lastModel,
        outcome,
        secs: Math.round((Date.now() - began) / 1000),
      });
  say('Reading the recipe. This can take a minute, so keep it open.');
  drawShots();
  try {
    const images = await splitPictures(shots.map((s) => s.blob)),
      d = await askClaude(
        isWholeRecipes(b) && isHandwritten(b) ? 'hand' : 'cards',
        pagePrompt(b.full, r.t, pageText(r), shots.length),
        { images, signal: my.signal },
      );
    if (my.signal.aborted) return;
    const found = understand(d);
    log('read');
    reading = null;
    const kept = shots;
    shots = []; // the edit form has them now
    $('recipe-card').close();
    check(r, found, kept);
  } catch (e) {
    if (reading !== my) return;
    reading = null;
    const c = e?.code || 'other';
    log(c);
    say(
      c === 'cancelled'
        ? 'Stopped. Your photos are still here.'
        : c === 'no_recipe'
          ? 'No recipe found in that photo. Check it shows the ingredients and the method.'
          : c === 'invalid_json'
            ? 'Claude could not copy that out. Try again, or take a closer photo of each half.'
            : claudeErrors[c] || 'That did not work. Check your connection and try again.',
    );
    drawShots();
  }
};

$('scan-stop').onclick = () => reading?.abort();

// Opens what was read in the edit form. Nothing is saved until Save is tapped there
function check(r, found, kept = []) {
  state.draft = { id: r.id, found };
  openEditor(r, '', {
    ...found,
    // Adds what the index missed, and leaves what is there as it is
    i: [
      ...r.i,
      ...tidyIngredients(uniqueIngredients(found.key), r.t, usualWording()).filter(
        (x) => !r.i.some((y) => phrase(y) === phrase(x)),
      ),
    ],
  });
  $('edit-shots').innerHTML = thumbnails(kept);
  $('edit-shots').onclick = (e) => enlarge(e, kept);
  $('recipe-dialog').addEventListener(
    'close',
    () => {
      state.draft = null;
      $('edit-shots').innerHTML = '';
      release(kept);
      backToCard(r.id, $('recipe-dialog').returnValue === 'saved');
    },
    { once: true },
  );
}

// The saved recipe can take a moment to come back from the database
async function backToCard(id, saved) {
  const now = () => state.recipes.find((x) => x.id === id);
  for (let i = 0; saved && i < 30 && !now()?.full; i++)
    await new Promise((k) => setTimeout(k, 100));
  if (!document.querySelector('dialog[open]')) openRecipe(now());
}

// Puts back a recipe that was read but not saved when the page reloaded
export function resumeDraft() {
  const { id, found } = state.draft || {},
    r = state.recipes.find((x) => x.id === id);
  if (r && !$('recipe-dialog').open) check(r, found);
}
