// The best before stamp: today's date, with words above it that change on special days. Also which books are at the front of the shelf.
import { seriesOf } from './library.js';

// Easter Sunday in any year, by the usual (Gregorian) sums
export function easter(year) {
  const a = year % 19,
    b = Math.floor(year / 100),
    c = year % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

// Whole days since 1970, by the date on the wall and not the time
export const dayNumber = (d) =>
  Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

const fixed = {
  '24/6': 'midsummer',
  '31/10': 'halloween',
  '5/11': 'bonfire',
  '24/12': 'christmas eve',
  '25/12': 'christmas',
  '26/12': 'leftovers',
  '27/12': 'leftovers',
  '28/12': 'leftovers',
  '29/12': 'leftovers',
  '30/12': 'leftovers',
};

const stampWords = {
  midsummer: 'Sun-ripened',
  halloween: 'Haunted since',
  bonfire: 'Stand well back',
  'christmas eve': 'Do not open until',
  christmas: 'Open now',
  leftovers: 'Leftovers by',
  pancakes: 'Flip by',
  easter: 'Crack open by',
};

export const birthdayOn = (today, birthdays = []) =>
  birthdays.find((b) => b.day === today.getDate() && b.month === today.getMonth() + 1);

// Which special day it is, if any
export function occasion(today) {
  const fromEaster = dayNumber(today) - dayNumber(easter(today.getFullYear()));
  if (fromEaster === -47) return 'pancakes';
  if (fromEaster >= -2 && fromEaster <= 1) return 'easter';
  return fixed[today.getDate() + '/' + (today.getMonth() + 1)] || '';
}

// Birthdays win, then special days, then the day of the week
export function stampFor(today, birthdays) {
  const special = occasion(today),
    shown = special === 'christmas eve' ? new Date(today.getFullYear(), 11, 25) : today;
  return {
    words:
      birthdayOn(today, birthdays)?.words ||
      stampWords[special] ||
      { 0: 'Roast by', 4: 'Fresh in' }[today.getDay()] ||
      'Best before',
    date: shown.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
  };
}

// Books in the same series, side by side. A series sits where its first book is, and any other book is on its own
function inSeries(books) {
  const groups = new Map();
  for (const book of books) {
    const name = seriesOf(book) || book.id;
    groups.set(name, [...(groups.get(name) || []), book]);
  }
  return [...groups.values()];
}

// The shelf starts with a different series each day, so each gets its turn at the front and none is split across the ends
export const shelfFrom = (books, today) => {
  const groups = inSeries(books),
    start = dayNumber(today) % (groups.length || 1);
  return [...groups.slice(start), ...groups.slice(0, start)].flat();
};
