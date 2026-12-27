// The hint in the "Use something up" box. Each one works if it is typed in: the search ignores
// the silly words, which are listed with the other words to ignore in foods.js.
import { birthdayOn, occasion } from './stamp.js';

export const everyday = [
  'Half a bag of spinach',
  'A lonely leek',
  'A bendy carrot',
  'Three sad mushrooms',
  'That jar of pesto',
  'The last of the ham',
  'Wrinkly peppers',
  'Too many courgettes',
];

export const special = {
  pancakes: 'Half a lemon',
  easter: 'Too much chocolate',
  midsummer: 'Squashy strawberries',
  halloween: 'Pumpkin innards',
  bonfire: 'Burnt sausages',
  'christmas eve': 'Carrots for Rudolph',
  christmas: 'Too many sprouts',
  leftovers: 'So much turkey',
};

export const birthdayHint = 'Leftover birthday cake';

// "turn" picks one from the everyday list, so it can differ each time the app opens
export function hintFor(today, birthdays, turn) {
  const birthday = birthdayOn(today, birthdays);
  if (birthday) return birthday.hint || birthdayHint;
  return special[occasion(today)] || everyday[turn % everyday.length];
}
