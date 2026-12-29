// The tray: pictures waiting to be read, from photos and films. They can be checked, put in order and removed here.
import { state } from '../lib/state.js';
import { saveScanLog, scanLog } from '../services/scan-log.js';
import { checkPicture } from '../scan/frames.js';
import { findPages, withVideo } from '../scan/video.js';
import { $ } from './dom.js';

const say = (text) => ($('scan-status').textContent = text);

// The front and back of a recipe card are two pictures of one recipe
export const picturesPerRecipe = () => (state.wholeRecipes ? +$('sides-per-recipe').value : 1);

export const newPicture = (blob, more) => ({
  id: ++state.lastPictureId,
  blob,
  url: URL.createObjectURL(blob),
  group: state.groupNo,
  ...more,
});

function addPicture(blob, more) {
  const picture = newPicture(blob, more),
    { pics } = scanLog();
  if (state.insertAt != null) state.tray.splice(state.insertAt++, 0, picture);
  else state.tray.push(picture);
  pics.found++;
  checkPicture(blob).then((note) => {
    picture.note = note;
    if (/soft/.test(note)) scanLog().pics.soft++;
    if (/Blurry/.test(note)) scanLog().pics.blurry++;
    drawTray();
  });
}

function caption(picture, i) {
  const together = picturesPerRecipe(),
    side = together > 1 ? (i % 2 ? ', back' : ', front') : '';
  return (
    (state.wholeRecipes ? `Recipe ${Math.floor(i / together) + 1}${side}` : `Picture ${i + 1}`) +
    (picture.failed ? ', try again' : '') +
    (picture.note
      ? `<br><b${/^Blurry/.test(picture.note) ? ' class="blurry"' : ''}>${picture.note}</b>`
      : '') +
    '<br>Tap to enlarge'
  );
}

const moveButtons = ({ id }, i) => `<div class="move-buttons">
  <button data-earlier="${id}" aria-label="Move picture ${i + 1} earlier"${i ? '' : ' disabled'}>←</button>
  <button data-add-after="${id}" aria-label="Add a photo after picture ${i + 1}">+</button>
  <button data-later="${id}" aria-label="Move picture ${i + 1} later"${i < state.tray.length - 1 ? '' : ' disabled'}>→</button>
</div>`;

const trayPicture = (
  picture,
  i,
) => `<figure class="${picture.failed ? 'failed' : ''}"><button class="preview" data-enlarge="${picture.id}" aria-label="Enlarge picture ${i + 1}"><img src="${picture.url}" alt=""></button>
  ${state.busy ? '' : `<button class="remove" data-remove="${picture.id}" aria-label="Remove picture ${i + 1}"><span>×</span></button>`}
  <figcaption>${caption(picture, i)}</figcaption>
  ${state.wholeRecipes && !state.busy ? moveButtons(picture, i) : ''}</figure>`;

export function drawTray() {
  const { length } = state.tray,
    toRead = Math.ceil(length / picturesPerRecipe()),
    odd = state.wholeRecipes && length % picturesPerRecipe() > 0,
    thing = state.wholeRecipes ? 'recipe' : 'picture';
  $('tray').innerHTML = state.tray.map(trayPicture).join('');
  $('odd-pictures-note').hidden = !odd;
  $('odd-pictures-note').textContent = odd
    ? 'Odd number of pictures, so a side is missing or there is one too many. Check the pairs below.'
    : '';
  $('read-pictures').hidden = !length || state.busy;
  $('read-pictures').textContent = `Read ${toRead} ${thing}${toRead === 1 ? '' : 's'}`;
}

function removePicture(id) {
  const picture = state.tray.find((x) => x.id === id);
  if (!picture || state.busy) return;
  const { pics } = scanLog();
  pics.removed++;
  if (picture.note && !/sharp/.test(picture.note)) pics.removedSoft++;
  URL.revokeObjectURL(picture.url);
  state.tray = state.tray.filter((x) => x !== picture);
  drawTray();
}

