// Lists the fields of a fillable character sheet, for a new edition's pdf.js and paper.js.
// Positions are in the points of the page, measured from its top left like paper.js.
//   node scripts/read-form.mjs <sheet.pdf>
import { readFile } from 'node:fs/promises';
import { PDFDocument, PDFName } from 'pdf-lib';

const file = process.argv[2];
if (!file) throw Error('Usage: node scripts/read-form.mjs <sheet.pdf>');
const pdf = await PDFDocument.load(await readFile(file), { ignoreEncryption: true });
const pages = pdf.getPages();
const pageOf = new Map(pages.flatMap((page, i) =>
  (page.node.Annots()?.asArray() ?? []).map((ref) => [pdf.context.lookup(ref), i])));
pages.forEach((page, i) => console.log(`# page ${i + 1}: ${page.getWidth()} x ${page.getHeight()}`));
const rows = pdf.getForm().getFields().flatMap((field) => field.acroField.getWidgets().map((widget) => {
  const page = pageOf.get(widget.dict) ?? -1, box = widget.getRectangle();
  const left = pages[page]?.getCropBox() ?? { x: 0, y: 0, height: 0 };
  return {
    page: page + 1, x: Math.round(box.x - left.x), y: Math.round(left.y + left.height - box.y - box.height),
    w: Math.round(box.width), h: Math.round(box.height), type: field.constructor.name.replace('PDF', ''),
    name: field.getName(), on: widget.dict.lookup(PDFName.of('AP')) ? widget.getOnValue?.()?.decodeText() ?? '' : '',
    options: field.getOptions?.().join(' | ') ?? '',
  };
}));
rows.sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x);
console.log(['page', 'x', 'y', 'w', 'h', 'type', 'name', 'on', 'options'].join('\t'));
for (const row of rows) console.log(Object.values(row).join('\t'));
