// Tags, sorted into groups, and choosing recipes by them.
// A choice is written "Group:Tag", such as "Cuisine:Thai".
import { state } from './state.js';
import { bookById } from './library.js';

export const BOOK_TYPE = 'Type of book';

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
const plain = new Set(['General', 'Mixed']);

export const groupOf = (choice) => choice.slice(0, choice.indexOf(':'));
export const tagOf = (choice) => choice.slice(choice.indexOf(':') + 1);

// A book's type counts as a tag too, so everything in a slow cooker book is found under Slow cooker
const has = (r, choice) => {
  const tag = tagOf(choice),
    type = bookById(r.book)?.theme;
  if (type === tag) return true;
  if (groupOf(choice) === BOOK_TYPE) return false;
  return !!r.tags?.includes(tag) || (tag === 'Vegetarian' && type === 'Vegan');
};

// Choices in the same group widen the search, and different groups narrow it:
// Thai or Indian, and a curry
export function suits(r, choices) {
  const groups = new Map();
  for (const c of choices) groups.set(groupOf(c), groups.get(groupOf(c)) || has(r, c));
  return [...groups.values()].every(Boolean);
}

// Every group with something in it: each tag, and how many of these recipes have it
export function tagCounts(recipes, choices = []) {
  const types = [...new Set(state.books.map((b) => b.theme))].filter(
    (t) => t && !known.has(t) && !plain.has(t),
  );
  return Object.entries({ ...tagGroups, [BOOK_TYPE]: types.sort() })
    .map(([group, tags]) => {
      const others = choices.filter((c) => groupOf(c) !== group),
        within = recipes.filter((r) => suits(r, others));
      return {
        group,
        tags: tags
          .map((tag) => ({
            tag,
            choice: group + ':' + tag,
            total: state.recipes.some((r) => has(r, group + ':' + tag)),
            n: within.filter((r) => has(r, group + ':' + tag)).length,
          }))
          .filter((t) => t.total),
      };
    })
    .filter((g) => g.tags.length);
}
