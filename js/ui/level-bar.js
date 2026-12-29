// Three blocks, filled in to show how much we have of a recipe.
import { levels } from '../lib/quality.js';

export function levelBar(level) {
  const filled = levels.length - levels.indexOf(level);
  return `<span class="level-bar" aria-hidden="true">${levels.map((_, n) => `<i${n < filled ? ' class="filled"' : ''}></i>`).join('')}</span>`;
}
