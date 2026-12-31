// What the household has said about a recipe: favourite, shortlisted, not for us, tags added and tags taken off.
// Kept apart from the recipe itself, under its ID, so scanning or tagging again never overwrites it.
import { state } from './state.js';
import { isKnownTag, tagGroups } from './tags.js';

// The tags to show: the ones chosen for it, less any taken off, plus the household's own
export const shownTags = (tags = [], mark = {}) => [
  ...new Set([...tags.filter((t) => !mark.drop?.includes(t)), ...(mark.add || [])]),
];

export function applyMarks() {
  for (const r of state.recipes) {
    const mark = state.marks[r.id] || {};
    r.fav = mark.fav || null;
    r.shortlisted = mark.shortlist || null;
    r.hidden = mark.hide || null;
    r.dropped = mark.drop || [];
    r.shown = shownTags(r.tags, mark);
  }
}

// Enough for a week with a few to spare. Any longer and it becomes a chore to keep tidy
export const shortlistLimit = 10;

// What we are thinking of cooking, newest first
export const shortlist = () =>
  state.recipes
    .filter((r) => r.shortlisted && !r.hidden)
    .sort((a, b) => b.shortlisted.at - a.shortlisted.at);

// The ones to make again, newest first
export const favourites = () =>
  state.recipes.filter((r) => r.fav && !r.hidden).sort((a, b) => b.fav.at - a.fav.at);

export const ownTags = () =>
  [...new Set(state.recipes.flatMap((r) => r.shown.filter((t) => !isKnownTag(t))))].sort((a, b) =>
    a.localeCompare(b),
  );

// "thai" becomes the Thai already there, so one tag never ends up spelt two ways
export function tidyTag(text) {
  const t = String(text).replace(/\s+/g, ' ').trim().slice(0, 30),
    same = [...Object.values(tagGroups).flat(), ...ownTags()].find(
      (x) => x.toLowerCase() === t.toLowerCase(),
    );
  return same || t.charAt(0).toUpperCase() + t.slice(1);
}

// What to save when a tag is added to a recipe, or taken off
export const addTag = (r, tag) =>
  r.tags?.includes(tag)
    ? { drop: r.dropped.filter((t) => t !== tag) }
    : { add: [...new Set([...(state.marks[r.id]?.add || []), tag])] };

export function removeTag(r, tag) {
  const change = { add: (state.marks[r.id]?.add || []).filter((t) => t !== tag) };
  if (r.tags?.includes(tag)) change.drop = [...new Set([...r.dropped, tag])];
  return change;
}
