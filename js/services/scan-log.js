// A short log of each scan, for fixing problems later. Counts and page numbers only, never pictures or recipe text.
import { state } from '../lib/state.js';

// Scan log: counts and page numbers only, never pictures or recipe text
const version = '2026-12-28';

const deviceName = () => {
  const u = navigator.userAgent,
    m = u.match(/OS (\d+[_\d]*) like Mac/);
  return m
    ? 'iOS ' + m[1].replace(/_/g, '.')
    : /Android ([\d.]+)/.exec(u)?.[0] ||
        (/Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'other');
};

export const scanLog = () =>
  (state.log ??= {
    at: Date.now(),
    ver: version,
    dev: deviceName(),
    book: '',
    mode: '',
    model: '',
    outcome: 'open',
    videos: [],
    photos: 0,
    pics: { found: 0, removed: 0, removedSoft: 0, moved: 0, soft: 0, blurry: 0 },
    read: { sent: 0, ok: 0, failed: {}, secs: 0 },
    index: {},
    recipes: {},
  });

// One recipe read from its page, on the recipe card
export const logPageScan = (x) =>
  state.db
    ?.collection('scans')
    .add({ at: Date.now(), ver: version, dev: deviceName(), mode: 'page', ...x })
    .catch(() => {});

let logQueue = Promise.resolve();

export function saveScanLog() {
  if (!state.db || !state.log) return;
  const l = state.log;
  logQueue = logQueue
    .then(async () => {
      const { id, ...d } = l,
        x = JSON.parse(JSON.stringify(d));
      if (id) await state.db.doc('scans/' + id).set(x);
      else l.id = (await state.db.collection('scans').add(x)).id;
    })
    .catch(() => {});
}
