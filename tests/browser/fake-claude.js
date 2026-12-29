// Stands in for the parts of window.claude the app uses, so tests need no account and no real recipes.
// The page sees window.fake: db (what is stored), answer (what Claude replies), saved (files downloaded).
// The demo uses it too, and changes answer, save and model. See demo/start.js
(() => {
  const seed = window.SEED || {};
  const db = {
    books: {},
    batches: {},
    scans: {},
    marks: {},
    ideas: {},
    settings: {},
    ...structuredClone(seed),
  };
  const watchers = [];
  let made = 0;
  const fake = (window.fake = { db, asked: [], saved: [], failNext: '', answer: () => ({}) });
  fake.save = (file) => void fake.saved.push(file);

  const snapshot = (name) => ({
    docs: Object.entries(db[name]).map(([id, d]) => ({ id, data: () => structuredClone(d) })),
  });
  const tell = (name) =>
    watchers.filter((w) => w.name === name).forEach((w) => w.fn(snapshot(name)));
  const change = async (kind, name, fn) => {
    if (fake.failNext === kind) {
      fake.failNext = '';
      throw { code: 'unavailable' };
    }
    fn();
    tell(name);
  };
  // As in the real one, an update adds to objects inside a document instead of replacing them
  const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const merge = (old, d) => {
    for (const [k, v] of Object.entries(d))
      if (plain(v) && plain(old[k])) merge(old[k], v);
      else old[k] = v;
  };
  const doc = (path) => {
    const [name, id] = path.split('/');
    return {
      get: async () => ({ exists: id in db[name], data: () => structuredClone(db[name][id]) }),
      set: (d) => change('set', name, () => (db[name][id] = structuredClone(d))),
      update: (d) => change('update', name, () => merge(db[name][id], structuredClone(d))),
      delete: () => change('delete', name, () => delete db[name][id]),
    };
  };
  const collection = (name) => ({
    add: async (d) => {
      const id = 'new' + ++made;
      await change('add', name, () => (db[name][id] = structuredClone(d)));
      return { id };
    },
    onSnapshot: (fn) => {
      watchers.push({ name, fn });
      setTimeout(() => fn(snapshot(name)));
    },
  });
  const sample = async (prompt, options) => {
    fake.asked.push({ prompt, model: options.model, images: options.images?.length || 0 });
    const reply = await fake.answer(prompt, fake.asked.length, options);
    if (reply?.error) throw { code: reply.error };
    return { text: JSON.stringify(reply), modelApplied: fake.model || options.model };
  };
  sample.limits = async () => ({ images: { maxCount: 8 } });

  window.claude = {
    hot: { data: window.HOT || null, snapshot: (fn) => (fake.unsaved = fn) },
    use: async (name) =>
      ({
        db: { doc, collection },
        sample,
        user: { id: async () => 'me', profiles: async () => ({ her: { name: 'Robin Pond' } }) },
        downloads: { save: async (file) => fake.save(file) },
      })[name],
  };
})();
