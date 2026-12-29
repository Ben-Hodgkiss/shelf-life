// Turning titles and ingredients into words that can be compared.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

// The part of a word that singular and plural share. It is only for comparing, so "pie" and "pies" can both be "py"
export const stem = (w) =>
  w.length < 4
    ? w.replace(/ie$/, 'y')
    : w
        .replace(/ies?$/, 'y')
        .replace(/(o|ch|sh|ss|x)es$/, '$1')
        .replace(/([^s])s$/, '$1');

// Written as one word or two, with or without a hyphen: "sun-dried", "sun dried" and "sundried"
const oneOrTwo =
  'sun dried, butter bean, bean sprout, fish cake, fish finger, hot dog, hot pot, tray bake, flat bread, chick pea, sweet corn, bread crumb, meat ball, butter milk, butter nut, mange tout, corn flour, corn flake, pop corn, stir fry, five spice, lemon grass, water cress, pan cake, cheese cake, ginger bread, crab stick, horse radish'
    .split(', ')
    .map((x) => x.split(' '));
const joins = new Map(oneOrTwo.map(([a, b]) => [a + ' ' + b, a + b]));
const joining = new RegExp(
  `\\b(${[...new Set(oneOrTwo.map((x) => x[0]))].join('|')})[^a-z0-9,&]+(${[...new Set(oneOrTwo.map((x) => x[1]))].join('|')})`,
  'g',
);

// Other spellings, and common slips
const spellings = {
  chili: 'chilli',
  chilis: 'chilli',
  chilies: 'chilli',
  chile: 'chilli',
  haloumi: 'halloumi',
  mozarella: 'mozzarella',
  mozzarela: 'mozzarella',
  brocolli: 'broccoli',
  brocoli: 'broccoli',
  spagetti: 'spaghetti',
  parmesean: 'parmesan',
  bulghur: 'bulgur',
  kofte: 'kofta',
  barbecue: 'bbq',
  barbeque: 'bbq',
  piri: 'peri',
  daal: 'dal',
  dhal: 'dal',
  dahl: 'dal',
  choy: 'choi',
  bok: 'pak',
  sour: 'soured',
  worcester: 'worcestershire',
  nan: 'naan',
  arrabiata: 'arrabbiata',
  linguini: 'linguine',
  portabella: 'portobello',
  peperonata: 'pepperonata',
  pastitsio: 'pastichio',
  caramelized: 'caramelised',
  whiskey: 'whisky',
  peshawari: 'peshwari',
};

export const words = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(pumpkin|sunflower|sesame|poppy|mustard) seeds?\b/g, '$1seed')
    .replace(/\bchocolate chips?\b/g, 'chocolatechip')
    // Tinned tomatoes are kept apart from fresh ones
    .replace(
      /\b(tinned|canned|chopped|tins? of|cans? of)( (chopped|plum|cherry))* tomato(es)?\b/g,
      'tinnedtomato',
    )
    .replace(joining, (all, a, b) => joins.get(a + ' ' + b) || all)
    .replace(/(\w)['’](\w)/g, '$1$2')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((w) => stem(spellings[w] || w));

export const phrase = (t) => words(t).join(' ');

export const phrasesIn = (ws) => {
  const o = new Set();
  for (let i = 0; i < ws.length; i++)
    for (let n = 1; n <= 4 && i + n <= ws.length; n++) o.add(ws.slice(i, i + n).join(' '));
  return o;
};

export const splitList = (s) =>
  String(s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export const splitLines = (s) =>
  String(s || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

// "Barley bake" and "Aubergine, turnip & barley bake" on the same page are one recipe
export const titleKey = (t) =>
  [...new Set(words(t))]
    .filter((w) => !['with', 'and', 'the', 'in'].includes(w))
    .sort()
    .join(' ');

export const uniqueIngredients = (a) => {
  const o = [];
  for (const x of [...a].sort((p, q) => q.length - p.length)) {
    const k = phrase(x);
    if (k && !o.some((y) => phrase(y) === k || phrase(y) === k + ' cheese')) o.push(x);
  }
  return a.filter((x) => o.includes(x)).filter((x, i, z) => z.indexOf(x) === i);
};

export const pageSpan = (a) => {
  const r = [];
  for (const n of a) {
    const l = r[r.length - 1];
    l && n === l[1] + 1 ? (l[1] = n) : r.push([n, n]);
  }
  const t = r.map(([from, to]) => (from === to ? '' + from : from + '-' + to));
  return t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0] || '';
};
