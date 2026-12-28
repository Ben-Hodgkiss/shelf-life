// Which foods count as which, so "cheese" also finds feta.
import { phrase, stem, words } from './text.js';

// Which foods count as which. words.json is the English part of the Open Food Facts ingredient taxonomy (ODbL):
// one row per food, [names split by |, ...row numbers of its parents]. "mine" fills its gaps for home cooking.
export const homeCooking = {
  mince:
    'minced beef, minced pork, minced meat, beef mince, bolognese, keema, meatball, ragu, cottage pie',
  greens: 'spinach, kale, chard, cavolo nero, cabbage, spring greens, pak choi, rocket',
  seafood: 'fish, shellfish, shrimp, squid',
  'root vegetable': 'root veg, swede',
  vegetable: 'veg, veggie, squash, beansprout',
  squash: 'butternut, butternut squash, pumpkin, acorn squash',
  pasta:
    'orzo, gnocchi, rigatoni, fusilli, farfalle, conchiglie, tortellini, pappardelle, cannelloni, linguini, lasagna, mac, carbonara, bolognese',
  rice: 'risotto, paella, biryani, pilaf, nasi goreng, jambalaya, kedgeree',
  noodle: 'ramen, chow mein, pad thai, vermicelli, laksa',
  bread:
    'toast, bagel, sourdough, naan, ciabatta, brioche, focaccia, bun, sub roll, pitta, crumpet, muffin',
  wrap: 'tortilla, fajita, burrito, enchilada, quesadilla, taco',
  egg: 'omelette, frittata, shakshuka, quiche',
  potato: 'mash, jacket potato, rosti, french fries, potato wedge',
  lentil: 'dal, daal, dhal',
  chickpea: 'hummus, falafel',
  bean: 'cannellini, haricot, kidney bean, borlotti, butter bean, butterbean, baked bean, black bean, pinto, edamame, green bean, runner bean',
  pork: 'gammon, chorizo, pancetta, sausage, prosciutto, parma ham, bacon, ham',
  sausage: 'chorizo, nduja, frankfurter, chipolata, hot dog, merguez',
  bacon: 'pancetta',
  beef: 'brisket, steak, sirloin, rump, minced beef',
  lamb: 'kofta',
  meat: 'beef, pork, lamb, chicken, turkey, duck, mince, sausage',
  cabbage: 'slaw, coleslaw',
  onion: 'shallot',
  aubergine: 'parmigiana, moussaka, baba ganoush',
  seed: 'pumpkin seed, sunflower seed, sesame seed, poppy seed',
  cheese: 'boursin, philadelphia, burrata, pecorino, quark, macaroni cheese',
  curry: 'korma, tikka, madras, jalfrezi, bhuna, balti, massaman, rogan josh, katsu, dopiaza',
  nut: 'cashew, pecan, pistachio, macadamia',
  fish: 'fishcake, fishfinger',
};

// Links in words.json that do not help here: peppercorns are not a kind of pepper
const unlinked = [
  ['bean', 'beansprout'],
  ['chilli', 'hot sauce'],
  ['chilli', 'salsa'],
  ['hot sauce', 'salsa'],
  ['bread', 'tortilla wrap'],
  ['flatbread', 'tortilla wrap'],
  ['kidney bean', 'cannellini bean'],
  ['tomato', 'passata'],
  ['tomato', 'tinned tomatoes'],
  ['pepper', 'peppercorn'],
  ['pepper', 'black pepper'],
];

