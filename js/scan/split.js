// Cutting photos into overlapping pieces, so small print stays readable.
import { state } from '../lib/state.js';

// Each piece is a little over half the picture, so nothing on a cut is lost
const pieceSize = 0.54;
const starts = [0, 0.46];
const longestSide = 1500;

function cutPiece(image, left, top, width, height) {
  const canvas = document.createElement('canvas'),
    scale = Math.min(1, longestSide / Math.max(width, height));
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas
    .getContext('2d')
    .drawImage(image, left, top, width, height, 0, 0, canvas.width, canvas.height);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.92));
}

async function splitPicture(blob, together) {
  try {
    const image = await createImageBitmap(blob),
      pieces = [],
      wide = image.width > image.height && state.maxImages >= 4 * together,
      width = image.width * (wide ? pieceSize : 1),
      height = image.height * pieceSize;
    for (const top of starts)
      for (const left of wide ? starts : [0])
        pieces.push(await cutPiece(image, image.width * left, image.height * top, width, height));
    return pieces;
  } catch {
    return [blob];
  }
}

// Pictures to send together. "together" is how many are usually sent at once
export async function splitPictures(blobs, together = blobs.length) {
  const pieces = [];
  for (const blob of blobs) pieces.push(...(await splitPicture(blob, together)));
  return pieces.length > state.maxImages ? blobs.slice(0, state.maxImages) : pieces;
}
