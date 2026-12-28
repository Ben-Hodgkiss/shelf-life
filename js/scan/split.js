// Cutting photos into overlapping pieces, so small print stays readable.
import { state } from '../lib/state.js';

async function splitPicture(f, together) {
  try {
    const im = await createImageBitmap(f),
      out = [],
      wide = im.width > im.height && state.maxImages >= 4 * together;
    for (const y of [0, 0.46])
      for (const x of wide ? [0, 0.46] : [0]) {
        const w = im.width * (wide ? 0.54 : 1),
          h = im.height * 0.54,
          k = Math.min(1, 1500 / Math.max(w, h)),
          c = document.createElement('canvas');
        c.width = w * k;
        c.height = h * k;
        c.getContext('2d').drawImage(
          im,
          im.width * x,
          im.height * y,
          w,
          h,
          0,
          0,
          c.width,
          c.height,
        );
        out.push(await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92)));
      }
    return out;
  } catch {
    return [f];
  }
}

// Pictures to send together. "together" is how many are usually sent at once
export async function splitPictures(blobs, together = blobs.length) {
  const out = [];
  for (const b of blobs) out.push(...(await splitPicture(b, together)));
  return out.length > state.maxImages ? blobs.slice(0, state.maxImages) : out;
}