// The same food under different names. Either name finds both
const sameFood = [
  'coriander, cilantro',
  'kidney bean, red kidney bean',
  'ginger, root ginger, ginger root',
  'mince, minced meat, ground meat',
  'beef mince, minced beef, ground beef',
  'pork mince, minced pork, ground pork',
  'lamb mince, minced lamb, ground lamb',
  'turkey mince, minced turkey, ground turkey',
  'cream cheese, soft cheese, philadelphia',
  'parmesan, parmigiano, parmigiano reggiano, italian hard cheese, grana padano',
  'aubergine, eggplant',
  'courgette, zucchini',
  'sweetcorn, corn on the cob',
  'swede, rutabaga, neep',
  'beetroot, beet',
  'chickpea, garbanzo, garbanzo bean',
  'edamame, edamame bean',
  'broad bean, fava bean',
  'polenta, cornmeal',
  'natural yoghurt, plain yoghurt',
  'tortilla wrap, tortilla, wrap',
  'mac and cheese, macaroni cheese, mac n cheese, mac cheese',
  'ketchup, tomato ketchup',
  'tomato puree, tomato paste',
  'passata, tomato passata',
  'hoisin, hoisin sauce',
  'teriyaki, teriyaki sauce',
  'cocoa, cocoa powder',
  'cola, coke',
  'pine nut, pine kernel',
  'pak choi, chinese leaf',
];

// Not the same, but worth showing below. Many indexes say "tomatoes" when they mean a tin
const closeTo = {
  'tinned tomatoes': 'tomato, passata',
  passata: 'tinned tomatoes',
};

const ukSense = { pepper: 'bell pepper', peppers: 'bell pepper' }; // UK sense

export const fillerWords = new Set(
  'three last lonely sad bendy wrinkly squashy burnt birthday rudolph innards that those for so too much many a an of the half some leftover fresh frozen tin tinned can pack bag bit few old spare jar bunch cooked roast roasted'
    .split(' ')
    .map(stem),
);

export const cutWords = new Set(
  'breast thigh leg wing drumstick fillet loin shoulder chop diced smoked baby cherry plum mature grated sliced red white brown green'
    .split(' ')
    .map(stem),
);

// "milk" should not find coconut milk, unless coconut was asked for
export const notThese = {
  milk: 'coconut almond condensed oat evaporated',
  butter: 'peanut almond nut bean',
  potato: 'sweet',
  egg: 'noodle mini',
  tomato: 'sundried puree ketchup',
  rice: 'vinegar noodle wine krispie',
  chip: 'tortilla',
  chilli: 'seasoning',
  bagel: 'seasoning',
  hotdog: 'bun',
  tortilla: 'chip',
  cherry: 'tomato',
  plum: 'tomato',
  chestnut: 'mushroom',
  oyster: 'mushroom sauce',
  sugar: 'snap',
  ginger: 'nut beer ale wine',
  nut: 'ginger water',
  kidney: 'bean',
  rib: 'eye',
  cress: 'water',
  fry: 'stir scampi',
  apple: 'vinegar cider',
  cream: 'cheese ice custard',
  pepper: 'black white cayenne peppercorn',
  fish: 'sauce',
  bean: 'sprout sauce',
  lemon: 'grass sole',
};

export const byProducts = new Set(
  'jam jelly curd syrup essence liqueur cracker biscuit cornflour stock broth powder flour oil vinegar juice extract starch protein flavouring flavour gravy cube bone sprout'
    .split(' ')
    .map(stem),
);

export const noMeat = new Set(['vegetarian', 'veggie', 'vegan', 'mccartney', 'quorn'].map(stem));

const vagueWords = new Set(
  'vegetable veg fruit dairy meat animal plant herb spice cereal legume pulse condiment preparation'
    .split(' ')
    .map(stem),
);

const childrenOf = new Map();

const parentsOf = new Map();

const mainNames = new Map();

export let displayNames = new Map();

const linkFoods = (p, k) => {
  if (p === k) return;
  if (!childrenOf.has(p)) childrenOf.set(p, new Set());
  childrenOf.get(p).add(k);
  if (!parentsOf.has(k)) parentsOf.set(k, new Set());
  parentsOf.get(k).add(p);
};

export const mainNameOf = (p) => mainNames.get(p) || p;

function learnFoods(rows) {
  const main = rows.map((r) => {
    const a = r[0].split('|').map(phrase),
      m = a.map((x) => mainNames.get(x)).find(Boolean) || a[0];
    a.forEach((x, i) => {
      if (!mainNames.has(x)) mainNames.set(x, m);
      if (!displayNames.has(x)) displayNames.set(x, r[0].split('|')[i]);
    });
    return m;
  });
  rows.forEach((r, i) => r.slice(1).forEach((j) => linkFoods(main[j], main[i])));
}

