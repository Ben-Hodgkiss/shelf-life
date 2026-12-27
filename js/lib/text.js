// Turning titles and ingredients into words that can be compared.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

// The part of a word that singular and plural share. It is only for comparing, so "pie" and "pies" can both be "py"
export const stem = (w) =>
  w.length < 4
    ? w.replace(/ie$/, 'y')
    : w
        .replace(/ies?$/, 'y')
        .replace(/(o|ch|sh|ss|x)es$/, '$1')
        .replace(/([^s])s$/, '$1');

export const words = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(pumpkin|sunflower|sesame|poppy|mustard) seeds?\b/g, '$1seed')
    .replace(/\bchocolate chips?\b/g, 'chocolatechip')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(stem);

export const phrase = (t) => words(t).join(' ');

export const phrasesIn = (ws) => {
  const o = new Set();
  for (let i = 0; i < ws.length; i++)
    for (let n = 1; n <= 4 && i + n <= ws.length; n++) o.add(ws.slice(i, i + n).join(' '));
  return o;
};

export const splitList = (s) =>
  String(s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export const splitLines = (s) =>
  String(s || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

// "Orzo bake" and "Aubergine, tomato & orzo bake" on the same page are one recipe
export const titleKey = (t) =>
  [...new Set(words(t))]
    .filter((w) => !['with', 'and', 'the', 'in'].includes(w))
    .sort()
    .join(' ');

export const uniqueIngredients = (a) => {
  const o = [];
  for (const x of [...a].sort((p, q) => q.length - p.length)) {
    const k = phrase(x);
    if (k && !o.some((y) => phrase(y) === k || phrase(y) === k + ' cheese')) o.push(x);
  }
  return a.filter((x) => o.includes(x)).filter((x, i, z) => z.indexOf(x) === i);
};

export const pageSpan = (a) => {
  const r = [];
  for (const n of a) {
    const l = r[r.length - 1];
    l && n === l[1] + 1 ? (l[1] = n) : r.push([n, n]);
  }
  const t = r.map(([a, b]) => (a === b ? '' + a : a + '-' + b));
  return t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0] || '';
};
