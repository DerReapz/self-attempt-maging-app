// PostgreSQL jsonb can reorder object keys. Array order remains meaningful.
function sameValue(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && sameValue(a[k], b[k]));
}

const upgrade = 'Sharing requires database migration 016. Your local sheet is unchanged.';
const conflict = 'Shared character changed. Review before using Push Now.';

async function readShare(client, payload) {
  if (!payload.source_char_id?.trim() || !payload.edition_id || !payload.schema_version || !payload.sheet)
    throw new Error('Incomplete shared character metadata.');
  const { data, error } = await client.from('characters')
    .select('id,name,source_char_id,sheet,session_revision,edition_id,schema_version')
    .eq('session_id', payload.session_id).eq('player_id', payload.player_id).maybeSingle();
  if (error) {
    if (['PGRST204', '42703'].includes(error.code)) throw new Error(upgrade);
    throw error;
  }
  if (data && !data.session_revision) throw new Error(upgrade);
  return data;
}

async function writeShare(client, payload, row) {
  // An insert must lose a race with another first share. Updates must
  // match the specific version reviewed, even when switching editions.
  const table = client.from('characters');
  const result = row
    ? await table.update({ ...payload, expected_session_revision: row.session_revision })
      .eq('id', row.id).eq('session_id', payload.session_id).eq('player_id', payload.player_id)
      .eq('session_revision', row.session_revision).select('id')
    : await table.insert(payload).select('id');
  if (result.error?.code === '23505') throw new Error(conflict);
  if (result.error) throw result.error;
  if (result.data?.length !== 1) throw new Error(conflict);
  return true;
}

export async function publishEdit(client, payload, previous, current) {
  const row = await readShare(client, payload);
  if (!current()) return false;
  // Another device of this player got there first with the same change.
  if (row && row.source_char_id === payload.source_char_id && row.edition_id === payload.edition_id &&
      row.schema_version === payload.schema_version && sameValue(row.sheet, payload.sheet)) return true;
  if (row && (row.source_char_id !== payload.source_char_id || row.edition_id !== payload.edition_id ||
      row.schema_version !== payload.schema_version || !sameValue(row.sheet, previous.sheet))) {
    throw new Error('Shared character differs. Review it before using Push Now.');
  }
  return writeShare(client, payload, row);
}

export async function publishConfirmed(client, payload, current, confirm) {
  const row = await readShare(client, payload);
  if (!current() || !confirm(row) || !current()) return false;
  return writeShare(client, payload, row);
}
