// Changes to saved recipes. The new version is always written before the old one goes.
import { state } from '../lib/state.js';
import { countProblems, onlyFromScan } from '../lib/flags.js';
import { identity } from '../lib/identity.js';
import { buildRecipes, recipeKey } from '../lib/library.js';

// Settles a reason to look at a saved recipe. "change" is the page chosen, or nothing if it is fine as it is.
// As with an edit, the new version is written before the old one goes
export async function settleFlag(r, change) {
  const recipe = {
    ...identity(r),
    t: r.t,
    p: r.p,
    q: r.q || '',
    i: r.i,
    look: change ? onlyFromScan(r.look) : [],
    accepted: change ? r.accepted : countProblems(r),
    ...change,
  };
  if (r.full) recipe.full = r.full;
  if (r.ps && !recipe.ps) recipe.ps = r.ps;
  const { id } = await state.db
    .collection('batches')
    .add({ book: r.book, recipes: [recipe], added: Date.now() });
  await removeRecipe(r.k, id);
}

export const saveError = (e) =>
  e?.code === 'invalid_argument' || e?.code === 'not_granted'
    ? 'You can search but not save. Ask the page owner to share it with you as an Editor.'
    : e?.code === 'quota_exceeded'
      ? 'The store is full, so this was not saved.'
      : 'That did not save. Check your connection and try again.';

export async function removeRecipe(k, keep) {
  for (const b of [...state.batches]) {
    if (
      [keep].flat().includes(b.id) ||
      !(b.recipes || []).some((r) => recipeKey(b.book, r.t) === k)
    )
      continue;
    const s = await state.db.doc('batches/' + b.id).get();
    if (s.exists)
      await state.db
        .doc('batches/' + b.id)
        .update({ recipes: s.data().recipes.filter((r) => recipeKey(b.book, r.t) !== k) });
  }
}

// Save a favourite, a place on the shortlist, a "not for us" or a change of tags. It shows straight away, and is undone if it will not save
let marking = Promise.resolve();
export function saveMark(id, change) {
  const before = state.marks[id],
    show = (mark) => {
      state.marks = { ...state.marks };
      if (mark) state.marks[id] = mark;
      else delete state.marks[id];
      buildRecipes();
    };
  show({ ...before, ...change });
  const place = state.db.doc('marks/' + id),
    saved = marking.then(() => (before ? place.update(change) : place.set(change)));
  marking = saved.catch(() => {});
  return saved.catch((e) => {
    show(before);
    throw e;
  });
}
