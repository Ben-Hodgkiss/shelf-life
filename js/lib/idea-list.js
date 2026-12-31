// Which of the matching recipes to show Claude when it is asked to pick, and in what order.
import { bookById } from './library.js';
import { stem, words } from './text.js';

// Enough for nearly every tag in full. Claude never sees the ones left out, so who is left out must be fair
export const mostSent = 250;

const sayNothing = new Set(['and', 'for', 'not', 'the', 'with', 'something', 'recipe']);

// "Soupy" and "soups" both come down to "soup", and "cheesy" to the same as "cheese"
const root = (word) => stem(word).replace(/[ey]$/, '');
const rootsOf = (text) =>
  words(text)
    .filter((word) => word.length > 2 && !sayNothing.has(word))
    .map(root);

function shuffle(list, random) {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

// "found" is what the search gave. The best fit for the search and for what they typed go first.
// The rest are in a new order each time, so no book is always at the back of the queue
export function ideaList(found, mood, random = Math.random) {
  const wanted = [...new Set(rootsOf(mood))],
    fit = ({ r, n, met }) => {
      const has = new Set(rootsOf([r.t, ...r.shown, ...r.i, bookById(r.book).full].join(' ')));
      return n + met + wanted.filter((word) => has.has(word)).length;
    };
  return shuffle(found, random)
    .map((x) => ({ x, score: fit(x) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, mostSent)
    .map(({ x }) => x.r);
}
