import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../../js/lib/state.js';
import { buildRecipes } from '../../js/lib/library.js';
import { countProblems, problemsLeft } from '../../js/lib/flags.js';
import { completing, identity } from '../../js/lib/identity.js';
import { checkTags } from '../../js/lib/sure-tags.js';

const build = (...recipes) => {
  state.books = [{ id: 'pond', full: 'The Pond Street Cookbook' }];
  state.batches = [{ id: 'b1', book: 'pond', recipes }];
  buildRecipes();
  return state.recipes;
};
const recipe = (t, i, more = {}) => ({ t, p: '12', i, ...more });
const full = { ing: ['2 leeks'], steps: ['Stir'], tip: '' };

test('the level says how much we have of a recipe', () => {
  const levels = build(
    recipe('Trumpet stew', ['leek']),
    recipe('Harbour stew', ['leek', 'feta']),
    // The title names one the index does not list
    recipe('Feta trumpets', ['leek']),
    recipe('Hat soup', ['leek'], { full }),
    recipe('Kite soup', ['leek'], { full: { ...full, steps: [] } }),
  ).map((r) => r.level);
  assert.deepEqual(levels, [
    'Bare bones',
    'Main ingredients',
    'Main ingredients',
    'Full recipe',
    'Bare bones',
  ]);
});

test('a word that could not be read is noticed in the tips as well', () => {
  const [r] = build(recipe('Hat soup', ['leek'], { full: { ...full, tip: 'Serve with [?]' } }));
  assert.deepEqual(r.look, ['Some words could not be read']);
});

test('something said to be fine stays fine, until there is more wrong with it', () => {
  const unread = (n) =>
      recipe('Hat soup', ['leek'], { full: { ...full, ing: Array(n).fill('[?]') } }),
    accepted = countProblems(unread(2));
  assert.deepEqual(problemsLeft(unread(2), accepted), []);
  assert.deepEqual(problemsLeft(unread(1), accepted), []);
  assert.deepEqual(problemsLeft(unread(3), accepted), ['Some words could not be read']);
  assert.deepEqual(
    problemsLeft({ ...unread(2), i: ['leek'], full: { ing: [], steps: [] } }, accepted),
    ['No ingredients found', 'No method found'],
  );
});

test('recipes saved before that was kept are not flagged again', () => {
  assert.deepEqual(build(recipe('Hat soup', [], { p: '', look: [] }))[0].look, []);
  assert.deepEqual(build(recipe('Hat soup', [], { look: ['No ingredients found'] }))[0].look, [
    'No ingredients found',
  ]);
  // Put right since, so it goes by itself
  assert.deepEqual(
    build(recipe('Hat soup', ['leek'], { look: ['No ingredients found'] }))[0].look,
    [],
  );
});

test('who added a recipe is kept for life, and who completed it is added', () => {
  state.me = 'someone';
  const first = identity(null, 'index');
  assert.equal(first.added.how, 'index');
  assert.equal(first.added.by, 'someone');
  state.me = 'someone else';
  assert.deepEqual(identity(first, 'typed').added, first.added);
  assert.equal(completing(first, { full }, 'photo').completed.by, 'someone else');
  assert.deepEqual(completing({ full }, { full }, 'typed'), {});
  // Nothing is made up for a recipe from before this was kept
  assert.equal(identity({ id: 'rabc1234' }, 'typed').added, undefined);
});

const book = { full: 'The Pond Street Cookbook' };

test('a main ingredient Claude missed is added', () => {
  const tags = (t, i, chosen = []) => checkTags(chosen, { t, i }, book);
  assert.deepEqual(tags('Lighthouse frittata', ['eggs', 'ham'], ['French', 'Eggs']), [
    'French',
    'Pork',
    'Eggs',
  ]);
  assert.deepEqual(tags('Hat soup', ['chicken stock', 'green beans']), []);
  assert.deepEqual(tags('Veggie kites', ['vegetarian sausages']), []);
  assert.deepEqual(tags('Not-duck pancakes', ['bacon']), ['Pork']);
});

test('a diet tag needs the title or the book to back it up', () => {
  const tags = (t, i, chosen, more) => checkTags(chosen, { t, i }, { ...book, ...more });
  assert.deepEqual(tags('Stuffed peppers', ['peppers'], ['Vegetarian']), []);
  assert.deepEqual(tags('Veggie kites', ['leek'], ['Vegetarian']), ['Vegetarian']);
  assert.deepEqual(tags('Hidden veggie kites', ['leek'], []), []);
  assert.deepEqual(tags('Vegan kites', ['leek'], []), ['Vegetarian', 'Vegan']);
  assert.deepEqual(tags('Hat soup', ['leek', 'gluten-free'], []), ['Gluten-free']);
  assert.deepEqual(tags('Hat pie', ['ham', 'gluten-free flour', 'vegan cheese'], []), ['Pork']);
  assert.deepEqual(tags('Hat soup', ['leek'], [], { full: 'Slow Cooker Hats' }), ['Slow cooker']);
});
