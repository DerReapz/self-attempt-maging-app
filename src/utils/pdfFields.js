// Keep one entry per widget. Field names are untrusted data, never object keys
// or paths into a character. Do not expose PDF JavaScript actions.
function widgetType(widget) {
  switch (widget.fieldType) {
    case 'Tx': return 'text';
    case 'Ch': return widget.combo ? 'combobox' : 'listbox';
    case 'Btn':
      if (widget.radioButton) return 'radiobutton';
      if (widget.checkBox) return 'checkbox';
      return 'button';
    case 'Sig': return 'signature';
    default: return 'unknown';
  }
}

export async function readAcroForm(doc) {
  const fields = [];
  const warnings = [];
  const tree = await doc.getFieldObjects();
  const registered = new Map();
  for (const [name, entries] of tree ?? []) {
    for (const field of entries) {
      if (field.kidIds?.length && !field.type) continue;
      registered.set(field.id, { ...field, name });
    }
  }

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
    const page = await doc.getPage(pageNumber);
    try {
      for (const widget of await page.getAnnotations()) {
        if (widget.subtype !== 'Widget') continue;
        const field = registered.get(widget.id);
        if (!field) warnings.push({ id: widget.id, code: 'unregistered-widget' });
        registered.delete(widget.id);
        // getFieldObjects returns just the first selected list item.
        // The page annotation retains the complete array of export values.
        fields.push({
          id: widget.id, name: widget.fieldName ?? field?.name ?? '',
          type: field?.type || widgetType(widget), pageNumber, rect: widget.rect,
          value: widget.fieldValue ?? field?.value ?? null,
          defaultValue: widget.defaultFieldValue ?? field?.defaultValue ?? null,
          exportValue: widget.buttonValue ?? widget.exportValue ?? field?.exportValues ?? null,
          options: widget.options ?? field?.items ?? [],
          multiple: !!(widget.multiSelect ?? field?.multipleSelection),
        });
      }
    } finally {
      page.cleanup();
    }
  }

  // Preserve fields without a matching page annotation, explicitly flagging
  // the incomplete evidence rather than treating them as empty.
  for (const field of registered.values()) {
    warnings.push({ id: field.id, code: 'missing-widget' });
    fields.push({
      id: field.id, name: field.name, type: field.type || 'unknown',
      pageNumber: null, rect: null, value: field.value ?? null,
      defaultValue: field.defaultValue ?? null, exportValue: field.exportValues ?? null,
      options: field.items ?? [], multiple: !!field.multipleSelection,
    });
  }
  if (!fields.length) warnings.push({ code: 'no-readable-fields' });
  return { fields, warnings };
}
