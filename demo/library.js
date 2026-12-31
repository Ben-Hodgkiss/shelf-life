// The shelf in the demo and in the README pictures. Every book and recipe is made up.
import { fullRecipes } from './full-recipes.js';

const pale = { light: true };

// ID, title, spine, colour, type of cooking, and anything else. One is unfinished, so there is a book to scan into
const books = [
  ['pond', 'The Pond Street Cookbook', 'Pond Street', '#0b6a45', 'General'],
  ['attic', 'Suppers from the Attic', 'Attic Suppers', '#8c2f39', 'General'],
  ['wobbly', 'Wobbly Table Air Fryer', 'Wobbly Table', '#e0a100', 'Air fryer', pale],
  ['wobbly2', 'Wobbly Table One Pot', 'Wobbly One Pot', '#d9622b', 'One-pot'],
  ['tides', 'Low Tide, High Tea', 'Low Tide', '#1f5d8c', 'General'],
  ['moon', 'Moonlit Curries', 'Moonlit Curries', '#5b3a8c', 'General'],
  ['allot', 'The Allotment Year', 'Allotment Year', '#4d7c2a', 'Vegetarian'],
  ['bus', 'Soups for the Night Bus', 'Night Bus Soups', '#b83280', 'Quick'],
  [
    'snail',
    'The Patient Snail Slow Cooker',
    'Patient Snail',
    '#3f5a5a',
    'Slow cooker',
    { done: false },
  ],
  ['crumb', 'A Crumb of Comfort', 'Crumb of Comfort', '#f2c6b6', 'Baking', pale],
  ['cards', 'Our own cards', 'Our Cards', '#e8dcc0', 'General', { ...pale, whole: true }],
];

