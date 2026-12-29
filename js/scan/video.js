// Finding the pages in a video.
import { pause, waitFor, withTimeout } from '../lib/wait.js';
import { likeness, measureFrame, snapshot } from './frames.js';
import { $ } from '../ui/dom.js';
import { addPicture, drawTray } from '../ui/add.js';

async function openVideo(blob) {
  const v = document.createElement('video');
  v.muted = v.defaultMuted = v.playsInline = true;
  v.setAttribute('muted', '');
  v.setAttribute('playsinline', '');
  v.preload = 'auto';
  $('video-holder').hidden = false;
  $('video-holder').replaceChildren(v);
  const url = URL.createObjectURL(blob),
    shut = () => {
      v.pause();
      v.removeAttribute('src');
      v.load();
      v.remove();
      $('video-holder').hidden = true;
      URL.revokeObjectURL(url);
    };
  try {
    const bad = new Promise((_, no) =>
      v.addEventListener('error', () => no(new Error('open ' + (v.error?.code || '?'))), {
        once: true,
      }),
    );
    bad.catch(() => {});
    const ready = (async () => {
      while (v.readyState < 2 || !v.videoWidth || !isFinite(v.duration)) await pause(80);
    })();
    v.src = url;
    v.load();
    v.play().catch(() => {});
    await Promise.race([withTimeout(ready, 12000, 'slow to open'), bad]);
    v.pause();
    return { v, shut };
  } catch (e) {
    shut();
    throw e;
  }
}

export async function filmPages(f, stopped, log, job = findPages, only) {
  for (let i = 0; document.hidden && i < 50; i++) await pause(100);
  await pause(300);
  const ways = [
    ['jump', () => f],
    ['jump', () => new Blob([f], { type: 'video/mp4' })],
    ['jump', async () => new Blob([await f.arrayBuffer()], { type: 'video/mp4' })],
    ['play', async () => new Blob([await f.arrayBuffer()], { type: 'video/mp4' })],
    ['play', () => f],
  ];
  let err,
    stuck = false;
  for (const [how, get] of ways) {
    if (stopped()) return 0;
    if ((stuck && how === 'jump') || (only && how !== only)) continue;
    let o;
    try {
      o = await openVideo(await get());
      const r = await job(o.v, how, stopped);
      filmPages.way = how;
      filmPages.v = { secs: +o.v.duration.toFixed(1), w: o.v.videoWidth, h: o.v.videoHeight };
      return r;
    } catch (e) {
      err = e;
      stuck ||= /^stuck/.test(e?.message);
      log.push(how + ': ' + (e?.message || e));
      $('scan-status').textContent = 'Trying another way to open the video';
    } finally {
      o?.shut();
    }
  }
  throw err;
}

const seeker = (v) => {
  const dur = v.duration;
  return async (t) => {
    for (const x of [t, Math.min(dur - 0.05, t + 0.04)]) {
      if (Math.abs(v.currentTime - x) < 0.001 && !v.seeking) return true;
      try {
        const p = waitFor(v, 'seeked', 1500);
        v.currentTime = x;
        await p;
        return true;
      } catch {
        if (!v.seeking && Math.abs(v.currentTime - x) < 0.1) return true;
      }
    }
    return false;
  };
};

