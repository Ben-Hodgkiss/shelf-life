// Asking Claude to read pictures or suggest meals.
import { state } from '../lib/state.js';

// Captures wait in a tray so the person can see what was picked up before spending usage on reading it
// Which Claude does which job. If a viewer's plan can't use the named model, the platform falls back to modelTier.
const models = {
  index: { model: 'claude-sonnet-5-6', modelTier: 'default', effort: 'medium' },
  cards: { model: 'claude-sonnet-5-6', modelTier: 'default', effort: 'medium' },
  hand: { model: 'claude-opus-5-6', modelTier: 'complex', effort: 'medium' },
  // Haiku was tried first, but missed tags that filters rely on, such as Pork for bacon
  tags: { model: 'claude-sonnet-5-6', modelTier: 'default', effort: 'low' },
  ideas: { model: 'claude-sonnet-5-6', modelTier: 'default', effort: 'low' },
};

const modelName = (m) =>
  m
    .replace('claude-', '')
    .replace(
      /^(\w)(\w*)-(\d+)-(\d+)$/,
      (_, a, b, c, d) => `Claude ${a.toUpperCase()}${b} ${c}.${d}`,
    );

export async function askClaude(job, q, o = {}) {
  const a = models[job],
    { text, truncated, modelApplied } = await state.sample(q, { ...a, cache: false, ...o });
  state.lastModel = modelApplied
    ? modelName(modelApplied)
    : 'another Claude model, as ' + modelName(a.model) + ' was not available';
  if (truncated) throw { code: 'invalid_json' };
  const t = text.replace(/^[\s\S]*?```(?:json)?\s*|```[\s\S]*$/g, (m) =>
    text.includes('```') ? '' : m,
  );
  for (const x of [
    text,
    t,
    t.slice(t.search(/[[{]/), Math.max(t.lastIndexOf(']'), t.lastIndexOf('}')) + 1),
  ])
    try {
      return JSON.parse(x);
    } catch {}
  throw { code: 'invalid_json' };
}

export const claudeErrors = {
  rate_limited: 'Claude is busy or you have reached a usage limit. Try again later.',
  not_granted: 'Reading photos needs your permission to use Claude.',
  image_rejected: 'That photo could not be read. Try a JPEG.',
  invalid_json: 'One page was too much to read in one go. Photograph it in two halves.',
  session_expired: 'Sign in to Claude again, then retry.',
};
