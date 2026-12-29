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

export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export const withTimeout = (p, ms, why) =>
  Promise.race([
    p,
    pause(ms).then(() => {
      throw new Error(why);
    }),
  ]);