async function findPages(v, how, stopped) {
  let n = 0;
  const dur = v.duration,
    S = [],
    step = 0.25,
    seek = seeker(v);
  let prev = null,
    miss = 0;
  if (how === 'jump')
    for (let t = 0.05; t < dur; t += step) {
      if (stopped()) return n;
      if (!(await seek(t))) {
        if (++miss > 2) throw new Error('stuck at ' + t.toFixed(1) + 's');
        continue;
      }
      miss = 0;
      const m = measureFrame(v, t, prev);
      prev = m.g;
      S.push(m);
      $('scan-status').textContent = `Finding pages in the video: ${Math.round((t / dur) * 100)}%`;
    }
  else {
    v.currentTime = 0;
    await withTimeout(v.play(), 5000, 'would not play');
    let last = -1,
      idle = 0;
    while (!v.ended && v.currentTime < dur - 0.08) {
      if (stopped()) return n;
      const t = v.currentTime;
      if (t - last >= step) {
        const m = measureFrame(v, t, prev);
        m.b = await snapshot(v);
        prev = m.g;
        S.push(m);
        last = t;
        idle = 0;
      } else if (++idle > 150) throw new Error('stopped playing at ' + t.toFixed(1) + 's');
      $('scan-status').textContent =
        `Playing the video to find pages: ${Math.round((t / dur) * 100)}%`;
      await pause(40);
    }
  }
  if (S.length < 2) throw new Error('no frames');
  const ds = S.map((x) => x.d).sort((a, b) => a - b),
    lim = Math.max(5, Math.min(14, (ds[ds.length >> 1] || 0) * 2.5)),
    runs = [];
  let run = [];
  for (const x of S) {
    if (x.d > lim) {
      if (run.length > 1) runs.push(run);
      run = [];
    } else run.push(x);
  }
  if (run.length > 1) runs.push(run);
  const out = [],
    group = [];
  for (const r of runs) {
    const l = group[group.length - 1];
    if (l && l.slice(-4).some((a) => r.slice(0, 4).some((b) => likeness(a.e, b.e, 320) > 0.32)))
      l.push(...r);
    else group.push([...r]);
  }
  for (const r of group) {
    if (stopped()) return n;
    const lo = Math.min(...r.map((x) => x.k)),
      top = (x) => x.s * Math.exp(-40 * Math.max(0, x.k - lo - 0.01)),
      b = r.reduce((a, x) => (top(x) > top(a) ? x : a));
    let pic = b.b;
    if (!pic) {
      if (!(await seek(b.t))) throw new Error('stuck going back to ' + b.t.toFixed(1) + 's');
      pic = await snapshot(v);
    }
    out.push([pic, b]);
  }
  for (const [p, b] of out) {
    addPicture(p, { fid: filmPages.id, at: b.t, e: b.e, s: b.s });
    n++;
  }
  drawTray();
  filmPages.n = { samples: S.length, still: runs.length, pages: n };
  return n;
}

// Second look at the stretch between two known pages, for frames that look like neither
export const secondLook = (A, B, want) => async (v, how, stopped) => {
  const seek = seeker(v),
    [t0, t1] = [A.at, B.at].sort((a, b) => a - b),
    step = Math.max(0.12, (t1 - t0) / 70),
    C = [];
  for (let t = t0 + step; t < t1; t += step) {
    if (stopped()) return [];
    if (!(await seek(t))) continue;
    const m = measureFrame(v, t, null);
    m.like = Math.max(likeness(A.e, m.e, 320), likeness(B.e, m.e, 320));
    C.push(m);
    $('scan-status').textContent =
      `Looking again at the video for a missed page: ${Math.round(((t - t0) / (t1 - t0)) * 100)}%`;
    await pause(0);
  }
  const lo = Math.min(...C.map((x) => x.k)),
    floor = 0.2 * Math.min(A.s, B.s),
    out = [];
  while (out.length < want) {
    let b = null,
      top = 0;
    for (const x of C) {
      if (x.like > 0.7 || x.s < floor) continue;
      const y = x.s * (1 - Math.max(0, x.like)) ** 2 * Math.exp(-20 * Math.max(0, x.k - lo - 0.02));
      if (y > top) {
        top = y;
        b = x;
      }
    }
    if (!b || !(await seek(b.t))) break;
    out.push({ blob: await snapshot(v), at: b.t, e: b.e, s: b.s });
    for (const x of C) x.like = Math.max(x.like, likeness(b.e, x.e, 320));
  }
  return out;
};
