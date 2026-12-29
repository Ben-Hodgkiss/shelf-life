// Tidies the ingredients of recipes just scanned, so they read the same as those already saved.
// Search copes with either. This is for what is shown on a recipe card, and for the ingredients counted on the home page.
import { state } from './state.js';
import { mainNameOf } from './foods.js';
import { matchScore, searchable } from './search.js';
import { phrase, words } from './text.js';

// Headings some indexes use that are a kind of dish, not an ingredient. Left out if the title says it already
const dishes = new Set(
  'bake, biryani, bowl, burger, cake, casserole, cheesecake, chowder, cobbler, compote, crumble, curry, dal, drink, fajita, fishcake, fool, frittata, fritter, galette, goulash, gumbo, hash, hotpot, kebab, korma, lasagne, moussaka, mousse, omelette, paella, pancake, pie, pizza, quesadilla, quiche, ramen, ratatouille, risotto, salad, sandwich, scone, shakshuka, soup, stew, stir fry, stroganoff, taco, tagine, tart, tarte, toastie, traybake'
    .split(', ')
    .map(phrase),
);

// Headings that are not food at all. Ones about diet are kept, as they help to choose the tags
const notFood = new Set(
  'one-pan meals, one-pot meals, microwaves, breakfast, frozen foods, tinned foods, dairy, dairy alternatives, cooking spray, low-calorie spray, low-calorie cooking spray, thickeners'
    .split(', ')
    .map(phrase),
);

const asRecipe = (ingredient) => ({ L: [searchable(ingredient)] });

// How the library writes each ingredient, by the words it is made of. The commonest way wins
export function usualWording() {
  const counts = new Map(),
    byWords = new Map(),
    byFood = new Map(),
    chosen = new Map();
  for (const recipe of state.recipes)
    for (const x of recipe.i) counts.set(x, (counts.get(x) || 0) + 1);
  for (const [text] of [...counts].sort((a, b) => b[1] - a[1])) {
    const key = phrase(text),
      food = mainNameOf(key);
    if (!byWords.has(key)) byWords.set(key, text);
    if (!byFood.has(food)) byFood.set(food, text);
  }
  // A different name must be found by every search that found the old one. Mixed herbs are found
  // by "oregano", so calling them herbs would hide them
  const asEasyToFind = (text, name) => {
    const [before, after] = [text, name].map(asRecipe);
    return [text, ...text.split(' '), ...byWords.values()].every(
      (search) => matchScore(after, search) >= matchScore(before, search),
    );
  };
  const choose = (text) => {
    const key = phrase(text),
      sameWords = byWords.get(key),
      // Another name for the same food, such as zucchini, or feta cheese for feta
      otherName =
        byFood.get(mainNameOf(key)) ||
        (/ cheese$/.test(key) && byWords.get(key.replace(/ cheese$/, '')));
    if (sameWords) return sameWords;
    return otherName && asEasyToFind(text, otherName) ? otherName : text;
  };
  return (text) => {
    if (!chosen.has(text)) chosen.set(text, choose(text));
    return chosen.get(text);
  };
}

export function tidyIngredients(ingredients, title, wording) {
  const inTitle = new Set(words(title)),
    tidy = [];
  for (const text of ingredients) {
    const key = phrase(text),
      saidAlready = dishes.has(key) && key.split(' ').every((word) => inTitle.has(word));
    if (!key || saidAlready || notFood.has(key)) continue;
    const usual = wording(text);
    if (!tidy.includes(usual)) tidy.push(usual);
  }
  // Something to go on is better than nothing
  return tidy.length ? tidy : ingredients;
}