// Title | page | ingredients | tags. A recipe with few ingredients shows what a brief index gives us
const recipes = {
  pond: `
Lighthouse feta pie | 12 | feta, courgette, filo pastry | Pie or pastry, Greek
Tuesday lentil pot | 20 | lentils, carrot, feta | Stew, Beans and pulses
Postman’s cheddar toast | 31 | cheddar, bread | Sandwich or toast
Umbrella stand sausages | 38 | sausages, onions, mustard | Pork, British
Duck pond risotto | 45 | risotto rice, peas, parmesan | Rice, Italian
Crossing patrol chilli | 52 | beef mince, kidney beans, peppers | Beef, Beans and pulses, Mexican
Garden gate frittata | 57 | eggs, spinach, feta | Eggs, Italian
Bandstand burgers | 64 | beef mince, burger buns, cheddar | Burger, Beef, American
Park bench wraps | 70 | chicken, tortillas, avocado | Wrap or taco, Chicken, Mexican
Two-bridge tagine | 78 | lamb, apricots, chickpeas | Lamb, Stew, North African`,
  attic: `
Ladder-top pasta | 44 | pasta, feta, tomatoes | Pasta, Italian
Rainy day chicken | 58 | chicken, leek, cream | Chicken
Suitcase lasagne | 61 | beef mince, lasagne sheets, mozzarella | Pasta, Beef, Italian
Dusty record dumplings | 66 | pork mince, cabbage, ginger | Pork, Chinese
Trunk call toad in the hole | 72 | sausages, eggs, flour | Pork, British
Rafters ramen | 80 | noodles, eggs, mushrooms | Noodles, Eggs, Japanese
Old map moussaka | 84 | lamb mince, aubergine, potatoes | Lamb, Bake, Greek
Cobweb carbonara | 91 | spaghetti, bacon, eggs | Pasta, Pork, Italian
Skylight schnitzel | 97 | pork, breadcrumbs | Pork, German
Hatbox hash | 103 | potatoes | Breakfast`,
  wobbly: `
Rocket-shaped courgettes | 5 | courgette, feta | Sides
Wonky potato wedges | 17 | potatoes, paprika | Sides
Leaning tower of halloumi | 22 | halloumi, peppers, courgette | Skewers or kebabs, Greek
Three-legged chicken | 28 | chicken, garlic, lemon | Chicken
Napkin-prop salmon | 33 | salmon, soy sauce, honey | Fish, Asian
Tilted tofu bites | 39 | tofu, cornflour, soy sauce | Tofu, Asian
Folded-beermat falafel | 46 | chickpeas, coriander | Beans and pulses, Middle Eastern
Slanted samosas | 51 | potatoes, peas, filo pastry | Pie or pastry, Indian
Uneven onion rings | 55 | onions | Sides`,
  wobbly2: `
Everything-in rice | 29 | rice, peppers, chorizo | Rice, Pork, Spanish
One spoon orzo | 34 | orzo, spinach, tomatoes | Pasta, Mediterranean
Single saucepan stroganoff | 41 | beef, mushrooms, soured cream | Beef, Eastern European
No-spare-lid jambalaya | 47 | rice, prawns, sausages | Rice, Seafood, Pork, American
Borrowed pot bean stew | 53 | butter beans, tomatoes, kale | Stew, Beans and pulses
Last clean pan pilaf | 60 | rice, chicken, apricots | Rice, Chicken, Turkish
Scrape-the-bottom stovies | 68 | potatoes, beef | Beef, British
Shared fork gnocchi | 75 | gnocchi, mozzarella, basil | Pasta, Italian`,
  tides: `
Harbour wall fish pie | 63 | cod, potatoes, peas | Fish, Pie or pastry, British
Rockpool linguine | 67 | linguine, prawns, garlic | Pasta, Seafood, Italian
Buoy bell fishcakes | 71 | haddock, potatoes, parsley | Fish, British
Driftwood mackerel | 77 | mackerel, beetroot | Fish
Seagull-proof tacos | 82 | cod, tortillas, cabbage | Fish, Wrap or taco, Mexican
Sandy sandwiches | 86 | tuna, bread, cucumber | Fish, Sandwich or toast
Foghorn chowder | 90 | sweetcorn, haddock, cream | Fish, Soup, American
Lobster pot paella | 94 | rice, mussels, chorizo | Rice, Seafood, Pork, Spanish
Tide table tart | 99 | salmon, leek, puff pastry | Fish, Pie or pastry
Beach hut scones | 104 | flour, butter, milk | Pudding or cake, British`,
  moon: `
Lantern chickpea curry | 36 | chickpeas, spinach, coconut milk | Curry, Beans and pulses, Indian
Umbrella noodles | 48 | noodles, coconut milk, lime | Noodles, Thai
New moon dal | 50 | lentils, tomatoes, ginger | Curry, Beans and pulses, Indian
Half moon keema | 54 | lamb mince, peas, potatoes | Curry, Lamb, Indian
Eclipse aubergine curry | 59 | aubergine, coconut milk | Curry, Thai
Crater chicken korma | 62 | chicken, almonds, cream | Curry, Chicken, Indian
Tidal prawn curry | 69 | prawns, coconut milk, lemongrass | Curry, Seafood, Thai
Star chart paneer | 74 | paneer, spinach | Curry, Indian
Orbit onion bhajis | 81 | onions, gram flour | Sides, Indian
Dark side rendang | 88 | beef, coconut milk, lemongrass | Curry, Beef, Malaysian and Indonesian`,
  allot: `
Wheelbarrow salad | 71 | beetroot, feta, walnuts | Salad, Vegetarian
Scarecrow slaw | 15 | cabbage, carrot, apples | Salad, Vegetarian
Shed roof ratatouille | 23 | aubergine, courgette, tomatoes | Stew, French, Vegetarian
Watering can gazpacho | 27 | tomatoes, cucumber, peppers | Soup, Spanish, Vegetarian
Broad bean bruschetta | 32 | broad beans, bread, ricotta | Sandwich or toast, Italian, Vegetarian
Compost heap curry | 40 | cauliflower, potatoes, spinach | Curry, Indian, Vegetarian
Runaway marrow bake | 49 | marrow, breadcrumbs, cheddar | Bake, Vegetarian
Beanpole pesto pasta | 56 | pasta, green beans, basil | Pasta, Italian, Vegetarian
Trowel-dug tartiflette | 65 | potatoes, onions, brie | Bake, French, Vegetarian
Blue ribbon rhubarb crumble | 83 | rhubarb, oats, flour | Pudding or cake, British, Vegetarian`,
  bus: `
Last stop tomato soup | 9 | tomatoes | Soup
Top deck leek and potato | 14 | leek, potatoes, cream | Soup, British
Ticket machine minestrone | 18 | pasta, kidney beans, carrot | Soup, Italian
Request stop ramen | 24 | noodles, mushrooms, spring onions | Soup, Noodles, Japanese
Depot dal soup | 30 | lentils, carrot, cumin | Soup, Curry, Beans and pulses, Indian
Night fare broccoli and stilton | 35 | broccoli, stilton | Soup, British
Bell cord borscht | 42 | beetroot, cabbage | Soup, Eastern European
Window seat pho | 43 | rice noodles, beef, lime | Soup, Noodles, Beef, Vietnamese`,
  snail: `
Garden path goulash | 11 | beef, peppers, paprika | Stew, Beef, Eastern European
All-afternoon pulled pork | 19 | pork, apples, cider | Pork, American
Shell-shaped pasta sauce | 25 | tomatoes, sausages, red wine | Pasta, Pork, Italian
Dawdling dhansak | 37 | lamb, lentils, spinach | Curry, Lamb, Indian
Unhurried ham | 48 | gammon, cola | Pork
Leafy lane chicken stew | 53 | chicken, pearl barley, carrot | Stew, Chicken
Slow road brisket | 60 | beef | Beef
Silver trail butternut chilli | 73 | butternut squash, black beans, tomatoes | Beans and pulses, Mexican`,
  crumb: `
Tea cosy ginger cake | 10 | flour, ginger, treacle | Pudding or cake, British
Elbow-deep focaccia | 16 | bread flour, olive oil, rosemary | Bread, Italian
Biscuit tin brownies | 26 | dark chocolate, eggs, butter | Pudding or cake, American
Sunday best trifle | 33 | raspberries, custard, cream | Pudding or cake, British
Lopsided lemon tart | 39 | lemon, eggs, shortcrust pastry | Pudding or cake, Pie or pastry, French
Banana skin muffins | 45 | bananas, flour, walnuts | Pudding or cake, American
Doorstep soda bread | 52 | flour, buttermilk | Bread
Tablecloth tiramisu | 58 | mascarpone, coffee, eggs | Pudding or cake, Italian`,
};

