// Reasons a recipe is marked "Needs a look".

export const UNREADABLE = 'Some words could not be read';

export const NO_PAGE = 'No page number';

export const NEEDS_LOOK = 'Needs a look';

export const MISSING_HEADING =
  'Its ingredient heading is on a page not read yet, so an ingredient may be missing';

export const NO_INGREDIENTS = 'No ingredients found';

export const joinFlags = (l) => l.map((x) => x.replace(/\.$/, '')).join('. ');

export const hasUnread = (f) =>
  (f.ing || []).concat(f.steps || []).some((x) => String(x).includes('[?]'));
