// Checks stored data against the files in this folder. How they are written is in README.md.
// It says where a problem is, never what is stored there, so nothing from a recipe is printed.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const folder = new URL('./', import.meta.url);

const cells = (line) =>
  line
    .split('|')
    .slice(1, -1)
    .map((x) => x.trim());

// One file, as { about: {collection, key...}, shapes: { Fields: { name: { type, needed } } } }
export function readSpec(text) {
  const [, front, body] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/),
    about = Object.fromEntries(front.split('\n').map((l) => l.split(/:\s*(.*)/).slice(0, 2))),
    shapes = {};
  let shape = null;
  for (const line of body.split('\n')) {
    if (line.startsWith('## ')) shape = shapes[line.slice(3).trim()] = {};
    else if (shape && line.startsWith('| `')) {
      const [name, type, needed, what] = cells(line);
      if (!['yes', 'no'].includes(needed) || !type || !what)
        throw new Error(`${about.collection}: ${name} needs a type, yes or no, and a description`);
      shape[name.replace(/`/g, '')] = { type, needed: needed === 'yes' };
    }
  }
  return { about, shapes };
}

export const specs = Object.fromEntries(
  readdirSync(folder)
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .map((f) => [f.slice(0, -3), readSpec(readFileSync(new URL(f, folder), 'utf8'))]),
);

const isText = (v) => typeof v === 'string',
  isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const simple = {
  text: (v) => isText(v) && v.trim() !== '',
  'text or blank': isText,
  number: Number.isFinite,
  'yes or no': (v) => typeof v === 'boolean',
  date: (v) => Number.isFinite(v) && v >= 0,
  person: (v) => isText(v) && v !== '',
  'person or blank': isText,
  'recipe ID': (v) => isText(v) && /^r[0-9a-z]{7}$/.test(v),
  anything: () => true,
};

// Problems with one value, each as "where: what is wrong"
function problems(v, type, shapes, at) {
  const inside = (kind) => type.slice(kind.length);
  if (simple[type]) return simple[type](v) ? [] : [`${at}: should be ${type}`];
  if (shapes[type]) {
    if (!isObject(v)) return [`${at}: should be ${type}`];
    return [
      ...Object.keys(v)
        .filter((k) => !shapes[type][k])
        .map((k) => `${at}: has "${k}", which is not in the specification`),
      ...Object.entries(shapes[type]).flatMap(([k, f]) =>
        v[k] === undefined
          ? f.needed
            ? [`${at}: has no "${k}"`]
            : []
          : problems(v[k], f.type, shapes, `${at}.${k}`),
      ),
    ];
  }
  if (type.startsWith('one of: '))
    return inside('one of: ').split(', ').includes(v) ? [] : [`${at}: should be ${type}`];
  if (type.startsWith('list of '))
    return Array.isArray(v)
      ? v.flatMap((x, n) => problems(x, inside('list of '), shapes, `${at}[${n}]`))
      : [`${at}: should be a list`];
  if (type.startsWith('map of '))
    return isObject(v)
      ? Object.values(v).flatMap((x, n) =>
          problems(x, inside('map of '), shapes, `${at}{${n + 1}}`),
        )
      : [`${at}: should be a map`];
  if (type.endsWith(' or nothing'))
    return v === null ? [] : problems(v, type.slice(0, -' or nothing'.length), shapes, at);
  throw new Error(`${at}: "${type}" is not a type in the specification`);
}

export function checkDocument(collection, id, data) {
  const spec = specs[collection],
    at = `${collection}/${id}`;
  if (!spec) return [`${at}: "${collection}" is not in the specification`];
  // Where a collection has no "Fields", each document has a table under its own ID
  const type = spec.shapes.Fields ? 'Fields' : id;
  if (!spec.shapes[type]) return [`${at}: is not in the specification`];
  return [
    ...(spec.about.key === 'recipe ID' ? problems(id, 'recipe ID', {}, `${at} (its ID)`) : []),
    ...problems(data, type, spec.shapes, at),
  ];
}

// A whole database, or a backup, as { collection: { id: document } }
export const checkData = (db) =>
  Object.entries(db).flatMap(([collection, docs]) =>
    Object.entries(docs).flatMap(([id, data]) => checkDocument(collection, id, data)),
  );

// npm run check-data -- backup.json
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) {
    console.error('Say which backup to check: npm run check-data -- backup.json');
    process.exit(2);
  }
  const all = JSON.parse(readFileSync(file, 'utf8')),
    db = Object.fromEntries(Object.entries(all).filter(([, v]) => isObject(v))),
    found = checkData(db),
    n = Object.values(db).reduce((s, docs) => s + Object.keys(docs).length, 0);
  console.log(found.slice(0, 50).join('\n'));
  if (found.length > 50) console.log(`and ${found.length - 50} more`);
  console.log(
    found.length
      ? `${found.length} problems in ${n} documents.`
      : `All ${n} documents match the specification.`,
  );
  process.exitCode = found.length ? 1 : 0;
}
