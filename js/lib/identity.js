// A recipe keeps its ID, its tags and who added it for life, however often it is edited or scanned again.
import { state } from './state.js';

const letters = '0123456789abcdefghijklmnopqrstuvwxyz';

export const newRecipeId = () =>
  'r' + Array.from(crypto.getRandomValues(new Uint8Array(7)), (n) => letters[n % 36]).join('');

// Who did something to a recipe, when, and how: "index", "card", "photo" or "typed"
export const doneNow = (how) => ({ how, by: state.me, at: Date.now() });

// What a new copy of a recipe takes from the old one. With no old one, it gets an ID of its own.
// "how" is how this copy came about
export function identity(old, how) {
  const kept = { id: old?.id || newRecipeId() };
  if (old?.tags?.length) kept.tags = old.tags;
  if (old?.added) kept.added = old.added;
  else if (!old && how) kept.added = doneNow(how);
  if (old?.completed) kept.completed = old.completed;
  return kept;
}

// Marks who added the full recipe, where before there was only what the index said
export const completing = (old, recipe, how) =>
  old && !old.full && recipe.full ? { completed: doneNow(how) } : {};
