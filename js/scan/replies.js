// Turning what Claude sends back about a picture into index pages and recipes.
// Replies are not always the right shape, so nothing here trusts them to be.
import { phrase } from '../lib/text.js';

export const textList = (x) => (Array.isArray(x) ? x.map(String).filter(Boolean) : []);

const recipesIn = (reply) => (Array.isArray(reply?.recipes) ? reply.recipes : []);

// Where only one of two facing pages has a number that can be read, the other is worked out
function pageNumbers(reply) {
  const numbers = (Array.isArray(reply?.pages) ? reply.pages : [])
    .slice(0, 2)
    .map((x) => parseInt(x) || 0);
  if (numbers.length > 1) {
    if (numbers[0] && !numbers[1]) numbers[1] = numbers[0] + 1;
    else if (numbers[1] > 1 && !numbers[0]) numbers[0] = numbers[1] - 1;
  }
  return numbers;
}

export function indexPageFrom(reply, picture) {
  const numbers = pageNumbers(reply);
  return {
    id: picture.id,
    group: picture.group,
    filmId: picture.filmId || '',
    numbers: [...new Set(numbers.filter(Boolean))].sort((a, b) => a - b),
    pagesInPicture: numbers.length || 1,
    kind: reply?.kind === 'contents' ? 'contents' : 'index',
    first: textList(reply?.first),
    last: String(reply?.last || ''),
    from: String(reply?.from || ''),
    to: String(reply?.to || ''),
    titles: recipesIn(reply).map((row) => phrase(row?.[0] || '')),
  };
}

// Ingredients whose entry only gave page numbers, with those pages
export const pageReferences = (reply) =>
  (Array.isArray(reply?.refs) ? reply.refs : [])
    .filter((row) => Array.isArray(row) && row[0])
    .map(([ingredient, pages]) => [String(ingredient), textList(pages)]);

// One line of an index: title, page, ingredients and the facing page
const fromIndexRow = ([title, page, ingredients, facingPage], pictureIds) => ({
  t: String(title),
  p: String(page ?? ''),
  i: textList(ingredients),
  q: String(facingPage ?? ''),
  pictureIds,
});

const fromCard = (card, pictureIds) => ({
  t: String(card.title),
  p: '',
  i: textList(card.key),
  pictureIds,
  full: {
    serves: String(card.serves || ''),
    time: String(card.time || ''),
    ing: textList(card.ingredients),
    steps: textList(card.steps),
    by: String(card.by || ''),
    tip: String(card.tips || ''),
  },
  warn: String(card.check || ''),
});

export function recipesFrom(reply, whole, pictureIds) {
  const found = Array.isArray(reply) ? reply : recipesIn(reply);
  return whole
    ? found.filter((card) => card?.title).map((card) => fromCard(card, pictureIds))
    : found
        .filter((row) => Array.isArray(row) && row[0])
        .map((row) => fromIndexRow(row, pictureIds));
}
