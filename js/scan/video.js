// Finding the pages in a video. Looks at the film a few times a second, splits it where the picture moves (a page turning),
// and keeps the sharpest frame of each still stretch.
// iPhones are fussy: a video must be on the page and on screen, may ignore its file type, and can drop the file or a jump at random.
// So try several ways of opening it, forgive missed jumps, and as a last resort play it through and grab frames as it goes.
import { pause, waitFor, withTimeout } from '../lib/wait.js';
import { likeness, measureFrame, snapshot } from './frames.js';
import { $ } from '../ui/dom.js';

const say = (text) => ($('scan-status').textContent = text);
const percent = (part, whole) => `${Math.round((part / whole) * 100)}%`;

async function openVideo(blob) {
  const video = document.createElement('video');
  video.muted = video.defaultMuted = video.playsInline = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.preload = 'auto';
  $('video-holder').hidden = false;
  $('video-holder').replaceChildren(video);
  const url = URL.createObjectURL(blob),
    close = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
      $('video-holder').hidden = true;
      URL.revokeObjectURL(url);
    };
  try {
    const failed = new Promise((_, reject) =>
      video.addEventListener(
        'error',
        () => reject(new Error('open ' + (video.error?.code || '?'))),
        { once: true },
      ),
    );
    failed.catch(() => {});
    const ready = (async () => {
      while (video.readyState < 2 || !video.videoWidth || !isFinite(video.duration))
        await pause(80);
    })();
    video.src = url;
    video.load();
    video.play().catch(() => {});
    await Promise.race([withTimeout(ready, 12000, 'slow to open'), failed]);
    video.pause();
    return { video, close };
  } catch (error) {
    close();
    throw error;
  }
}

// "jump" goes straight to each moment. "play" is slower, for phones that will not jump
const waysToOpen = (file) => [
  ['jump', () => file],
  ['jump', () => new Blob([file], { type: 'video/mp4' })],
  ['jump', async () => new Blob([await file.arrayBuffer()], { type: 'video/mp4' })],
  ['play', async () => new Blob([await file.arrayBuffer()], { type: 'video/mp4' })],
  ['play', () => file],
];

// Opens the video whichever way works, and does a job with it. "tries" collects what went wrong before that.
// Returns nothing if it was stopped before opening
export async function withVideo(file, job, { stopped, tries = [], jumpOnly = false }) {
  for (let i = 0; document.hidden && i < 50; i++) await pause(100);
  await pause(300);
  let lastError,
    stuck = false;
  for (const [way, getBlob] of waysToOpen(file)) {
    if (stopped()) return null;
    if ((stuck && way === 'jump') || (jumpOnly && way !== 'jump')) continue;
    let opened;
    try {
      opened = await openVideo(await getBlob());
      const { video } = opened,
        result = await job(video, way, stopped);
      return {
        result,
        way,
        size: { secs: +video.duration.toFixed(1), w: video.videoWidth, h: video.videoHeight },
      };
    } catch (error) {
      lastError = error;
      stuck ||= /^stuck/.test(error?.message);
      tries.push(way + ': ' + (error?.message || error));
      say('Trying another way to open the video');
    } finally {
      opened?.close();
    }
  }
  throw lastError;
}

// Goes to a moment in the film, and says whether it got there. If not, it tries again a touch later
const seeker = (video) => {
  const { duration } = video;
  return async (wanted) => {
    for (const time of [wanted, Math.min(duration - 0.05, wanted + 0.04)]) {
      if (Math.abs(video.currentTime - time) < 0.001 && !video.seeking) return true;
      try {
        const arrived = waitFor(video, 'seeked', 1500);
        video.currentTime = time;
        await arrived;
        return true;
      } catch {
        if (!video.seeking && Math.abs(video.currentTime - time) < 0.1) return true;
      }
    }
    return false;
  };
};

const secondsBetweenFrames = 0.25;

async function framesByJumping(video, seek, stopped) {
  const { duration } = video,
    frames = [];
  let missed = 0;
  for (let time = 0.05; time < duration; time += secondsBetweenFrames) {
    if (stopped()) return null;
    if (!(await seek(time))) {
      if (++missed > 2) throw new Error('stuck at ' + time.toFixed(1) + 's');
      continue;
    }
    missed = 0;
    frames.push(measureFrame(video, time, frames.at(-1)));
    say(`Finding pages in the video: ${percent(time, duration)}`);
  }
  return frames;
}

