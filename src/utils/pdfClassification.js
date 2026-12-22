// Preliminary PDF classification. Raw-byte hints are deliberately NOT treated
// as a definitive parse: compressed objects, encryption and inline images can
// hide evidence. A parser-backed inspection can refine the result.
export function classifyPdfBytes(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('Expected PDF bytes.');
  const raw = new TextDecoder('latin1').decode(bytes);
  if (!/^%PDF-\d\.\d/.test(raw.slice(0, 1024).trimStart())) {
    return { kind: 'invalid', confidence: 'high', reason: 'Missing PDF header.' };
  }
  const marker = /MAGE_DATA:([A-Za-z0-9+/=]+)/.exec(raw);
  if (marker) {
    try {
      const decoded = Uint8Array.from(atob(marker[1]), c => c.charCodeAt(0));
      const payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decoded));
      if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
        return { kind: 'mage-backup', confidence: 'candidate', reason: 'Embedded backup payload; edition validation still required.' };
      }
    } catch { /* A damaged marker must not trigger external import. */ }
    return { kind: 'invalid-backup', confidence: 'candidate', reason: 'Malformed embedded character payload.' };
  }
  if (/\/Encrypt\b/.test(raw)) return { kind: 'unknown', confidence: 'low', reason: 'Possible encrypted PDF; parser inspection required.' };
  if (/\/XFA\b/.test(raw)) return { kind: 'xfa', confidence: 'candidate', reason: 'XFA marker found.' };
  if (/\/AcroForm\b/.test(raw)) return { kind: 'acroform', confidence: 'candidate', reason: 'AcroForm marker found.' };
  return { kind: 'unknown', confidence: 'low', reason: 'Page content requires parser inspection.' };
}

// Accept a parser-derived document inventory. An empty text layer does not
// prove a scan: vector outlines, blank pages and undecodable fonts exist.
export function classifyPdfInventory({ hasXfa = false, hasAcroForm = false, pages = [] } = {}) {
  if (hasXfa) return { kind: 'xfa', confidence: 'high' };
  if (hasAcroForm) return { kind: 'acroform', confidence: 'high' };
  if (!pages.length || pages.some(p => p.inspected !== true)) return { kind: 'unknown', confidence: 'low' };
  const text = pages.some(p => p.hasText === true);
  const images = pages.some(p => p.hasImages === true);
  if (text) return { kind: 'ordinary', confidence: 'high', mixedContent: images };
  if (images) return { kind: 'image-only', confidence: 'candidate', reason: 'No extractable text; OCR or manual review required.' };
  return { kind: 'unknown', confidence: 'low', reason: 'No extractable text or raster images detected.' };
}
