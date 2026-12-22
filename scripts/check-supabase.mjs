// Build-time checks only. Never log configuration values, response bodies or request errors.
import { readdirSync, readFileSync } from 'node:fs';

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!url) fail('Missing VITE_SUPABASE_URL in the build environment.');
if (!key) fail('Missing VITE_SUPABASE_ANON_KEY in the build environment.');
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)) {
  fail('Use the hosted Supabase project URL (https://<project>.supabase.co).');
}

// Only client keys may be bundled. The gateway verifies the actual key.
if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
  let claims;
  try {
    const parts = key.split('.');
    if (parts.length === 3) claims = JSON.parse(Buffer.from(parts[1], 'base64url'));
  } catch { /* Reject malformed keys below. */ }
  if (claims?.role !== 'anon') fail('Expected a publishable key or legacy anon JWT.');
  if (claims.ref && claims.ref !== new URL(url).hostname.split('.')[0]) {
    fail('Supabase URL and anon key refer to different projects.');
  }
}

if (process.argv.includes('--bundle')) {
  const files = readdirSync('dist/assets').filter(name => name.endsWith('.js'));
  const contains = value => files.some(name => readFileSync('dist/assets/' + name, 'utf8').includes(value));
  if (!contains(url) || !contains(key)) fail('Supabase configuration is missing from the web bundle.');
  console.log('Supabase client configuration verified in the web bundle.');
}

if (process.argv.includes('--live')) {
  const headers = { apikey: key };
  const request = (path, method = 'GET') => fetch(new URL(path, url), {
    method, headers, redirect: 'error', signal: AbortSignal.timeout(10000),
  });

  const auth = await request('/auth/v1/settings').catch(() => null);
  if (!auth) fail('Could not reach Supabase Auth.');
  if (!auth.ok) fail('Supabase Auth returned HTTP ' + auth.status + '. Check the project and client key.');
  const settings = await auth.json().catch(() => null);
  if (!settings?.external) fail('Unexpected Supabase Auth response.');
  console.log('Supabase Auth accepted the app configuration.');

  if (settings.external.email !== true) console.warn('::warning::Supabase email sign-in is disabled.');
  if (settings.mailer_autoconfirm === false) console.log('Confirm email enabled.');
  else if (settings.mailer_autoconfirm === true) console.warn('::warning::Confirm email is off. New registrations and address changes are blocked by the apps.');
  else console.warn('::warning::Could not verify the Confirm email setting.');

  // Check the legacy contract independently of the optional migration 012.
  // HEAD + limit=0 requests no row data, even when public reads are allowed.
  const checkColumns = async (table, columns) => {
    const response = await request('/rest/v1/' + table + '?select=' + columns + '&limit=0', 'HEAD')
      .catch(() => null);
    if (response?.ok) return true;
    const status = response ? 'HTTP ' + response.status : 'unreachable';
    console.warn('::warning::Could not verify ' + table + ' (' + columns + ') with a public key: ' + status);
    return false;
  };

  for (const [table, base, metadata] of [
    ['player_characters', 'player_id,char_id,name,sheet,created_at,client_updated_at,deleted_at', ['edition_id', 'schema_version']],
    ['characters', 'session_id,player_id,name,sheet', ['edition_id', 'schema_version', 'source_char_id']],
  ]) {
    if (!(await checkColumns(table, base))) continue;
    console.log(table + ' legacy columns available.');
    if (await checkColumns(table, metadata.join(','))) {
      console.log(table + ' edition columns available.');
    } else {
      for (const column of metadata) await checkColumns(table, column);
    }
  }
}
