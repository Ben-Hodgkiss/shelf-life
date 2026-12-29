// Ready-made replies for the demo, in place of asking Claude. They do not look at the pictures.
const indexPages = [
  {
    recipes: [
      ['Marmalade cat sausages', '112', ['sausages', 'marmalade'], ''],
      ['Teapot chicken', '118', ['chicken', 'lemon'], ''],
      ['Biscuit barrel beans', '121', ['butter beans', 'tomatoes'], ''],
    ],
    ...{ pages: ['210'], from: 'beans', to: 'lemon' },
  },
  {
    recipes: [
      ['Paper boat prawns', '125', ['prawns', 'garlic'], ''],
      ['Clockwork curry', '131', ['cauliflower', 'coconut milk'], ''],
      ['Upstairs downstairs pie', '136', ['mushrooms', 'puff pastry'], ''],
    ],
    ...{ pages: ['211'], from: 'mushrooms', to: 'prawns' },
  },
];

const wholeRecipe = {
  serves: '4',
  time: '40 minutes',
  ingredients: ['1 tbsp oil', '1 onion, chopped', '400g tin tomatoes', '200g feta'],
  key: ['onion', 'tomatoes', 'feta'],
  steps: [
    'Fry the onion until soft.',
    'Add the tomatoes and simmer for 20 minutes.',
    'Crumble the feta over the top to serve.',
  ],
  tips: 'This is a ready-made reply for the demo, not read from your picture.',
  check: '',
};

// Words in a title or its ingredients, and the tag they lead to
const tagWords = {
  Curry: /curry|dal/i,
  Soup: /soup|broth/i,
  'Pie or pastry': /\bpie\b|pastry|tart/i,
  Salad: /salad|slaw/i,
  'Pudding or cake': /cake|crumble|pudding|brownie/i,
  Pasta: /pasta|spaghetti|linguine/i,
  Chicken: /chicken/i,
  Pork: /pork|sausage|bacon|ham\b/i,
  Beef: /beef/i,
  Seafood: /prawn|mussel/i,
  'Beans and pulses': /bean|lentil|chickpea/i,
};

const tagsFor = (line) => Object.keys(tagWords).filter((tag) => tagWords[tag].test(line));
const numbered = (prompt) => [...prompt.matchAll(/^(\d+)\. (.+)$/gm)];

const chooseTags = (prompt) =>
  Object.fromEntries(numbered(prompt).map(([, n, line]) => [n, tagsFor(line)]));

const mealIdeas = (prompt) => ({
  picks: numbered(prompt)
    .slice(0, 2)
    .map(([, n]) => ({ n: Number(n), why: 'It uses what you picked.' })),
  own: [
    {
      title: 'Clear-the-fridge omelette',
      how: 'Fry whatever needs using up, then pour over beaten eggs and cook until set.',
    },
  ],
});

let indexRead = 0;
const nextIndexPage = () => ({
  ...{ refs: [], first: [], last: '', kind: 'index' },
  ...indexPages[indexRead++ % indexPages.length],
});

// Each kind of question, by words that only its prompt has. See js/services/prompts.js
export function replyTo(prompt) {
  if (prompt.startsWith('Choose tags')) return chooseTags(prompt);
  if (prompt.includes('Two people at home')) return mealIdeas(prompt);
  if (prompt.includes('"refs"')) return nextIndexPage();
  const [, title] = prompt.match(/recipe they want as "(.+?)"/) || [];
  if (title) return { ...wholeRecipe, title, same: true };
  return [{ ...wholeRecipe, title: 'Red scarf supper', by: 'The demo' }];
}
