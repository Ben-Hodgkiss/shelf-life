// Every book and recipe here is made up. Real ones must never be added.
const book = (full, short, order, more = {}) => ({
  full,
  short,
  order,
  theme: 'General',
  color: '#0b6a45',
  light: false,
  done: false,
  ...more,
});
const recipe = (id, t, p, i, tags = [], more = {}) => ({ id, t, p, i, tags, look: [], ...more });

export const library = () => ({
  books: {
    pond: book('The Pond Street Cookbook', 'Pond Street', 0, { done: true }),
    attic: book('Suppers from the Attic', 'Attic', 1),
    wobbly: book('Wobbly Table Air Fryer', 'Wobbly', 2, { theme: 'Air fryer' }),
    cards: book('Our own cards', 'Cards', 3, { whole: true, hand: false }),
  },
  batches: {
    b1: {
      book: 'pond',
      added: 1,
      recipes: [
        recipe('r1pond01', 'Lighthouse feta pie', '12', ['feta', 'courgette'], ['Pie or pastry']),
        recipe('r1pond02', 'Tuesday lentil pot', '20', ['lentils', 'carrot'], ['Stew']),
        recipe('r1pond03', 'Postman’s cheddar toast', '31', ['cheddar', 'bread']),
      ],
    },
    b2: {
      book: 'attic',
      added: 1,
      recipes: [
        recipe('r2attic1', 'Umbrella noodles', '8', ['noodles', 'coconut milk'], ['Thai']),
        recipe('r2attic2', 'Button soup', '14', ['leek'], ['Soup'], {
          look: ['Page 14 is a long way past the others, which end at 8'],
        }),
      ],
    },
    b3: {
      book: 'wobbly',
      added: 1,
      recipes: [recipe('r3wobbly', 'Rocket-shaped courgettes', '5', ['courgette'])],
    },
    b4: {
      book: 'cards',
      added: 1,
      recipes: [
        recipe('r4cards1', 'Grandad’s puddle cake', '', ['egg'], ['Pudding or cake'], {
          full: { ing: ['3 eggs'], steps: ['Stir', 'Bake'], by: 'Grandad', tip: 'Eat warm' },
        }),
      ],
    },
  },
});

// What Claude sends back for one picture of an index
export const indexReply = (recipes, pages, more = {}) => ({
  recipes,
  pages,
  refs: [],
  first: [],
  last: '',
  kind: 'index',
  from: 'apple',
  to: 'yam',
  ...more,
});
