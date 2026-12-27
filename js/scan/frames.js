// Judging pictures: how sharp they are, and whether two show the same page.

function toGrey(v, w) {
  const h = Math.round((w * v.videoHeight) / v.videoWidth),
    c = (toGrey[w] ??= document.createElement('canvas'));
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(v, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data,
    g = new Uint8Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
  return g;
}

const difference = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
};

const sharpness = (g, w) => {
  let s = 0,
    n = 0;
  for (let i = w + 1; i < g.length - w - 1; i += 2) {
    const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    s += l * l;
    n++;
  }
  return s / n;
};

function edges(g, w) {
  const h = g.length / w,
    o = new Float32Array(g.length);
  for (let y = 3; y < h - 3; y++)
    for (let x = 3; x < w - 3; x++) {
      const i = y * w + x;
      o[i] =
        g[i] -
        (g[i - 3] +
          g[i + 3] +
          g[i - 3 * w] +
          g[i + 3 * w] +
          g[i - 2] +
          g[i + 2] +
          g[i - 2 * w] +
          g[i + 2 * w]) /
          8;
    }
  return o;
}

export function likeness(a, b, w) {
  const h = a.length / w,
    m = w >> 3;
  let best = -1;
  const at = (dx, dy, st) => {
    let ab = 0,
      aa = 0,
      bb = 0;
    for (let y = m; y < h - m; y += st)
      for (let x = m; x < w - m; x += st) {
        const p = a[y * w + x],
          q = b[(y + dy) * w + x + dx];
        ab += p * q;
        aa += p * p;
        bb += q * q;
      }
    return ab / Math.sqrt(aa * bb || 1);
  };
  const c = [];
  for (let dy = -m; dy <= m; dy += 2)
    for (let dx = -m; dx <= m; dx += 2) c.push([at(dx, dy, 5), dx, dy]);
  c.sort((p, q) => q[0] - p[0]);
  for (const [, x, y] of c.slice(0, 12))
    for (let dy = y - 1; dy <= y + 1; dy++)
      for (let dx = x - 1; dx <= x + 1; dx++)
        if (Math.abs(dx) <= m && Math.abs(dy) <= m) best = Math.max(best, at(dx, dy, 2));
  return best;
}

// Print running off the top or bottom of the frame means lines are missing, so mark that frame down
const printAtEdge = (g, w) => {
  const h = g.length / w,
    band = (y0, y1) => {
      let s = 0,
        n = 0;
      for (let y = y0; y < y1; y++)
        for (let x = w >> 3; x < (w * 7) / 8; x++) {
          const i = y * w + x,
            l = 2 * g[i] - g[i - 1] - g[i + 1];
          s += l * l;
          n++;
        }
      return s / n;
    };
  const mid = band(h >> 2, (h * 3) >> 2) || 1;
  return Math.max(band(1, 1 + ((h / 22) | 0)), band(h - 1 - ((h / 22) | 0), h - 1)) / mid;
};

// Share of the picture that is skin coloured: a rise against the same page's other frames is a hand in the way
function skinShare(v) {
  const w = 96,
    h = Math.round((w * v.videoHeight) / v.videoWidth),
    c = (skinShare.c ??= document.createElement('canvas'));
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(v, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2],
      cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b,
      cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b;
    if (cr > 137 && cr < 175 && cb > 85 && cb < 124 && r > 70) n++;
  }
  return n / (w * h);
}

// How crisp the print is: fine detail against coarser detail, so it doesn't depend on how much text there is
export async function checkPicture(blob) {
  try {
    const im = await createImageBitmap(blob),
      z = Math.max(1, Math.max(im.width, im.height) / 1920),
      W = Math.min(960, (im.width / z) | 0),
      H = Math.min(720, (im.height / z) | 0),
      c = document.createElement('canvas'),
      x = c.getContext('2d', { willReadFrequently: true }),
      L = (w, h) => {
        c.width = w;
        c.height = h;
        x.imageSmoothingQuality = 'high';
        x.drawImage(im, (im.width - W * z) / 2, (im.height - H * z) / 2, W * z, H * z, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data,
          g = new Float32Array(w * h);
        for (let i = 0; i < g.length; i++)
          g[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
        return sharpness(g, w);
      },
      r = L(W, H) / (L(W >> 1, H >> 1) || 1);
    return r >= 0.5 ? 'Looks sharp' : r >= 0.36 ? 'A little soft' : 'Blurry, best retaken';
  } catch {
    return null;
  }
}

export const snapshot = (v) => {
  const c = document.createElement('canvas');
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  return new Promise((k) =>
    c.toBlob(
      (b) => {
        c.width = c.height = 0;
        k(b);
      },
      'image/jpeg',
      0.93,
    ),
  );
};

export const measureFrame = (v, t, prev) => {
  const g = toGrey(v, 96),
    f4 = toGrey(v, 480);
  return {
    g,
    t,
    d: prev ? difference(g, prev) : 0,
    s: sharpness(f4, 480) / (1 + 2 * printAtEdge(f4, 480)),
    e: edges(toGrey(v, 320), 320),
    k: skinShare(v),
  };
};
