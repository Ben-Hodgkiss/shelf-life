// Waiting for things, with a limit on how long.

export const waitFor = (el, ev, ms) =>
  new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('timeout')), ms);
    el.addEventListener(
      ev,
      () => {
        clearTimeout(t);
        ok();
      },
      { once: true },
    );
  });

// Sample the film, split it where the picture moves (a page turning), keep the sharpest frame of each still stretch
// iPhones are fussy: a video must be on the page and on screen, may ignore its file type, and can drop the file or a jump at random.
// So try several ways of opening it, forgive missed jumps, and as a last resort play it through and grab frames as it goes.
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export const withTimeout = (p, ms, why) =>
  Promise.race([
    p,
    pause(ms).then(() => {
      throw new Error(why);
    }),
  ]);
