// Judging pictures: how sharp they are, and whether two show the same page.
// A grey picture is a list of numbers, one for each dot, row by row. "width" is the length of a row.

const brightness = (data, i) => (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;

// The frame a video is showing, shrunk to a width
function framePixels(video, width) {
  const height = Math.round((width * video.videoHeight) / video.videoWidth),
    canvas = (framePixels[width] ??= document.createElement('canvas'));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return { context, height };
}

function toGrey(video, width) {
  const { context, height } = framePixels(video, width);
  context.imageSmoothingQuality = 'high';
  context.drawImage(video, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height),
    grey = new Uint8Array(width * height);
  for (let i = 0; i < grey.length; i++) grey[i] = brightness(data, i);
  return grey;
}

const difference = (a, b) => {
  let total = 0;
  for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i]);
  return total / a.length;
};

const sharpness = (grey, width) => {
  let total = 0,
    count = 0;
  for (let i = width + 1; i < grey.length - width - 1; i += 2) {
    const edge = 4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - width] - grey[i + width];
    total += edge * edge;
    count++;
  }
  return total / count;
};

// How much each dot stands out from those around it, which shows the print and ignores the light
function edges(grey, width) {
  const height = grey.length / width,
    result = new Float32Array(grey.length);
  for (let y = 3; y < height - 3; y++)
    for (let x = 3; x < width - 3; x++) {
      const i = y * width + x;
      result[i] =
        grey[i] -
        (grey[i - 3] +
          grey[i + 3] +
          grey[i - 3 * width] +
          grey[i + 3 * width] +
          grey[i - 2] +
          grey[i + 2] +
          grey[i - 2 * width] +
          grey[i + 2 * width]) /
          8;
    }
  return result;
}

const edgeWidth = 320;

// How alike the print in two frames is, up to 1 for the same. The camera moves a little, so it tries sliding one over the other
export function likeness(a, b) {
  const width = edgeWidth,
    height = a.length / width,
    margin = width >> 3;
  const matchAt = (dx, dy, step) => {
    let both = 0,
      onlyA = 0,
      onlyB = 0;
    for (let y = margin; y < height - margin; y += step)
      for (let x = margin; x < width - margin; x += step) {
        const p = a[y * width + x],
          q = b[(y + dy) * width + x + dx];
        both += p * q;
        onlyA += p * p;
        onlyB += q * q;
      }
    return both / Math.sqrt(onlyA * onlyB || 1);
  };
  // A rough look everywhere, then a careful one around the best 12
  const rough = [];
  for (let dy = -margin; dy <= margin; dy += 2)
    for (let dx = -margin; dx <= margin; dx += 2) rough.push([matchAt(dx, dy, 5), dx, dy]);
  rough.sort((p, q) => q[0] - p[0]);
  let best = -1;
  for (const [, x, y] of rough.slice(0, 12))
    for (let dy = y - 1; dy <= y + 1; dy++)
      for (let dx = x - 1; dx <= x + 1; dx++)
        if (Math.abs(dx) <= margin && Math.abs(dy) <= margin)
          best = Math.max(best, matchAt(dx, dy, 2));
  return best;
}

// Print running off the top or bottom of the frame means lines are missing, so mark that frame down
const printAtEdge = (grey, width) => {
  const height = grey.length / width,
    print = (top, bottom) => {
      let total = 0,
        count = 0;
      for (let y = top; y < bottom; y++)
        for (let x = width >> 3; x < (width * 7) / 8; x++) {
          const i = y * width + x,
            edge = 2 * grey[i] - grey[i - 1] - grey[i + 1];
          total += edge * edge;
          count++;
        }
      return total / count;
    };
  const middle = print(height >> 2, (height * 3) >> 2) || 1,
    band = (height / 22) | 0;
  return Math.max(print(1, 1 + band), print(height - 1 - band, height - 1)) / middle;
};

const isSkin = (red, green, blue) => {
  const cb = 128 - 0.169 * red - 0.331 * green + 0.5 * blue,
    cr = 128 + 0.5 * red - 0.419 * green - 0.081 * blue;
  return cr > 137 && cr < 175 && cb > 85 && cb < 124 && red > 70;
};

// Share of the picture that is skin coloured: a rise against the same page's other frames is a hand in the way
function skinShare(video) {
  const width = 96,
    { context, height } = framePixels(video, width);
  context.drawImage(video, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  let count = 0;
  for (let i = 0; i < data.length; i += 4) if (isSkin(data[i], data[i + 1], data[i + 2])) count++;
  return count / (width * height);
}

// How crisp the print is: fine detail against coarser detail, so it doesn't depend on how much text there is
export async function checkPicture(blob) {
  try {
    const image = await createImageBitmap(blob),
      shrink = Math.max(1, Math.max(image.width, image.height) / 1920),
      width = Math.min(960, (image.width / shrink) | 0),
      height = Math.min(720, (image.height / shrink) | 0),
      canvas = document.createElement('canvas'),
      context = canvas.getContext('2d', { willReadFrequently: true });
    // The middle of the picture, at a size
    const detailAt = (w, h) => {
      canvas.width = w;
      canvas.height = h;
      context.imageSmoothingQuality = 'high';
      context.drawImage(
        image,
        (image.width - width * shrink) / 2,
        (image.height - height * shrink) / 2,
        width * shrink,
        height * shrink,
        0,
        0,
        w,
        h,
      );
      const { data } = context.getImageData(0, 0, w, h),
        grey = new Float32Array(w * h);
      for (let i = 0; i < grey.length; i++) grey[i] = brightness(data, i);
      return sharpness(grey, w);
    };
    const crispness = detailAt(width, height) / (detailAt(width >> 1, height >> 1) || 1);
    return crispness >= 0.5
      ? 'Looks sharp'
      : crispness >= 0.36
        ? 'A little soft'
        : 'Blurry, best retaken';
  } catch {
    return null;
  }
}

export const snapshot = (video) => {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  return new Promise((done) =>
    canvas.toBlob(
      (blob) => {
        // Gives the memory back straight away, which iPhones need
        canvas.width = canvas.height = 0;
        done(blob);
      },
      'image/jpeg',
      0.93,
    ),
  );
};

// Everything needed to judge one frame. "before" is the frame before it, to tell if the picture is moving
export const measureFrame = (video, time, before) => {
  const grey = toGrey(video, 96),
    larger = toGrey(video, 480);
  return {
    time,
    grey,
    movement: before ? difference(grey, before.grey) : 0,
    sharpness: sharpness(larger, 480) / (1 + 2 * printAtEdge(larger, 480)),
    edges: edges(toGrey(video, edgeWidth), edgeWidth),
    skin: skinShare(video),
  };
};
