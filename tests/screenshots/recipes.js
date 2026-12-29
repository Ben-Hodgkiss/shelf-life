// A fuller shelf than the tests need, so the pictures look like the real thing. All of it is made up.
const books = [
  ['pond', 'The Pond Street Cookbook', 'Pond Street', '#0b6a45'],
  ['attic', 'Suppers from the Attic', 'Attic Suppers', '#8c2f39'],
  ['wobbly', 'Wobbly Table Air Fryer', 'Wobbly Table', '#e0a100', { light: true }],
  ['wobbly2', 'Wobbly Table One Pot', 'Wobbly One Pot', '#d9622b'],
  ['tides', 'Low Tide, High Tea', 'Low Tide', '#1f5d8c'],
  ['moon', 'Moonlit Curries', 'Moonlit Curries', '#5b3a8c'],
  ['allot', 'The Allotment Year', 'Allotment Year', '#4d7c2a'],
  ['bus', 'Soups for the Night Bus', 'Night Bus Soups', '#b83280'],
  ['cards', 'Our own cards', 'Our Cards', '#e8dcc0', { light: true, whole: true }],
];

// Book, title, page, ingredients, tags, and anything else
const recipes = [
  ['pond', 'Lighthouse feta pie', '12', 'feta, courgette, filo pastry', 'Pie or pastry, Greek'],
  ['pond', 'Tuesday lentil pot', '20', 'lentils, carrot, feta', 'Stew'],
  ['pond', 'Postman’s cheddar toast', '31', 'cheddar, bread', 'Sandwich or toast'],
  ['attic', 'Ladder-top pasta', '44', 'pasta, feta, tomatoes', 'Pasta, Italian'],
  ['attic', 'Rainy day chicken', '58', 'chicken, leek, cream', 'Chicken'],
  ['wobbly', 'Rocket-shaped courgettes', '5', 'courgette, feta', 'Sides'],
  ['wobbly', 'Wonky potato wedges', '17', 'potatoes, paprika', 'Sides'],
  ['wobbly2', 'Everything-in rice', '29', 'rice, peppers, chorizo', 'Pork, Spanish'],
  ['tides', 'Harbour wall fish pie', '63', 'cod, potatoes, peas', 'Fish, Pie or pastry'],
  ['moon', 'Lantern chickpea curry', '36', 'chickpeas, spinach, coconut milk', 'Curry, Indian'],
  ['moon', 'Umbrella noodles', '48', 'noodles, coconut milk, lime', 'Noodles, Thai'],
  ['allot', 'Wheelbarrow salad', '71', 'beetroot, feta, walnuts', 'Salad'],
  ['bus', 'Last stop tomato soup', '9', 'tomatoes', 'Soup'],
];

const list = (text) => text.split(', ');

export const pictureLibrary = () => ({
  books: Object.fromEntries(
    books.map(([id, full, short, color, more], order) => [
      id,
      { full, short, order, color, light: false, theme: 'General', done: true, ...more },
    ]),
  ),
  batches: Object.fromEntries([
    ...recipes.map(([book, t, p, i, tags], n) => [
      'b' + n,
      {
        book,
        added: 1,
        recipes: [
          { id: 'r' + String(n).padStart(7, '0'), t, p, i: list(i), tags: list(tags), look: [] },
        ],
      },
    ]),
    [
      'cards',
      {
        book: 'cards',
        added: 1,
        recipes: [
          {
            ...{ id: 'rpuddle1', t: 'Puddle cake', p: '', i: ['eggs', 'lemon'], look: [] },
            tags: ['Pudding or cake'],
            full: {
              ing: ['3 eggs', '1 lemon', '175g self-raising flour', '175g butter', '175g sugar'],
              steps: [
                'Beat everything together until smooth.',
                'Bake for 35 minutes, until golden.',
                'Pour over the lemon juice while it is still warm.',
              ],
              ...{ serves: '8', time: '50 minutes', by: 'Grandad', tip: 'Best eaten warm.' },
            },
          },
        ],
      },
    ],
  ]),
});