function learnHomeCooking() {
  for (const [g, v] of Object.entries(homeCooking)) {
    const p = mainNameOf(phrase(g));
    if (!displayNames.has(phrase(g))) displayNames.set(phrase(g), g);
    for (const k of v.split(',')) {
      const q = phrase(k);
      if (!displayNames.has(q)) displayNames.set(q, k.trim());
      linkFoods(p, mainNameOf(q));
    }
  }
}

function learnSameFood() {
  for (const names of sameFood) {
    const all = names.split(',').map(phrase);
    for (const x of all) mainNames.set(x, all[0]);
  }
}

function unlinkFoods() {
  for (const [p, k] of unlinked) {
    childrenOf.get(mainNameOf(phrase(p)))?.delete(mainNameOf(phrase(k)));
    parentsOf.get(mainNameOf(phrase(k)))?.delete(mainNameOf(phrase(p)));
  }
}

let otherNames = new Map();

let planCache = {};

function groupNames() {
  otherNames = new Map();
  for (const [a, m] of mainNames) {
    if (!otherNames.has(m)) otherNames.set(m, []);
    otherNames.get(m).push(a);
  }
  planCache = {};
}

const walkFoods = (from, map) => {
  const seen = new Set([from]),
    q = [from];
  while (q.length)
    for (const k of map.get(q.pop()) || [])
      if (!seen.has(k)) {
        seen.add(k);
        q.push(k);
      }
  return seen;
};

const allSpellings = (set) => new Set([...set].flatMap((x) => [x, ...(otherNames.get(x) || [])]));

// Everything a search covers: wide = more specific foods, up = the broader words a book's index might use instead
export function searchPlan(c) {
  if (planCache[c]) return planCache[c];
  const all = words(ukSense[c.trim()] || c).filter((w) => !fillerWords.has(w)),
    raw = words(c).filter((w) => !fillerWords.has(w)),
    core = raw.filter((w) => !cutWords.has(w)),
    n = mainNameOf(all.join(' '));
  const known = childrenOf.has(n) || parentsOf.has(n) || otherNames.has(n),
    ok = (p) => {
      const w = p.split(' ');
      return (
        p !== 'fry' &&
        (raw.join(' ') === p ||
          (!w.some((x) => byProducts.has(x) && !raw.includes(x)) &&
            !raw.some((x) =>
              (notThese[x] || '')
                .split(' ')
                .some((y) => y && w.includes(stem(y)) && !raw.includes(stem(y))),
            )))
      );
    };
  // Plain tomatoes are no use for sun-dried ones, nor chicken for chicken stock. Lemons will do for lemon juice
  const anotherThing = (ws) =>
    raw.some((w) => byProducts.has(w) && w !== 'juice' && !ws.includes(w)) ||
    ws.some((w) =>
      (notThese[w] || '')
        .split(' ')
        .some((y) => y && raw.includes(w) && raw.includes(stem(y)) && !ws.includes(stem(y))),
    );
  const wide = new Set(known ? [...allSpellings(walkFoods(n, childrenOf))].filter(ok) : []),
    above = new Set(
      known
        ? [...allSpellings(walkFoods(n, parentsOf))].filter(
            (p) => !vagueWords.has(p) && !wide.has(p) && !anotherThing(p.split(' ')),
          )
        : [],
    );
  for (const [food, close] of Object.entries(closeTo))
    if (mainNameOf(phrase(food)) === n) for (const x of close.split(',')) above.add(phrase(x));
  return (planCache[c] = { raw, core, wide, above, main: known && n });
}

learnSameFood();
learnHomeCooking();
groupNames();

// Swap in the full list once words.json has loaded
export function loadFoods(rows) {
  childrenOf.clear();
  parentsOf.clear();
  mainNames.clear();
  displayNames = new Map();
  learnSameFood();
  learnFoods(rows);
  learnHomeCooking();
  unlinkFoods();
  groupNames();
}