const words = (text) => text.split(',').map((word) => word.trim());

// Added over the last few weeks, so there is something recent on each card
const added = (n) => ({ how: 'index', by: 'me', at: Date.UTC(2026, 10, 1 + (n % 28)) });

const batchFor = (book, text, n) => ({
  book,
  added: added(n).at,
  recipes: text
    .trim()
    .split('\n')
    .map((line, i) => {
      const [t, p, ingredients, tags] = line.split('|').map((part) => part.trim());
      return {
        ...{ id: `r${n}${String(i).padStart(6, '0')}`, t, p, i: words(ingredients) },
        ...{ tags: words(tags), look: [], accepted: {}, added: added(n) },
      };
    }),
});

const favourites = { 'Lighthouse feta pie': 'me', 'Umbrella noodles': 'her', 'Puddle cake': 'me' };

// Newest first on the home page
const shortlisted = {
  'Lantern chickpea curry': 'her',
  'Lighthouse feta pie': 'me',
  'Ladder-top pasta': 'me',
};

const ideas = [
  ['A shopping list from the recipes we pick', 'next', { me: true, her: true }],
  ['Photos of what we cooked', 'idea', { her: true }],
  ['Show who added each favourite', 'done', {}],
];

export function demoLibrary() {
  const batches = Object.fromEntries(
    Object.entries(recipes).map(([book, text], n) => ['b-' + book, batchFor(book, text, n)]),
  );
  batches['b-cards'] = { book: 'cards', added: added(9).at, recipes: fullRecipes(added(9)) };
  const all = Object.values(batches).flatMap((batch) => batch.recipes);
  // One page number is missing, so Manage books has something that needs a look
  all.find((r) => r.t === 'Skylight schnitzel').p = '';
  return {
    books: Object.fromEntries(
      books.map(([id, full, short, color, theme, more], order) => [
        id,
        { full, short, order, color, light: false, theme, done: true, ...more },
      ]),
    ),
    batches,
    marks: Object.fromEntries(
      all
        .filter((r) => favourites[r.t] || shortlisted[r.t])
        .map((r, n) => [
          r.id,
          {
            ...(favourites[r.t] && { fav: { by: favourites[r.t], at: added(n).at } }),
            ...(shortlisted[r.t] && { shortlist: { by: shortlisted[r.t], at: added(n).at } }),
          },
        ]),
    ),
    ideas: Object.fromEntries(
      ideas.map(([text, list, likes], n) => [
        'idea' + n,
        { text, list, likes, by: 'me', at: added(n).at },
      ]),
    ),
  };
}
