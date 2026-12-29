// Starts the app: connects to the database, and puts back anything unsaved after a reload.
import { state } from './lib/state.js';
import { findMe } from './services/people.js';
import { loadFoods } from './lib/foods.js';
import { $ } from './ui/dom.js';
import { draw, firstView, refresh, searching } from './ui/views.js';
import { drawReview } from './ui/review.js';
import './ui/add.js';
import './ui/reading.js';
import './ui/book-dialog.js';
import './ui/recipe-dialogs.js';
import './ui/ideas.js';
import './ui/surprise.js';
import { resumeDraft } from './ui/page-scan.js';
import './ui/coverage.js';
import './ui/backup.js';

// The built-in list works straight away. The full one takes over once it has loaded
fetch('words.json')
  .then((r) => (r.ok ? r.json() : Promise.reject()))
  .then((rows) => {
    loadFoods(rows);
    draw();
  })
  .catch(() => {});

function boot(s) {
  state.chips = s.chips || [];
  state.choices = s.choices || [];
  state.pickedBook = s.pickedBook || '';
  state.scanOpen = !!s.scanOpen;
  state.review = s.rev || [];
  state.reviewBook = s.revBook || '';
  state.reviewRefs = s.revRefs || {};
  state.indexPages = s.got || [];
  state.pageOrder = s.ord || null;
  state.foundAgain = s.found2 || [];
  state.log = s.L || null;
  state.draft = s.draft || null;
  state.reopenedBook = s.more1 || '';
  state.lastPictureId = Math.max(
    0,
    ...state.indexPages.map((g) => g.id),
    ...state.review.flatMap((r) => r.src || []),
  );
  state.view = firstView(s.view || (state.review.length ? 'manage' : 'home'));
  if (state.view === 'results' && !searching()) state.view = 'home';
  draw();
  connect();
}

// What to say while the recipes are not there yet, or when they cannot be reached
const notice = (text, more = '') => {
  $('notice').hidden = !text;
  $('notice-head').textContent = text;
  $('notice-more').textContent = more;
};

async function connect() {
  const cl = window.claude;
  if (!cl?.use) {
    notice('Open this page in Claude to see your books');
    return;
  }
  cl.use('sample').then(async (s) => {
    state.sample = s;
    const l = s && (await s.limits().catch(() => null));
    $('scan-pictures').hidden = !l?.images;
    state.maxImages = l?.images?.maxCount || 1;
    if (!l?.images)
      $('scan-status').textContent =
        'Reading photos and video is not available here, but you can still type recipes in.';
    draw();
  });
  const t = setTimeout(() => {
    if (!state.loaded) notice('Still trying to reach your recipes');
  }, 10000);
  cl.use('downloads').then((d) => {
    state.fileSaver = d;
    $('backup-download').hidden = !d;
  });
  findMe().catch(() => {});
  state.db = await cl.use('db');
  $('backup').hidden = !state.db;
  if (!state.db) {
    clearTimeout(t);
    notice('Sign in to Claude to see the recipes');
    return;
  }
  let a = false,
    b = false,
    c = false;
  const ok = () => {
      let first = false;
      if (a && b && c) {
        clearTimeout(t);
        first = !state.loaded;
        state.loaded = true;
        notice('');
      }
      refresh();
      if (first && state.draft) resumeDraft();
      if (
        (state.review.length || state.indexPages.length) &&
        !$('review-recipes').contains(document.activeElement)
      )
        drawReview();
    },
    bad = () => {
      clearTimeout(t);
      notice('Lost the connection to your recipes', 'Reload the page to try again.');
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
  const marks = (list) => {
    state.marks = list;
    c = true;
    ok();
  };
  state.db.collection('ideas').onSnapshot(
    (s) => {
      state.ideas = s.docs.map((d) => ({ ...d.data(), id: d.id }));
      if (state.view === 'ideas') draw();
    },
    () => {},
  );
  state.db.collection('settings').onSnapshot(
    (s) => {
      state.settings = Object.fromEntries(s.docs.map((d) => [d.id, d.data()]));
      if (state.view === 'home') draw();
    },
    () => {},
  );
  // Without these the recipes are still worth showing
  state.db.collection('marks').onSnapshot(
    (s) => marks(Object.fromEntries(s.docs.map((d) => [d.id, d.data()]))),
    () => marks(state.marks),
  );
}

const hot = window.claude?.hot;

hot?.snapshot?.(() => ({
  chips: state.chips,
  choices: state.choices,
  pickedBook: state.pickedBook,
  scanOpen: state.scanOpen,
  view: state.view,
  rev: state.review,
  revBook: state.reviewBook,
  revRefs: state.reviewRefs,
  got: state.indexPages,
  ord: state.pageOrder,
  found2: state.foundAgain,
  L: state.log,
  draft: state.draft,
  more1: state.reopenedBook,
}));

hot?.ready ? hot.ready((d) => boot(d || {})) : boot(hot?.data || {});
