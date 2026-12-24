import test from 'node:test';
import assert from 'node:assert/strict';
import { publishEdit, publishConfirmed } from './sessionWrites.js';

const previous = { sheet: { arete: [true], identity: { name: 'Before' } } };
const payload = { source_char_id: 'mage1', player_id: 'player', session_id: 'game',
  edition_id: 'mage-ascension-unconfirmed', schema_version: 1, sheet: { identity: { name: 'After' } } };
const row = { ...payload, id: 'existing', session_revision: 'v1', sheet: { identity: { name: 'Before' }, arete: [true] } };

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
  assert.deepEqual(writes, [['update', { ...payload, expected_session_revision: 'v1' }]]);
  assert.equal(filters.session_revision, 'v1');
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

test('manual switching reviews the current share and updates all metadata atomically', async () => {
  const second = { ...row, edition_id: 'mage-ascension-2e', source_char_id: 'second' };
  const { client, writes, filters } = mock(second);
  assert.equal(await publishConfirmed(client, payload, () => true, observed => observed === second), true);
  assert.deepEqual(writes, [['update', { ...payload, expected_session_revision: 'v1' }]]);
  assert.equal(filters.session_revision, 'v1');
  await assert.rejects(publishConfirmed(mock(second, 0).client, payload, () => true, () => true), /changed/);
});

test('a cancelled, relinked or signed-out manual share cannot write', async () => {
  const { client, writes } = mock(row);
  let active = true;
  await publishConfirmed(client, payload, () => active, () => false);
  await publishConfirmed(client, payload, () => active, () => { active = false; return true; });
  await publishConfirmed(client, payload, () => active, () => assert.fail('stale prompt'));
  assert.deepEqual(writes, []);
});

test('no metadata-free fallback on missing revision, incomplete data or old schema', async () => {
  const { client, writes } = mock({ ...row, session_revision: null });
  const share = data => publishConfirmed(client, data, () => true, () => true);
  await assert.rejects(share(payload), /016/);
  await assert.rejects(share({ ...payload, source_char_id: '' }), /metadata/);
  client.maybeSingle = () => ({ error: { code: '42703' } });
  await assert.rejects(share(payload), /016/);
  assert.deepEqual(writes, []);
});

test('a change that another device already shared needs no write', async () => {
  const { client, writes } = mock({ ...row, sheet: { identity: { name: 'After' } } });
  assert.equal(await publishEdit(client, payload, previous, () => true), true);
  assert.deepEqual(writes, []);
});
