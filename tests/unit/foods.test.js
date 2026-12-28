import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadFoods } from '../../js/lib/foods.js';
import { matchScore, searchable } from '../../js/lib/search.js';

loadFoods(JSON.parse(readFileSync(new URL('../../words.json', import.meta.url))));

const score = (ingredient, search) => matchScore({ L: [searchable(ingredient)] }, search);

// Any name in a row finds an ingredient written as any other
const same = [
  ['sun-dried tomatoes', 'sun dried tomatoes', 'sundried tomatoes', 'sun‑dried tomato'],
  ['butter beans', 'butterbeans', 'butter-beans'],
  ['bean sprouts', 'beansprouts'],
  ['fish cakes', 'fishcakes'],
  ['hot dogs', 'hotdogs'],
  ['meatballs', 'meat balls'],
  ['mangetout', 'mange tout', 'mange-tout'],
  ['stir-fry vegetables', 'stir fry vegetables', 'stirfry vegetables'],
  ['five-spice', 'five spice', 'fivespice'],
  ['goat’s cheese', "goat's cheese", 'goats cheese', 'goat cheese'],
  ['chilli', 'chillies', 'chili', 'chilies'],
  ['halloumi', 'haloumi'],
  ['linguine', 'linguini'],
  ['portobello mushrooms', 'portabella mushrooms'],
  ['whisky', 'whiskey'],
  ['pak choi', 'bok choy', 'pak choy'],
  ['crème fraîche', 'creme fraiche'],
  ['lentil dal', 'lentil dhal', 'lentil daal'],
  ['coriander', 'cilantro'],
  ['beef mince', 'minced beef', 'ground beef'],
  ['cream cheese', 'soft cheese', 'Philadelphia'],
  ['Parmesan', 'parmigiano', 'Italian hard cheese'],
  ['aubergine', 'eggplant'],
  ['courgette', 'zucchini'],
  ['spring onions', 'scallions'],
  ['tortilla wraps', 'tortillas', 'wraps'],
  ['cocoa', 'cocoa powder'],
  ['tinned tomatoes', 'chopped tomatoes', 'half a tin of tomatoes', 'canned tomatoes'],
  ['kidney beans', 'red kidney beans'],
  ['ginger', 'root ginger'],
];

test('a food is found however it is spelt or named', () => {
  for (const names of same)
    for (const a of names)
      for (const b of names) assert.equal(score(a, b), 1, `${b} should find ${a}`);
});

test('foods that only look alike are kept apart', () => {
  for (const [search, ingredient] of [
    ['tomatoes', 'sun-dried tomatoes'],
    ['tomatoes', 'tinned tomatoes'],
    ['tomatoes', 'chopped tomatoes'],
    ['tomatoes', 'passata'],
    ['tomato purée', 'passata'],
    ['sun-dried tomatoes', 'tomatoes'],
    ['cherries', 'cherry tomatoes'],
    ['plums', 'baby plum tomatoes'],
    ['potatoes', 'tortilla chips'],
    ['chips', 'tortilla chips'],
    ['bread', 'tortilla wraps'],
    ['fries', 'stir-fry vegetables'],
    ['beans', 'beansprouts'],
    ['beans', 'black bean sauce'],
    ['meat', 'kidney beans'],
    ['meat', 'vegetarian sausages'],
    ['pork', 'vegetarian sausages'],
    ['kidney beans', 'cannellini beans'],
    ['nuts', 'chestnut mushrooms'],
    ['nuts', 'water chestnuts'],
    ['nuts', 'ginger nut biscuits'],
    ['chestnuts', 'chestnut mushrooms'],
    ['seafood', 'oyster mushrooms'],
    ['sugar', 'sugar snap peas'],
    ['ginger', 'ginger beer'],
    ['lemons', 'lemon sole'],
    ['cakes', 'fish cakes'],
    ['peppers', 'peppercorns'],
    ['black pepper', 'peppers'],
    ['chicken stock', 'chicken'],
    ['chilli', 'salsa'],
  ])
    assert.equal(score(ingredient, search), 0, `${search} should not find ${ingredient}`);
});

test('tinned tomatoes also show plain tomatoes and passata, as close matches', () => {
  assert.equal(score('tomatoes', 'tinned tomatoes'), 0.5);
  assert.equal(score('passata', 'half a tin of tomatoes'), 0.5);
  assert.equal(score('tinned tomatoes', 'passata'), 0.5);
  assert.equal(score('tomatoes', 'passata'), 0);
});

test('the wider family still counts', () => {
  for (const [search, ingredient] of [
    ['sausages', 'vegetarian sausages'],
    ['beans', 'butter beans'],
    ['tomatoes', 'cherry tomatoes'],
    ['nuts', 'cashews'],
    ['fish', 'fish cakes'],
    ['vegetables', 'beansprouts'],
    ['mushrooms', 'oyster mushrooms'],
    ['peas', 'sugar snap peas'],
  ])
    assert.equal(score(ingredient, search), 1, `${search} should find ${ingredient}`);
});
