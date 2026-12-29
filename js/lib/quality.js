// How much we have of each recipe. This is about what is missing, not what is wrong: see flags.js for that.
import { mainNameOf } from './foods.js';

export const TITLE_ONLY = 'Title only';
export const MAIN_INGREDIENTS = 'Main ingredients';
export const FULL_RECIPE = 'Full recipe';

export const levels = [FULL_RECIPE, MAIN_INGREDIENTS, TITLE_ONLY];

// Foods named in the title. A longer name hides any inside it, so "sweet potato" is not also a potato.
// "library" is every ingredient the library uses
function foodsInTitle(title, library) {
  const names = [...title.g].filter((name) => library.has(name));
  return names.filter(
    (name) => !names.some((other) => other !== name && ` ${other} `.includes(` ${name} `)),
  );
}

// One food says little more than the title does, so it takes two to count as knowing the main ingredients
function levelOf({ full, L: [title, ...ingredients] }, library) {
  if (full?.ing?.length && full.steps?.length) return FULL_RECIPE;
  const names = [...ingredients.map((x) => x.full), ...foodsInTitle(title, library)];
  return new Set(names.map(mainNameOf)).size > 1 ? MAIN_INGREDIENTS : TITLE_ONLY;
}

// Uses "L", the words of the title and then of each ingredient, which library.js has just worked out
export function setLevels(recipes) {
  const library = new Set(recipes.flatMap((r) => r.L.slice(1).map((x) => x.full)));
  for (const r of recipes) r.level = levelOf(r, library);
}
