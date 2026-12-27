// Who is using the app, and the names of whoever added a favourite.
// Only IDs are ever saved. Names are looked up each time, as they can change.
import { state } from '../lib/state.js';

let user = null;

export async function findMe() {
  user = await window.claude.use('user');
  state.me = (await user?.id()) || '';
}

export async function nameOf(id) {
  if (!id) return '';
  if (id === state.me) return 'You';
  const found = await user?.profiles([id]);
  return found?.[id]?.name?.split(' ')[0] || '';
}
