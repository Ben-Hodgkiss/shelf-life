// The best before stamp: today's date, with words above it that change on special days.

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
  '24/6': 'Sun-ripened',
  '31/10': 'Haunted since',
  '5/11': 'Stand well back',
  '24/12': 'Do not open until',
  '25/12': 'Open now',
  '26/12': 'Leftovers by',
  '27/12': 'Leftovers by',
  '28/12': 'Leftovers by',
  '29/12': 'Leftovers by',
  '30/12': 'Leftovers by',
};

// Birthdays win, then special days, then the day of the week
export function stampFor(today, birthdays = []) {
  const day = today.getDate(),
    month = today.getMonth() + 1,
    fromEaster = dayNumber(today) - dayNumber(easter(today.getFullYear())),
    shown = day === 24 && month === 12 ? new Date(today.getFullYear(), 11, 25) : today,
    birthday = birthdays.find((b) => b.day === day && b.month === month);
  const words =
    birthday?.words ||
    fixed[day + '/' + month] ||
    (fromEaster === -47 && 'Flip by') ||
    (fromEaster >= -2 && fromEaster <= 1 && 'Crack open by') ||
    { 0: 'Roast by', 4: 'Fresh in' }[today.getDay()] ||
    'Best before';
  return {
    words,
    date: shown.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
  };
}

// Where the shelf starts today, so every book gets its turn at the front
export const shelfFrom = (books, today) => {
  if (!books.length) return books;
  const day = dayNumber(today),
    start = (day * 11 + Math.floor(day / books.length)) % books.length;
  return [...books.slice(start), ...books.slice(0, start)];
};
