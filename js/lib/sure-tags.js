// Tags that can be told for certain from the words in a recipe, to check Claude's choices against.
// Claude is better at cuisines and kinds of dish, but sometimes misses the ham in a frittata.
import { tagGroups } from './tags.js';

const anyOf = (names) => new RegExp(`\\b(?:${names.split(', ').join('|')})\\b`, 'i');

const mainIngredients = Object.entries({
  Chicken: 'chicken',
  Beef: 'beef, sirloin, brisket',
  Pork: 'pork, bacon, ham, gammon, sausages?, sausagemeat, chorizo, pancetta, prosciutto, nduja, salami, pepperoni, lardons',
  Lamb: 'lamb',
  Turkey: 'turkey',
  'Duck or game': 'duck, venison, pheasant, rabbit, goose, partridge',
  Fish: 'fish, salmon, cod, haddock, tuna, mackerel, sea bass, trout, sardines?, pollock, plaice, hake, monkfish',
  Seafood: 'prawns?, crab, mussels, squid, scallops, clams, lobster, seafood',
  Tofu: 'tofu',
  'Beans and pulses': 'chickpeas?, lentils?, beans, butter beans?, black beans?',
}).map(([tag, names]) => [tag, anyOf(names)]);

// Words that hold the name of a food without there being any in it
const notReally = new RegExp(
  '\\b(?:' +
    '(?:chicken|beef|pork|lamb|turkey|fish|ham) (?:stock|gravy|seasoning|sauce)|fish sauce|mock[- ]\\w+|not[- ]duck|' +
    '(?:green|runner|broad|coffee|vanilla|jelly) beans?|bean ?sprouts?|(?:black|yellow) bean sauce|' +
    'crab ?apples?|turkey tail|goose ?berr(?:y|ies)' +
    ')\\b',
  'gi',
);
const meatless = /\b(?:veggie|vegetarian|vegan|meat-free|meatless|plant-based)\b/i;
const vegetarianFriendly = ['Tofu', 'Beans and pulses'];

// Only what the title or the book's own index says, never worked out from the ingredients
const diets = {
  Vegan: /\bvegan\b/i,
  Vegetarian: /\b(?:vegan|vegetarian)\b/i,
  'Gluten-free': /\bgluten[- ]free\b/i,
};
// An index can list a recipe under the diet itself. "Gluten-free flour" does not count, as the rest may not be
const dietHeading = /^(?:vegan|vegetarian|gluten[- ]free)(?: (?:recipes|dishes|meals))?$/i;
// "Veggie" can just mean vegetables, so it backs up Claude's choice but is not enough by itself
const maybeVegetarian = /\bveggie\b/i;
const cookedIn = {
  'Slow cooker': /\bslow[- ]cook(?:er|ed)\b/i,
  'Air fryer': /\bair[- ]?(?:fryer|fried)\b/i,
};

const matching = (tests, texts) =>
  Object.entries(tests)
    .filter(([, test]) => texts.some((text) => test.test(text)))
    .map(([tag]) => tag);

function sureTags({ t: title, i: ingredients = [] }, book) {
  const texts = [title, ...ingredients],
    foods = texts.map((text) => (meatless.test(text) ? '' : text.replace(notReally, ' ')));
  return [
    ...mainIngredients
      .filter(([tag, test]) =>
        meatless.test(title) && !vegetarianFriendly.includes(tag)
          ? false
          : foods.some((food) => test.test(food)),
      )
      .map(([tag]) => tag),
    ...matching(diets, [title, book.full, ...ingredients.filter((x) => dietHeading.test(x))]),
    ...matching(cookedIn, [title, book.full]),
  ];
}

const order = Object.values(tagGroups).flat();
const { Diet: dietTags } = tagGroups;

// Adds any that Claude missed, and takes off a diet that nothing in the book backs up
export function checkTags(chosen, recipe, book) {
  const sure = sureTags(recipe, book),
    backedUp = (tag) =>
      !dietTags.includes(tag) ||
      sure.includes(tag) ||
      (tag === 'Vegetarian' && maybeVegetarian.test(recipe.t)),
    kept = chosen.filter(backedUp);
  return [...new Set([...kept, ...sure])].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}
