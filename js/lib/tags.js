// Tags, sorted into groups, and choosing recipes by them.
// A choice is written "Group:Tag", such as "Cuisine:Thai".
import { state } from './state.js';
import { bookById } from './library.js';
import { ownTags } from './marks.js';

export const BOOK_TYPE = 'Type of book';
export const FAVOURITES = 'Favourites:Favourites';
// Not offered with the other tags. Manage books links to it
export const HOW_MUCH = 'How much we have';
const OWN = 'Yours';

export const tagGroups = {
  Cuisine: [
    'British',
    'Italian',
    'Indian',
    'Chinese',
    'Thai',
    'Mexican',
    'American',
    'French',
    'Mediterranean',
    'Greek',
    'Spanish',
    'Portuguese',
    'Japanese',
    'Korean',
    'Vietnamese',
    'Malaysian and Indonesian',
    'Asian',
    'Middle Eastern',
    'Turkish',
    'North African',
    'African',
    'Caribbean',
    'Eastern European',
    'German',
    'Scandinavian',
  ],
  Dish: [
    'Curry',
    'Pasta',
    'Pie or pastry',
    'Soup',
    'Stew',
    'Traybake or roast',
    'Bake',
    'Stir-fry',
    'Noodles',
    'Rice',
    'Salad',
    'Burger',
    'Pizza',
    'Wrap or taco',
    'Sandwich or toast',
    'Meatballs',
    'Skewers or kebabs',
    'Jacket potato',
    'Breakfast',
    'Sides',
    'Bread',
    'Pudding or cake',
    'Sauce or dip',
    'Drink',
  ],
  'Main ingredient': [
    'Chicken',
    'Beef',
    'Pork',
    'Lamb',
    'Turkey',
    'Duck or game',
    'Fish',
    'Seafood',
    'Eggs',
    'Tofu',
    'Beans and pulses',
  ],
  'Cooked in': ['Slow cooker', 'Air fryer'],
  Diet: ['Vegetarian', 'Vegan', 'Gluten-free'],
};

// The first few to offer on the home page
export const quickPicks = [
  'Cuisine:Thai',
  'Cuisine:Italian',
  'Cuisine:Indian',
  'Dish:Pie or pastry',
  'Dish:Curry',
  'Dish:Soup',
];

const known = new Set(Object.values(tagGroups).flat());
export const isKnownTag = (tag) => known.has(tag);
const plain = new Set(['General', 'Mixed']);

export const groupOf = (choice) => choice.slice(0, choice.indexOf(':'));
export const tagOf = (choice) => choice.slice(choice.indexOf(':') + 1);

// A book's type counts as a tag too, so everything in a slow cooker book is found under Slow cooker,
// unless that tag has been taken off
const has = (r, choice) => {
  const tag = tagOf(choice),
    type = bookById(r.book)?.theme;
  if (choice === FAVOURITES) return !!r.fav;
  if (groupOf(choice) === BOOK_TYPE) return type === tag;
  if (groupOf(choice) === HOW_MUCH) return r.level === tag;
  if (r.shown.includes(tag)) return true;
  if (r.dropped.includes(tag)) return false;
  return type === tag || (tag === 'Vegetarian' && type === 'Vegan');
};

// Choices in the same group widen the search, and different groups narrow it:
// Thai or Indian, and a curry
export function suits(r, choices) {
  const groups = new Map();
  for (const c of choices) groups.set(groupOf(c), groups.get(groupOf(c)) || has(r, c));
  return [...groups.values()].every(Boolean);
}

// Choices with another from the same group, where a recipe can have some of them and not the rest
export const eitherOr = (choices) =>
  choices.filter((c) => choices.some((other) => other !== c && groupOf(other) === groupOf(c)));

// How many of those this recipe has. One that is both a curry and a soup beats one that is either
export const choicesMet = (r, choices) => eitherOr(choices).filter((c) => has(r, c)).length;

// Every group with something in it: each tag, and how many of these recipes have it
export function tagCounts(recipes, choices = []) {
  const types = [...new Set(state.books.map((b) => b.theme))].filter(
      (t) => t && !known.has(t) && !plain.has(t),
    ),
    own = ownTags().map((t) => OWN + ':' + t),
    within = (group, tags) => tags.map((t) => group + ':' + t),
    groups = [
      [OWN, [FAVOURITES, ...own]],
      ...Object.entries(tagGroups).map(([group, tags]) => [group, within(group, tags)]),
      [BOOK_TYPE, within(BOOK_TYPE, types.sort())],
    ];
  return groups
    .map(([group, all]) => ({
      group,
      tags: all
        .filter((c) => state.recipes.some((r) => !r.hidden && has(r, c)))
        .map((choice) => {
          const others = choices.filter((c) => groupOf(c) !== groupOf(choice));
          return {
            tag: tagOf(choice),
            choice,
            n: recipes.filter((r) => has(r, choice) && suits(r, others)).length,
          };
        }),
    }))
    .filter((g) => g.tags.length);
}
