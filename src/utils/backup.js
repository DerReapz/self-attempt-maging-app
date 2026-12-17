import { zip, unzip } from 'fflate';
import { buildPDFBytes } from './pdfExport.js';
import { normalizeCharacterRecord } from './storage.js';
import { inspectPdf } from './pdfInspection.js';

function safeName(ch) {
  return (ch.sheet?.identity?.name || 'mage_character').replace(/[^a-z0-9_\- ]/gi, '_');
}

// ── Export ─────────────────────────────────────────────────────────────────

// Manual and automatic backups must allocate filenames from the whole archive.
// An existing name such as "Ada_2" can also be the suffix of a duplicate "Ada".
export async function buildPDFZipBytes(chars) {
  const entries = Object.entries(chars)
    .map(([id, record]) => normalizeCharacterRecord(record, id))
    .filter((record) => record?.sheet);
  if (!entries.length) throw new Error('No valid characters to export.');

  const files = {};
  const used = new Set();
  const nextSuffix = new Map();
  for (const ch of entries) {
    const base = safeName(ch);
    const key = base.toLowerCase();
    let n = nextSuffix.get(key) ?? 1;
    let filename;
    do {
      filename = (n === 1 ? base : base + '_' + n) + '.pdf';
      n += 1;
    } while (used.has(filename.toLowerCase()));
    used.add(filename.toLowerCase());
    nextSuffix.set(key, n);
    files[filename] = buildPDFBytes(ch);
  }

  return new Promise((resolve, reject) => {
    zip(files, { level: 6 }, (err, data) => (err ? reject(err) : resolve(data)));
  });
}

export async function exportAllAsPDFZip(chars) {
  const zipBytes = await buildPDFZipBytes(chars);
  const ts       = new Date().toISOString().slice(0, 10);
  const filename = `mage_backup_${ts}.zip`;
  const blob     = new Blob([zipBytes], { type: 'application/zip' });

  // Try native Capacitor path
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor?.isNativePlatform?.()) {
      const { getNativeDir } = await import('./backupLocation.js');
      const dirId = getNativeDir();
      const { Filesystem, Directory } = await import('@capacitor/filesystem');
      const dir  = Directory[dirId] || Directory.Documents;
      const path = dirId === 'ExternalStorage' ? `MageBackups/${filename}` : filename;
      if (dirId === 'ExternalStorage') {
        try { await Filesystem.mkdir({ path: 'MageBackups', directory: dir, recursive: true }); } catch {}
      }
      const ab     = await blob.arrayBuffer();
      const bytes  = new Uint8Array(ab);
      let bin = '';
      bytes.forEach(b => { bin += String.fromCharCode(b); });
      await Filesystem.writeFile({ path, data: btoa(bin), directory: dir });
      return;
    }
  } catch { /* fall through */ }

  // Try the user's chosen folder (File System Access API)
  try {
    const { saveToDirHandle } = await import('./backupLocation.js');
    if (await saveToDirHandle(filename, blob)) return;
  } catch { /* fall through */ }

  // Fall back to browser download
  const url = URL.createObjectURL(blob);
  const a   = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Import ─────────────────────────────────────────────────────────────────

export async function importFromPDF(file) {
  return extractFromPDFBytes(new Uint8Array(await file.arrayBuffer()));
}

const externalPdfMessages = {
  ordinary: 'PDF with text detected.',
  acroform: 'AcroForm detected.',
  xfa: 'XFA form detected.',
};

export async function extractFromPDFBytes(bytes) {
  const result = await inspectPdf(bytes);
  if (result.kind === 'mage-backup') return result.payload;
  const reason = result.reason || externalPdfMessages[result.kind] || 'Unrecognised PDF content.';
  throw new Error(`${reason} Only PDFs exported by the Mage Companion app can be re-imported at present.`);
}

// Extracts all characters from a backup ZIP that contains PDF files.
// Returns an array of character objects.
export async function importFromPDFZip(file) {
  const buffer  = await file.arrayBuffer();
  const entries = await new Promise((resolve, reject) => {
    unzip(new Uint8Array(buffer), (err, data) => (err ? reject(err) : resolve(data)));
  });

  const pdfKeys = Object.keys(entries).filter(k => k.toLowerCase().endsWith('.pdf'));
  if (!pdfKeys.length) throw new Error('No PDF files found inside this ZIP.');

  const results  = [];
  const failures = [];
  for (const key of pdfKeys) {
    try {
      results.push(await extractFromPDFBytes(entries[key]));
    } catch {
      failures.push(key);
    }
  }
  if (!results.length) {
    throw new Error('None of the PDFs in this ZIP contained importable character data.');
  }
  return { chars: results, skipped: failures };
}
