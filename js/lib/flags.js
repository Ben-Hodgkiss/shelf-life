// What makes a recipe "Needs a look", and what someone has already said is fine.
export const NEEDS_LOOK = 'Needs a look';

export const UNREADABLE = 'Some words could not be read';
export const NO_PAGE = 'No page number';
export const NO_INGREDIENTS = 'No ingredients found';
export const NO_METHOD = 'No method found';
export const MISSING_HEADING =
  'Its ingredient heading is on a page not read yet, so an ingredient may be missing';

export const joinFlags = (l) => l.map((x) => x.replace(/\.$/, '')).join('. ');

const unreadIn = (lines) => String((lines || []).join('\n')).split('[?]').length - 1;

export const countUnread = (full) =>
  unreadIn(full?.ing) + unreadIn(full?.steps) + unreadIn([full?.tip || '']);

// Problems that can be seen from the recipe itself, so they come and go as it changes
const messages = {
  page: NO_PAGE,
  ingredients: NO_INGREDIENTS,
  method: NO_METHOD,
  unread: UNREADABLE,
};
const isSeen = (flag, message) => flag.startsWith(message);

// How many of each problem a recipe has. Those with none are left out
export function countProblems({ p, i, full }) {
  const counts = {
    page: full || p ? 0 : 1,
    ingredients: (full ? full.ing : i)?.length ? 0 : 1,
    method: !full || full.steps?.length ? 0 : 1,
    unread: countUnread(full),
  };
  return Object.fromEntries(Object.entries(counts).filter(([, count]) => count));
}

// What someone has said is fine, as numbers of each problem. One more than that and it needs a look again.
// Recipes saved before this was kept have only a list of what was still wrong, so the rest had been accepted
export function acceptedIn(recipe) {
  if (recipe.accepted) return recipe.accepted;
  if (!Array.isArray(recipe.look)) return {};
  const { ing, steps } = recipe.full || {},
    counts = countProblems({ ...recipe, full: recipe.full && { ing, steps } });
  return Object.fromEntries(
    Object.entries(counts).filter(
      ([kind]) => !recipe.look.some((flag) => isSeen(flag, messages[kind])),
    ),
  );
}

export const mostOf = (a, b) => {
  const most = { ...a };
  for (const [kind, count] of Object.entries(b)) most[kind] = Math.max(count, most[kind] || 0);
  return most;
};

export const problemsLeft = (recipe, accepted = {}) =>
  Object.entries(countProblems(recipe))
    .filter(([kind, count]) => count > (accepted[kind] || 0))
    .map(([kind]) => messages[kind]);

// Reasons that came from the scan and cannot be worked out again, so they are saved with the recipe
export const onlyFromScan = (flags) =>
  (flags || []).filter(
    (flag) =>
      !Object.values(messages).some((message) => isSeen(flag, message)) &&
      !/^Listed on pages/.test(flag),
  );
