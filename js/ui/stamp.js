// The stamp on the home page. Tap it for a joke, and the date comes back.
import { state } from '../lib/state.js';
import { stampFor } from '../lib/stamp.js';
import { $ } from './dom.js';

const jokes = [
  ['Sniff it', 'first'],
  ['Still', 'fine'],
  ['Eat', 'me'],
  ['Give it', 'a poke'],
  ['Scrape the', 'top off'],
  ['Probably', 'fine'],
];
let next = Math.floor(Math.random() * jokes.length),
  joking = 0;

const write = (words, date, angle) => {
  $('stamp-words').textContent = words;
  $('stamp-date').textContent = date;
  $('stamp').style.transform = `rotate(${angle}deg)`;
};

export function drawStamp() {
  if (joking) return;
  const { words, date } = stampFor(new Date(), state.settings.birthdays?.list);
  write(words, date, -5);
}

$('stamp').onclick = () => {
  clearTimeout(joking);
  const [words, date] = jokes[next++ % jokes.length];
  write(words, date, (next % 2 ? 1 : -1) * (4 + Math.random() * 6));
  joking = setTimeout(() => {
    joking = 0;
    drawStamp();
  }, 2200);
};
