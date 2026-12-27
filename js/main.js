// Starts the app: connects to the database, and puts back anything unsaved after a reload.
import { state } from './lib/state.js';
import { loadFoods } from './lib/foods.js';
import { filters } from './lib/search.js';
import { $ } from './ui/dom.js';
import { drawHome, refresh } from './ui/home.js';
import { drawReview } from './ui/review.js';
import './ui/add.js';
import './ui/reading.js';
import './ui/book-dialog.js';
import './ui/recipe-dialogs.js';
import './ui/ideas.js';
import './ui/coverage.js';
import './ui/backup.js';

// The built-in list works straight away. The full one takes over once it has loaded
fetch('words.json')
  .then((r) => (r.ok ? r.json() : Promise.reject()))
  .then((rows) => {
    loadFoods(rows);
    drawHome();
  })
  .catch(() => {});

function boot(s) {
  state.chips = s.chips || [];
  state.filter = filters[s.meth] ? s.meth : 'Anything';
  state.review = s.rev || [];
  state.reviewBook = s.revBook || '';
  state.reviewRefs = s.revRefs || {};
  state.indexPages = s.got || [];
  state.pageOrder = s.ord || null;
  state.foundAgain = s.found2 || [];
  state.log = s.L || null;
  state.reopenedBook = s.more1 || '';
  state.lastPictureId = Math.max(
    0,
    ...state.indexPages.map((g) => g.id),
    ...state.review.flatMap((r) => r.src || []),
  );
  drawHome();
  connect();
}

async function connect() {
  const cl = window.claude;
  if (!cl?.use) {
    $('head').textContent = 'Open this page in Claude to see your books';
    return;
  }
  cl.use('sample').then(async (s) => {
    state.sample = s;
    const l = s && (await s.limits().catch(() => null));
    $('ph').hidden = !l?.images;
    state.maxImages = l?.images?.maxCount || 1;
    if (!l?.images)
      $('st').textContent =
        'Reading photos and video is not available here, but you can still type recipes in.';
    drawHome();
  });
  const t = setTimeout(() => {
    if (!state.loaded) $('head').textContent = 'Still trying to reach your recipes';
  }, 10000);
  cl.use('downloads').then((d) => {
    state.fileSaver = d;
    $('dl').hidden = !d;
  });
  state.db = await cl.use('db');
  $('bu').hidden = !state.db;
  if (!state.db) {
    clearTimeout(t);
    $('head').textContent = 'Sign in to Claude to see the recipes';
    return;
  }
  let a = false,
    b = false;
  const ok = () => {
      if (a && b) {
        clearTimeout(t);
        state.loaded = true;
      }
      refresh();
      if (
        (state.review.length || state.indexPages.length) &&
        !$('rows').contains(document.activeElement)
      )
        drawReview();
    },
    bad = () => {
      clearTimeout(t);
      $('head').textContent = 'Lost the connection to your recipes';
      $('sub').textContent = 'Reload the page to try again.';
    };
  state.db.collection('books').onSnapshot((s) => {
    state.books = s.docs.map((d) => ({ ...d.data(), id: d.id })).sort((x, y) => x.order - y.order);
    a = true;
    ok();
  }, bad);
  state.db.collection('batches').onSnapshot((s) => {
    state.batches = s.docs.map((d) => ({ ...d.data(), id: d.id }));
    b = true;
    ok();
  }, bad);
}

const hot = window.claude?.hot;

hot?.snapshot?.(() => ({
  chips: state.chips,
  meth: state.filter,
  rev: state.review,
  revBook: state.reviewBook,
  revRefs: state.reviewRefs,
  got: state.indexPages,
  ord: state.pageOrder,
  found2: state.foundAgain,
  L: state.log,
  more1: state.reopenedBook,
}));

hot?.ready ? hot.ready((d) => boot(d || {})) : boot(hot?.data || {});
