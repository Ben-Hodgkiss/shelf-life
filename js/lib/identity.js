// A recipe keeps its ID and tags for life, however often it is edited or scanned again.
const letters = '0123456789abcdefghijklmnopqrstuvwxyz';

export const newRecipeId = () =>
  'r' + Array.from(crypto.getRandomValues(new Uint8Array(7)), (n) => letters[n % 36]).join('');

// What a new copy of a recipe takes from the old one. With no old one, it gets an ID of its own
export function identity(old) {
  const o = { id: old?.id || newRecipeId() };
  if (old?.tags?.length) o.tags = old.tags;
  return o;
}
