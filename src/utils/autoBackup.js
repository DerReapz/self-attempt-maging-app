import { accountKey, currentScope, checkScope } from './accountScope.js';
import { buildPDFZipBytes } from './backup.js';
import { readRosterForUpdate } from './storage.js';
import { uploadToCloud } from './cloudBackup.js';

// ── Config ─────────────────────────────────────────────────────────────────

const LS = {
  enabled:  'mage_cloud_enabled',
  provider: 'mage_cloud_provider',
  token:    'mage_cloud_token',
  url:      'mage_cloud_webdav_url',
  username: 'mage_cloud_webdav_user',
  password: 'mage_cloud_webdav_pass',
  lastOk:   'mage_cloud_last_ok',
  lastErr:  'mage_cloud_last_err',
};

export function getCloudConfig() {
  return {
    enabled:  localStorage.getItem(accountKey(LS.enabled))  === 'true',
    provider: localStorage.getItem(accountKey(LS.provider)) || '',
    token:    localStorage.getItem(accountKey(LS.token))    || '',
    url:      localStorage.getItem(accountKey(LS.url))      || '',
    username: localStorage.getItem(accountKey(LS.username)) || '',
    password: localStorage.getItem(accountKey(LS.password)) || '',
    lastOk:   localStorage.getItem(accountKey(LS.lastOk))   || '',
    lastErr:  localStorage.getItem(accountKey(LS.lastErr))  || '',
  };
}

export function setCloudConfig(partial) {
  const map = {
    enabled: LS.enabled, provider: LS.provider, token: LS.token,
    url: LS.url, username: LS.username, password: LS.password,
  };
  for (const [k, lsKey] of Object.entries(map)) {
    if (k in partial) localStorage.setItem(accountKey(lsKey), String(partial[k]));
  }
}

// ── Backup runner ──────────────────────────────────────────────────────────

// Runs a cloud backup immediately. Throws on failure.
export async function runCloudBackup() {
  const owner = currentScope();
  const cfg = getCloudConfig();
  if (!cfg.enabled || !cfg.provider) throw new Error('Cloud backup not configured.');

  const zipBytes = await buildPDFZipBytes(readRosterForUpdate());

  // Auto-backups always overwrite a fixed filename so the cloud folder stays clean
  checkScope(owner);
  await uploadToCloud(cfg.provider, cfg, zipBytes, 'mage_autobackup.zip');

  const ts = new Date().toISOString();
  localStorage.setItem(accountKey(LS.lastOk, owner),  ts);
  localStorage.setItem(accountKey(LS.lastErr, owner), '');
  return ts;
}

// ── 15-minute scheduler ────────────────────────────────────────────────────

let _intervalId = null;

export function startAutoBackupScheduler() {
  if (_intervalId !== null) return; // already running

  const tick = async () => {
    if (document.visibilityState !== 'visible') return;
    if (!getCloudConfig().enabled) return;
    const owner = currentScope();
    try { await runCloudBackup(); }
    catch (e) { localStorage.setItem(accountKey(LS.lastErr, owner), e.message); }
  };

  _intervalId = setInterval(tick, 15 * 60 * 1000);
}

export function stopAutoBackupScheduler() {
  if (_intervalId !== null) { clearInterval(_intervalId); _intervalId = null; }
}
