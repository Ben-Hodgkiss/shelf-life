// Values shared between files. Anything that changes while the app is open and is used in more than one place lives here.

export const state = {
  // which screen is showing: home, choose, results or manage
  view: 'home',
  books: [],
  batches: [],
  recipes: [],
  // favourites, the shortlist, not for us and own tags, by recipe ID
  marks: {},
  // odds and ends kept in the database, such as birthdays
  settings: {},
  // what the household would like the app to do
  ideas: [],
  // the ID of whoever is using the app
  me: '',
  chips: [],
  // tags chosen, such as Cuisine:Thai
  choices: [],
  pickedBook: '',
  limit: 40,
  // How far down the results someone was when they went to look at another page
  resultsPlace: 0,
  review: [],
  reviewRefs: {},
  reviewBook: '',
  db: null,
  sample: null,
  reading: null,
  editing: null,
  loaded: false,
  // a recipe read from its page but not saved yet, so a reload does not lose it
  draft: null,
  // a finished book opened under Your books to add more
  reopenedBook: '',
  lastModel: '',
  tray: [],
  wholeRecipes: false,
  maxImages: 1,
  busy: false,
  lastPictureId: 0,
  insertAt: null,
  insertNext: null,
  groupNo: 0,
  indexPages: [],
  pageOrder: null,
  pictures: new Map(),
  films: new Map(),
  extraLooks: 0,
  foundAgain: [],
  fineOpen: false,
  // what is opened up on the Manage books page
  scanOpen: false,
  fixesOpen: false,
  allBooks: false,
  openBook: '',
  // groups of tags showing all of their tags
  openGroups: [],
  log: null,
  fileSaver: null,
};