function movePicture(id, by) {
  const from = state.tray.findIndex((x) => x.id === id),
    to = from + by;
  if (state.busy || !state.tray[to]) return;
  [state.tray[from], state.tray[to]] = [state.tray[to], state.tray[from]];
  scanLog().pics.moved++;
  drawTray();
  $('tray')
    .querySelector(`[data-${by < 0 ? 'earlier' : 'later'}="${id}"]`)
    ?.focus();
}

$('tray').onclick = (e) => {
  const { remove, earlier, later, addAfter, enlarge } = e.target.closest('button')?.dataset || {};
  if (remove) removePicture(+remove);
  if (earlier) movePicture(+earlier, -1);
  if (later) movePicture(+later, 1);
  if (addAfter && !state.busy) {
    state.insertNext = state.tray.findIndex((x) => x.id === +addAfter) + 1;
    $('picture-files').click();
  }
  if (enlarge)
    showPicture(
      state.tray.find((x) => x.id === +enlarge),
      true,
    );
};

export const showPicture = (picture, canRemove) => {
  if (!picture) return;
  $('picture-enlarged').src = picture.url;
  $('picture-remove').dataset.id = picture.id;
  $('picture-remove').hidden = state.busy || !canRemove;
  $('picture-dialog').showModal();
};

$('picture-close').onclick = () => $('picture-dialog').close();

$('picture-remove').onclick = () => {
  removePicture(+$('picture-remove').dataset.id);
  $('picture-dialog').close();
};

$('picture-files').onclick = () => {
  state.insertAt = state.insertNext;
  state.insertNext = null;
};

$('picture-files').onchange = () => gatherFiles([...$('picture-files').files]);

let failedVideos = [];

$('retry-video').onclick = () => gatherFiles(failedVideos);

const isVideo = (file) =>
  file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(file.name);

const megabytes = (file) => file.size / 1e6;

// Adds a picture of each page in a film. Returns what to tell the person, if anything went wrong
async function addFilm(file, stopped) {
  const entry = { mb: +megabytes(file).toFixed(1), type: file.type },
    began = Date.now(),
    tries = [],
    filmId = state.groupNo + '-' + file.name;
  let problem = '';
  scanLog().videos.push(entry);
  say('Opening the video');
  try {
    const opened = await withVideo(file, findPages, { stopped, tries }),
      found = opened?.result;
    for (const { blob, ...details } of found?.pictures || [])
      addPicture(blob, { filmId, ...details });
    drawTray();
    if (!found?.pictures.length && !stopped())
      problem = 'No still pages found. Hold each page still for about two seconds, or add photos.';
    state.films.set(filmId, file);
    Object.assign(
      entry,
      opened?.size,
      found && { samples: found.samples, still: found.still, pages: found.pictures.length },
      { way: opened?.way || '' },
    );
  } catch {
    failedVideos.push(file);
    problem = `The video would not open, even after several tries. Try again, or add photos of the pages. Detail: ${tries.join('; ')} (${file.type || 'no type'}, ${Math.round(megabytes(file))} MB)`;
  }
  entry.tries = tries;
  entry.took = Math.round((Date.now() - began) / 1000);
  if (!entry.way) saveScanLog();
  return problem;
}

async function gatherFiles(files) {
  if (!files.length || state.busy) return;
  const before = state.tray.length;
  let stop = false,
    problem = '';
  state.busy = true;
  state.groupNo++;
  state.reading = { abort: () => (stop = true) };
  failedVideos = [];
  $('retry-video').hidden = true;
  $('stop-reading').hidden = false;
  $('picture-files').disabled = true;
  for (const file of files) {
    if (stop) break;
    if (isVideo(file)) problem = (await addFilm(file, () => stop)) || problem;
    else {
      scanLog().photos++;
      addPicture(file);
    }
  }
  state.insertAt = null;
  state.busy = false;
  $('stop-reading').hidden = true;
  $('picture-files').disabled = false;
  $('picture-files').value = '';
  drawTray();
  $('retry-video').hidden = !failedVideos.length;
  const added = state.tray.length - before;
  say(
    problem ||
      (added
        ? `${added} ${added === 1 ? 'picture' : 'pictures'} ready. Tap each one to check nothing is cut off, then read them.`
        : ''),
  );
}
