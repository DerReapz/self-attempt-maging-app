export const MAX_DICE = 20;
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

const times = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export function tally(dice) {
  const count = (face) => dice.filter((value) => value === face).length;
  return `${times(count(10), 'ten')} · ${times(count(1), 'one')}`;
}