async function framesByPlaying(video, stopped) {
  const { duration } = video,
    frames = [];
  video.currentTime = 0;
  await withTimeout(video.play(), 5000, 'would not play');
  let last = -1,
    idle = 0;
  while (!video.ended && video.currentTime < duration - 0.08) {
    if (stopped()) return null;
    const time = video.currentTime;
    if (time - last >= secondsBetweenFrames) {
      const frame = measureFrame(video, time, frames.at(-1));
      // There is no going back for it later
      frame.picture = await snapshot(video);
      frames.push(frame);
      last = time;
      idle = 0;
    } else if (++idle > 150) throw new Error('stopped playing at ' + time.toFixed(1) + 's');
    say(`Playing the video to find pages: ${percent(time, duration)}`);
    await pause(40);
  }
  return frames;
}

// Runs of frames where the picture holds still. What counts as still depends on how steady the whole film is
function stillStretches(frames) {
  const movements = frames.map((frame) => frame.movement).sort((a, b) => a - b),
    usual = movements[movements.length >> 1] || 0,
    limit = Math.max(5, Math.min(14, usual * 2.5)),
    stretches = [];
  let stretch = [];
  for (const frame of frames) {
    if (frame.movement <= limit) {
      stretch.push(frame);
      continue;
    }
    if (stretch.length > 1) stretches.push(stretch);
    stretch = [];
  }
  if (stretch.length > 1) stretches.push(stretch);
  return stretches;
}

// A knock in the middle of a page splits it in two, so join neighbours that show the same print
function joinSamePage(stretches) {
  const pages = [];
  for (const stretch of stretches) {
    const last = pages.at(-1),
      same = last
        ?.slice(-4)
        .some((a) => stretch.slice(0, 4).some((b) => likeness(a.edges, b.edges) > 0.32));
    if (same) last.push(...stretch);
    else pages.push([...stretch]);
  }
  return pages;
}

const leastSkin = (frames) => Math.min(...frames.map((frame) => frame.skin));

// The sharpest frame, marked down where a hand is in the way
function bestFrame(frames) {
  const clear = leastSkin(frames),
    score = (frame) => frame.sharpness * Math.exp(-40 * Math.max(0, frame.skin - clear - 0.01));
  return frames.reduce((best, frame) => (score(frame) > score(best) ? frame : best));
}

const asPicture = (frame, blob) => ({
  blob,
  time: frame.time,
  edges: frame.edges,
  sharpness: frame.sharpness,
});

// A job for withVideo: one picture of each page. Returns nothing if stopped
export async function findPages(video, way, stopped) {
  const seek = seeker(video),
    frames =
      way === 'jump'
        ? await framesByJumping(video, seek, stopped)
        : await framesByPlaying(video, stopped);
  if (!frames) return null;
  if (frames.length < 2) throw new Error('no frames');
  const stretches = stillStretches(frames),
    pictures = [];
  for (const page of joinSamePage(stretches)) {
    if (stopped()) return null;
    const best = bestFrame(page);
    if (!best.picture && !(await seek(best.time)))
      throw new Error('stuck going back to ' + best.time.toFixed(1) + 's');
    pictures.push(asPicture(best, best.picture || (await snapshot(video))));
  }
  return { pictures, samples: frames.length, still: stretches.length };
}

// A job for withVideo: a second look at the stretch between two known pages, for frames that look like neither
export const secondLook = (pageBefore, pageAfter, wanted) => async (video, way, stopped) => {
  const seek = seeker(video),
    [start, end] = [pageBefore.time, pageAfter.time].sort((a, b) => a - b),
    step = Math.max(0.12, (end - start) / 70),
    frames = [];
  for (let time = start + step; time < end; time += step) {
    if (stopped()) return [];
    if (!(await seek(time))) continue;
    const frame = measureFrame(video, time, null);
    frame.known = Math.max(
      likeness(pageBefore.edges, frame.edges),
      likeness(pageAfter.edges, frame.edges),
    );
    frames.push(frame);
    say(`Looking again at the video for a missed page: ${percent(time - start, end - start)}`);
    await pause(0);
  }
  const clear = leastSkin(frames),
    tooSoft = 0.2 * Math.min(pageBefore.sharpness, pageAfter.sharpness),
    score = (frame) =>
      frame.known > 0.7 || frame.sharpness < tooSoft
        ? 0
        : frame.sharpness *
          (1 - Math.max(0, frame.known)) ** 2 *
          Math.exp(-20 * Math.max(0, frame.skin - clear - 0.02)),
    pictures = [];
  while (pictures.length < wanted && frames.length) {
    const best = frames.reduce((a, frame) => (score(frame) > score(a) ? frame : a));
    if (!score(best) || !(await seek(best.time))) break;
    pictures.push(asPicture(best, await snapshot(video)));
    // The next one has to look unlike this one too
    for (const frame of frames)
      frame.known = Math.max(frame.known, likeness(best.edges, frame.edges));
  }
  return pictures;
};
