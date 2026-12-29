// Tags for new recipes. Claude picks from the fixed list, after the recipes are safely saved.
import { state } from '../lib/state.js';
import { identity } from '../lib/identity.js';
import { bookById } from '../lib/library.js';
import { checkTags } from '../lib/sure-tags.js';
import { isKnownTag } from '../lib/tags.js';
import { withTimeout } from '../lib/wait.js';
import { askClaude } from './claude.js';
import { tagPrompt } from './prompts.js';

// Saved after each group, so stopping part way only loses the group being done
const atOnce = 40;

// A phone that has been put away can lose the reply without saying so
const longestWait = 120000;

export const needsTags = (recipe) => recipe?.t && !recipe.tags;

export const batchesWithoutTags = () =>
  state.batches.filter((b) => bookById(b.book) && b.recipes?.some(needsTags));

async function chooseTags(book, recipes) {
  const reply = await withTimeout(
      askClaude('tags', tagPrompt(book, recipes)),
      longestWait,
      'no reply',
    ),
    chosen = new Map();
  recipes.forEach((recipe, i) => {
    const tags = reply?.[i + 1];
    if (Array.isArray(tags))
      chosen.set(recipe.t, checkTags(tags.filter(isKnownTag).slice(0, 8), recipe, book));
  });
  return chosen;
}

// Reads the batch again first, in case it was changed while Claude was thinking
async function saveTags(place, chosen) {
  const now = await place.get();
  if (!now.exists || !chosen.size) return;
  await place.update({
    recipes: now
      .data()
      .recipes.map((r) =>
        needsTags(r) && chosen.has(r.t) ? { ...identity(r), ...r, tags: chosen.get(r.t) } : r,
      ),
  });
}

// Tags every recipe without any in these batches. "progress" is told how many are done, and out of how many
export async function tagBatches(ids, progress) {
  const jobs = [];
  for (const id of ids) {
    const place = state.db.doc('batches/' + id),
      batch = await place.get(),
      recipes = batch.exists ? batch.data().recipes.filter(needsTags) : [];
    while (recipes.length)
      jobs.push({ place, book: bookById(batch.data().book), some: recipes.splice(0, atOnce) });
  }
  const total = jobs.reduce((count, job) => count + job.some.length, 0);
  let done = 0;
  if (total) progress(done, total);
  for (const { place, book, some } of jobs) {
    const chosen = await chooseTags(book, some);
    await saveTags(place, chosen);
    done += chosen.size;
    progress(done, total);
  }
}
