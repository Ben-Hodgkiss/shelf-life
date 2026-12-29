// The pictures a recipe or an index page came from, small enough to sit beside it.
import { state } from '../lib/state.js';
import { showPicture } from './tray.js';

export function thumbnails(pictureIds) {
  const kept = (pictureIds || []).filter((id) => state.pictures.has(id));
  return kept.length
    ? `<div class="thumbnails">${kept.map((id) => `<button data-picture="${id}" aria-label="Enlarge the picture"><img src="${state.pictures.get(id).url}" alt="The picture this came from"></button>`).join('')}</div>`
    : '';
}

// Returns whether a picture is what was tapped
export function enlargeTapped(e) {
  const tapped = e.target.closest('[data-picture]');
  if (tapped) showPicture(state.pictures.get(+tapped.dataset.picture));
  return !!tapped;
}
