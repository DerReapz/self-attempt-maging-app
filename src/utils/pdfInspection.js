import { readAcroForm } from './pdfFields.js';
import { classifyPdfInventory } from './pdfClassification.js';

const encrypted = { kind: 'encrypted', confidence: 'high', reason: 'Encrypted PDFs cannot be imported.' };

async function loadParser() {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
  if (typeof window !== 'undefined') {
    const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
  }
  return pdf;
}

function readBackup(keywords) {
  // Only trust the active Info dictionary. Old revisions and printed markers
  // can contain unrelated characters. The registry checks edition and schema.
  try {
    const data = atob(keywords.slice('MAGE_DATA:'.length));
    const bytes = Uint8Array.from(data, c => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      return { kind: 'mage-backup', confidence: 'high', payload };
    }
  } catch { /* Report damaged metadata separately from external sheets. */ }
  return { kind: 'invalid-backup', confidence: 'high', reason: 'Malformed embedded character payload.' };
}

function positionedText(page, items) {
  // Keep the source matrix and the displayed baseline origin. Viewport
  // coordinates account for crop offsets, rotation, and PDF user units.
  const view = page.getViewport({ scale: 1 });
  return {
    pageNumber: page.pageNumber, width: view.width, height: view.height,
    rotation: view.rotation, viewportTransform: view.transform,
    items: items.map(item => {
      const [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5]);
      return { ...item, x, y };
    }),
  };
}

async function inspectPages(doc, { OPS, AnnotationMode }, extractText) {
  const imageOps = new Set([
    OPS.paintImageXObject, OPS.paintImageXObjectRepeat, OPS.paintInlineImageXObject,
    OPS.paintInlineImageXObjectGroup, OPS.paintImageMaskXObject,
    OPS.paintImageMaskXObjectGroup, OPS.paintImageMaskXObjectRepeat,
  ]);
  const pages = [];
  const textPages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    try {
      const { items } = await page.getTextContent();
      if (extractText) textPages.push(positionedText(page, items));
      const { fnArray } = await page.getOperatorList({ annotationMode: AnnotationMode.DISABLE });
      pages.push({
        inspected: true,
        hasText: items.some(item => item.str?.trim()),
        hasImages: fnArray.some(op => imageOps.has(op)),
      });
    } finally {
      page.cleanup();
    }
  }
  const result = classifyPdfInventory({ pages });
  if (extractText && result.kind === 'ordinary') return { ...result, textPages };
  return result;
}

export async function inspectPdf(bytes, { extractFields = false, extractText = false } = {}) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('Expected PDF bytes.');
  if (!/%PDF-\d\.\d/.test(new TextDecoder().decode(bytes.subarray(0, 1024)))) {
    return { kind: 'invalid', confidence: 'high', reason: 'Missing PDF header.' };
  }
  const pdf = await loadParser();
  // The worker can transfer its input. Keep the caller's bytes intact for review.
  const task = pdf.getDocument({
    data: new Uint8Array(bytes), enableXfa: false, stopAtErrors: true,
    useWorkerFetch: false, useWasm: false, verbosity: pdf.VerbosityLevel.ERRORS,
  });
  try {
    const doc = await task.promise;
    const { info } = await doc.getMetadata();
    if (info.EncryptFilterName) return encrypted;
    if (info.Keywords?.startsWith('MAGE_DATA:')) return readBackup(info.Keywords);
    if (info.IsXFAPresent || info.IsAcroFormPresent) {
      const result = classifyPdfInventory({ hasXfa: info.IsXFAPresent, hasAcroForm: info.IsAcroFormPresent });
      if (extractFields && result.kind === 'acroform') {
        return { ...result, ...await readAcroForm(doc) };
      }
      return result;
    }
    return await inspectPages(doc, pdf, extractText);
  } catch (error) {
    if (error.name === 'PasswordException') return encrypted;
    if (error.name === 'InvalidPDFException' || error.name === 'FormatError') {
      return { kind: 'invalid', confidence: 'high', reason: 'Invalid or damaged PDF.' };
    }
    return { kind: 'unknown', confidence: 'low', reason: 'PDF inspection could not be completed.' };
  } finally {
    await task.destroy();
  }
}
