import { clampDice } from './dice.js';

// How much Paradox a character has now. One edition keeps a row of marks instead of a number.
export function paradoxOf(sheet) {
  const paradox = sheet?.paradox;
  return clampDice(Array.isArray(paradox) ? paradox.filter(Boolean).length : Number(paradox) || 0);
}
