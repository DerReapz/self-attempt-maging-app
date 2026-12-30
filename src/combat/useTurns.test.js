import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The hook needs a browser, so only its rule is loaded here.
const source = readFileSync(new URL('./useTurns.js', import.meta.url), 'utf8');
const { fightOf } = await import('data:text/javascript,' + encodeURIComponent(source.match(/export function fightOf[\s\S]*?\n}\n/)[0]));
const line = [{ id: 'a', name: 'Black Suit' }, { id: 'b', name: 'Mara', player: 'me' }];

test('a player sees the running fight that they are in', () => {
  assert.deepEqual(fightOf([{ round: 2, turn: 'a', line, removed: false }], 'me'), { round: 2, turn: 'a', line, mine: 'b' });
});
test('and none that ended, has not started, or is without them', () => {
  assert.equal(fightOf([{ round: 1, turn: null, line }, { round: 1, turn: 'a', line, removed: true }, { round: 1, turn: 'a', line: line.slice(0, 1) }, { round: 1, turn: 'a', line: null }], 'me'), null);
});
