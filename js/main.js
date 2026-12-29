// Starts the app: connects to the database, and puts back anything unsaved after a reload.
import { state } from './lib/state.js';
import { findMe } from './services/people.js';
import { loadFoods } from './lib/foods.js';
import { $ } from './ui/dom.js';
import { draw, firstView, refresh, searching } from './ui/views.js';
import { drawReview } from './ui/review.js';
import './ui/add.js';
import './ui/tray.js';
import './ui/reading.js';
import './ui/save-review.js';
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

function start(before) {
  Object.assign(state, {
    chips: before.chips || [],
    choices: before.choices || [],
    pickedBook: before.pickedBook || '',
    scanOpen: !!before.scanOpen,
    review: before.review || [],
    reviewBook: before.reviewBook || '',
    reviewRefs: before.reviewRefs || {},
    indexPages: before.indexPages || [],
    pageOrder: before.pageOrder || null,
    foundAgain: before.foundAgain || [],
    log: before.log || null,
    draft: before.draft || null,
    reopenedBook: before.reopenedBook || '',
  });
  state.lastPictureId = Math.max(
    0,
    ...state.indexPages.map((page) => page.id),
    ...state.review.flatMap((r) => r.pictureIds || []),
  );
  state.view = firstView(before.view || (state.review.length ? 'manage' : 'home'));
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
  if (!window.claude?.use) {
    // The public copy of the code has no recipes of its own, so show the demo
    if (location.hostname.endsWith('.github.io')) location.replace('demo.html');
    notice('Open this page in Claude to see your books');
    return;
  }
  window.claude.use('sample').then(findOutPictureLimits);
  window.claude.use('downloads').then((downloads) => {
    state.fileSaver = downloads;
    $('backup-download').hidden = !downloads;
  });
  findMe().catch(() => {});
  const slow = setTimeout(() => {
    if (!state.loaded) notice('Still trying to reach your recipes');
  }, 10000);
  state.db = await window.claude.use('db');
  $('backup').hidden = !state.db;
  if (state.db) followDatabase(() => clearTimeout(slow));
  else {
    clearTimeout(slow);
    notice('Sign in to Claude to see the recipes');
  }
}

async function findOutPictureLimits(sample) {
  state.sample = sample;
  const limits = sample && (await sample.limits().catch(() => null)),
    { images } = limits || {};
  $('scan-pictures').hidden = !images;
  state.maxImages = images?.maxCount || 1;
  if (!images)
    $('scan-status').textContent =
      'Reading photos and video is not available here, but you can still type recipes in.';
  draw();
}

const withIds = (snapshot) => snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
const byId = (snapshot) => Object.fromEntries(snapshot.docs.map((doc) => [doc.id, doc.data()]));

// Keeps up with the database, including changes made on someone else's phone
function followDatabase(stopWaiting) {
  const waitingFor = new Set(['books', 'batches', 'marks']),
    arrived = (name) => {
      waitingFor.delete(name);
      if (!waitingFor.size) stopWaiting();
      libraryChanged(!waitingFor.size);
    },
    lost = () => {
      stopWaiting();
      notice('Lost the connection to your recipes', 'Reload the page to try again.');
    };
  state.db.collection('books').onSnapshot((snapshot) => {
    state.books = withIds(snapshot).sort((a, b) => a.order - b.order);
    arrived('books');
  }, lost);
  state.db.collection('batches').onSnapshot((snapshot) => {
    state.batches = withIds(snapshot);
    arrived('batches');
  }, lost);
  // Without these the recipes are still worth showing
  state.db.collection('marks').onSnapshot(
    (snapshot) => {
      state.marks = byId(snapshot);
      arrived('marks');
    },
    () => arrived('marks'),
  );
  state.db.collection('ideas').onSnapshot(
    (snapshot) => {
      state.ideas = withIds(snapshot);
      if (state.view === 'ideas') draw();
    },
    () => {},
  );
  state.db.collection('settings').onSnapshot(
    (snapshot) => {
      state.settings = byId(snapshot);
      if (state.view === 'home') draw();
    },
    () => {},
  );
}

function libraryChanged(allHere) {
  const first = allHere && !state.loaded;
  if (allHere) {
    state.loaded = true;
    notice('');
  }
  refresh();
  if (first && state.draft) resumeDraft();
  const reviewing = state.review.length || state.indexPages.length;
  // Drawing it again while someone is typing in it would lose their place
  if (reviewing && !$('review-recipes').contains(document.activeElement)) drawReview();
}

const hot = window.claude?.hot;

// What to keep if the page reloads
const unsaved = [
  'chips',
  'choices',
  'pickedBook',
  'scanOpen',
  'view',
  'review',
  'reviewBook',
  'reviewRefs',
  'indexPages',
  'pageOrder',
  'foundAgain',
  'log',
  'draft',
  'reopenedBook',
];

hot?.snapshot?.(() => Object.fromEntries(unsaved.map((name) => [name, state[name]])));

if (hot?.ready) hot.ready((before) => start(before || {}));
else start(hot?.data || {});
