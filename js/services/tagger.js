// Tags for new recipes. Claude picks from the fixed list, after the recipes are safely saved.
import { state } from '../lib/state.js';
import { identity } from '../lib/identity.js';
import { bookById } from '../lib/library.js';
import { isKnownTag } from '../lib/tags.js';
import { askClaude } from './claude.js';
import { tagPrompt } from './prompts.js';

const atOnce = 80;

export const batchesWithoutTags = () =>
  state.batches.filter((b) => bookById(b.book) && b.recipes?.some((r) => r?.t && !r.tags));

// Tags every recipe without any in these batches, and says how many it did
export async function tagBatches(ids) {
  let done = 0;
  for (const id of ids) {
    const place = state.db.doc('batches/' + id),
      before = await place.get();
    if (!before.exists) continue;
    const book = bookById(before.data().book),
      todo = before.data().recipes.filter((r) => r.t && !r.tags),
      chosen = new Map();
    for (let i = 0; i < todo.length; i += atOnce) {
      const some = todo.slice(i, i + atOnce),
        reply = await askClaude('tags', tagPrompt(book, some));
      some.forEach((r, n) => {
        const tags = reply?.[n + 1];
        if (Array.isArray(tags)) chosen.set(r.t, [...new Set(tags.filter(isKnownTag))].slice(0, 8));
      });
    }
    if (!chosen.size) continue;
    // Read it again, in case it was changed while Claude was thinking
    const now = await place.get();
    if (!now.exists) continue;
    await place.update({
      recipes: now
        .data()
        .recipes.map((r) =>
          !r.tags && chosen.has(r.t) ? { ...identity(r), ...r, tags: chosen.get(r.t) } : r,
        ),
    });
    done += chosen.size;
  }
  return done;
}
