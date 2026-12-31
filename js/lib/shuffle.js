// The order for recipes that match a search equally well. It is random, so no book is always at the bottom,
// but holds still until the next new search, so nobody loses their place.
let deal = 0;

export const shuffleAgain = (random = Math.random) => {
  deal = Math.floor(random() * 2 ** 32);
};
shuffleAgain();

// The same recipe gets the same number until the next shuffle, whatever else is in the list
export function placeInShuffle(key) {
  let n = deal ^ 2166136261;
  for (const letter of String(key)) n = Math.imul(n ^ letter.codePointAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  n = Math.imul(n ^ (n >>> 13), 3266489909);
  return (n ^ (n >>> 16)) >>> 0;
}
