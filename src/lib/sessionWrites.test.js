import test from 'node:test';
import assert from 'node:assert/strict';
import { publishEdit } from './sessionWrites.js';

const previous = { sheet: { arete: [true], identity: { name: 'Before' } } };
const payload = { source_char_id: 'mage1', player_id: 'player', session_id: 'game',
  edition_id: 'mage-ascension-unconfirmed', schema_version: 1, sheet: { identity: { name: 'After' } } };
const row = { ...payload, id: 'existing', updated_at: 'v1', sheet: { identity: { name: 'Before' }, arete: [true] } };

function mock(data, count = 1) {
  const writes = [], filters = {};
  const client = {
    from() { return this; }, select() { return this; },
    eq(key, value) { filters[key] = value; return this; },
    maybeSingle() { return { data }; },
    update(ch) { writes.push(['update', ch]); return this; },
    insert(ch) { writes.push(['insert', ch]); return this; },
    data: Array(count).fill({ id: 'existing' }),
  };
  return { client, writes, filters };
}

test('a newly linked character is inserted without upserting a concurrent share', async () => {
  const { client, writes } = mock(null);
  await publishEdit(client, payload, previous, () => true);
  assert.deepEqual(writes, [['insert', payload]]);
});

test('existing shared sheet must match the previous local sheet and database revision', async () => {
  const { client, writes, filters } = mock(row);
  await publishEdit(client, payload, previous, () => true);
  assert.deepEqual(writes, [['update', payload]]);
  assert.equal(filters.updated_at, 'v1');
  assert.equal(filters.id, 'existing');
  await assert.rejects(publishEdit(mock(row, 0).client, payload, previous, () => true), /changed/);
});

test('automatic session saves reject a stale source, changed content or changed edition', async () => {
  for (const fields of [{ source_char_id: 'different' }, { sheet: { arete: [false] } },
    { edition_id: 'other' }, { schema_version: 2 }]) {
    const { client, writes } = mock({ ...row, ...fields });
    await assert.rejects(publishEdit(client, payload, previous, () => true), /differs/);
    assert.equal(writes.length, 0);
  }
});

test('a superseded edit cancels its pending session write', async () => {
  const { client, writes } = mock(row);
  await publishEdit(client, payload, previous, () => false);
  assert.deepEqual(writes, []);
});
