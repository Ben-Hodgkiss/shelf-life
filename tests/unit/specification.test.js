import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { checkData, checkDocument, specs } from '../../specification/check.js';
import { library } from '../browser/recipes.js';

const root = new URL('../../', import.meta.url);

test('every collection the code uses has a specification, and is in the table of them', () => {
  const used = new Set();
  for (const f of readdirSync(new URL('js', root), { recursive: true }))
    if (f.endsWith('.js'))
      for (const [, a, b] of readFileSync(new URL('js/' + f, root), 'utf8').matchAll(
        /collection\('(\w+)'\)|doc\('(\w+)\//g,
      ))
        used.add(a || b);
  assert.ok(used.size >= 6);
  for (const c of used) assert.ok(specs[c], `${c} needs a file in specification/`);
  const table = readFileSync(new URL('specification/README.md', root), 'utf8');
  for (const [file, { about }] of Object.entries(specs)) {
    assert.equal(about.collection, file);
    assert.ok(
      table.includes(`[${file}](${file}.md) |`) && ['yes', 'no'].includes(about.backup),
      file,
    );
  }
});

test('every type used in the specification is one that can be checked', () => {
  for (const [c, { shapes }] of Object.entries(specs))
    for (const [shape, fields] of Object.entries(shapes))
      for (const [name, { type }] of Object.entries(fields)) {
        const inner = type.replace(/^((list|map) of )+/, '').replace(/ or nothing$/, '');
        assert.doesNotThrow(() => {
          for (const v of [undefined, null, '', 0, [], [{}], {}, { a: {} }])
            checkDocument(c, shape === 'Fields' ? 'r0000000' : shape, { [name]: v });
        }, `${c} ${shape} ${name}: ${inner}`);
      }
});

test('the made-up library matches', () => {
  assert.deepEqual(checkData(library()), []);
});

test('mistakes are found, and never repeat what is stored', () => {
  const wrong = (change) => {
    const db = library();
    change(db.batches.b1.recipes[0], db);
    return checkData(db);
  };
  const at = 'batches/b1.recipes[0]';
  assert.deepEqual(
    wrong((r) => delete r.t),
    [`${at}: has no "t"`],
  );
  assert.deepEqual(
    wrong((r) => (r.p = 12)),
    [`${at}.p: should be text or blank`],
  );
  assert.deepEqual(
    wrong((r) => (r.i = 'feta')),
    [`${at}.i: should be a list`],
  );
  assert.deepEqual(
    wrong((r) => (r.photo = 'x')),
    [`${at}: has "photo", which is not in the specification`],
  );
  assert.deepEqual(
    wrong((r) => (r.id = 'pie')),
    [`${at}.id: should be recipe ID`],
  );
  assert.deepEqual(
    wrong((r, db) => (db.marks = { pie: { fav: null } })),
    ['marks/pie (its ID): should be recipe ID'],
  );
  assert.deepEqual(
    wrong((r, db) => (db.ideas = { a: { text: 'x', list: 'soon', by: '', at: 1, likes: {} } })),
    ['ideas/a.list: should be one of: next, idea, done'],
  );
  assert.deepEqual(
    wrong((r, db) => (db.plans = { a: {} })),
    ['plans/a: "plans" is not in the specification'],
  );
});
