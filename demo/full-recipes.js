// Made-up recipes with everything filled in, as if photographed from our own cards.
const cards = [
  {
    ...{ t: 'Puddle cake', i: ['eggs', 'lemon'], tags: ['Pudding or cake'] },
    ing: ['3 eggs', '1 lemon', '175g self-raising flour', '175g butter', '175g sugar'],
    steps: [
      'Beat everything together until smooth.',
      'Bake for 35 minutes, until golden.',
      'Pour over the lemon juice while it is still warm.',
    ],
    ...{ serves: '8', time: '50 minutes', by: 'Grandad', tip: 'Best eaten warm.' },
  },
  {
    ...{ t: 'Hill fort hotpot', i: ['lamb', 'potatoes', 'carrot'], tags: ['Lamb', 'British'] },
    ing: ['500g diced lamb', '800g potatoes', '3 carrots', '2 onions', '500ml stock'],
    steps: [
      'Brown the lamb and onions, then add the carrots and stock.',
      'Lay sliced potatoes over the top.',
      'Cover and bake for 2 hours, taking the lid off for the last 30 minutes.',
    ],
    ...{ serves: '4', time: '2 hours 30 minutes', by: '', tip: '' },
  },
  {
    ...{
      t: 'Whistle-stop fried rice',
      i: ['rice', 'eggs', 'peas'],
      tags: ['Rice', 'Eggs', 'Chinese'],
    },
    ing: ['250g cooked rice, cooled', '2 eggs', '100g peas', '2 tbsp soy sauce', '4 spring onions'],
    steps: [
      'Scramble the eggs in a hot pan, then set them aside.',
      'Fry the rice and peas until steaming hot.',
      'Stir the eggs, soy sauce and spring onions through.',
    ],
    ...{
      serves: '2',
      time: '15 minutes',
      by: '',
      tip: 'Cool the rice quickly and keep it in the fridge.',
    },
  },
];

export const fullRecipes = (added) =>
  cards.map(({ t, i, tags, ...full }, n) => ({
    ...{ id: 'rcards0' + n, t, p: '', i, tags, look: [], full },
    ...{ accepted: {}, added: { ...added, how: 'card' } },
  }));
