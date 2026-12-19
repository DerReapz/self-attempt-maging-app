// PostgreSQL jsonb can reorder object keys. Array order remains meaningful.
function sameValue(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && sameValue(a[k], b[k]));
}

export async function publishEdit(client, payload, previous, current) {
  const { data: row, error } = await client.from('characters')
    .select('id,source_char_id,sheet,updated_at,edition_id,schema_version')
    .eq('session_id', payload.session_id).eq('player_id', payload.player_id).maybeSingle();
  if (error) throw error;
  if (!current()) return;
  let result;
  if (row) {
    // Only replace the specific version that this edit was based on.
    if (row.source_char_id !== payload.source_char_id || row.edition_id !== payload.edition_id ||
        row.schema_version !== payload.schema_version || !sameValue(row.sheet, previous.sheet)) {
      throw new Error('Shared character differs. Review it before using Push Now.');
    }
    result = await client.from('characters').update(payload)
      .eq('id', row.id).eq('player_id', payload.player_id).eq('updated_at', row.updated_at).select('id');
  } else {
    // A concurrent first publish must win instead of being silently replaced.
    result = await client.from('characters').insert(payload).select('id');
  }
  if (result.error) throw result.error;
  if (result.data?.length !== 1) throw new Error('Shared character changed. Review before using Push Now.');
}
