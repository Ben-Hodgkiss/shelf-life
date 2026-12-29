// Words Claude could not read, shown as [?].
import { esc } from '../lib/text.js';
import { $ } from './dom.js';

const mark = '[?]';

// How much of the sentence to show on each side
const lettersAround = 45;

// Each unread word, shown in its sentence. Tapping one goes to it in the text box.
// "boxes" pairs the ID of each text box with the lines in it
export function unreadableWords(boxes) {
  let html = '';
  for (const [id, lines] of boxes) {
    const text = (lines || []).join('\n');
    let count = 0,
      at = -1;
    while ((at = text.indexOf(mark, at + 1)) >= 0) {
      const lineStart = text.lastIndexOf('\n', at) + 1,
        lineBreak = text.indexOf('\n', at),
        lineEnd = lineBreak < 0 ? text.length : lineBreak,
        from = Math.max(lineStart, at - lettersAround),
        to = Math.min(lineEnd, at + lettersAround);
      html += `<button type="button" class="unread-word" data-box="${id}" data-count="${count++}">${from > lineStart ? '...' : ''}${esc(text.slice(from, at))}<mark>${mark}</mark>${esc(text.slice(at + mark.length, to))}${to < lineEnd ? '...' : ''}</button>`;
    }
  }
  return html;
}

// Returns whether an unread word is what was tapped
export function jumpToWord(e) {
  const tapped = e.target.closest('[data-box]');
  if (!tapped) return false;
  const box = $(tapped.dataset.box);
  let at = -1;
  for (let i = 0; i <= +tapped.dataset.count; i++) {
    const next = box.value.indexOf(mark, at + 1);
    if (next < 0) break;
    at = next;
  }
  box.focus();
  if (at >= 0) {
    box.setSelectionRange(at, at + mark.length);
    const howFar = box.value.slice(0, at).length / Math.max(1, box.value.length);
    box.scrollTop = howFar * box.scrollHeight - box.clientHeight / 2;
  }
  box.scrollIntoView({ block: 'center' });
  return true;
}
