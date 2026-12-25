export const MAX_DICE = 20;
export const EASIEST = 2, HARDEST = 10, STANDARD = 6;
export const clampDice = (n) => Math.min(MAX_DICE, Math.max(0, n));

// 250 is the largest multiple of 10 that fits in a byte. Higher bytes are
// thrown away, so every face is equally likely.
function randomByte() { return crypto.getRandomValues(new Uint8Array(1))[0]; }
export function d10(byte = randomByte) {
  let value;
  do value = byte(); while (value >= 250);
  return value % 10 + 1;
}

// Highest first, so the 10s and the 1s sit together.
export function rollDice(count, die = d10) {
  return Array.from({ length: clampDice(count) }, () => die()).sort((a, b) => b - a);
}

// The easiest difficulty is 2, so a 1 is never a success.
export const isSuccess = (value, difficulty) => value >= difficulty;

const times = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;
// Counts what is on the table. 1s are not taken off the successes.
export function tally(dice, difficulty) {
  const count = (test) => dice.filter(test).length;
  return [times(count((v) => isSuccess(v, difficulty)), 'success', 'successes'),
    times(count((v) => v === 10), 'ten'), times(count((v) => v === 1), 'one')].join(' · ');
}
