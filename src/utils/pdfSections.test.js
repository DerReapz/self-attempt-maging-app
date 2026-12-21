import test from 'node:test';
import assert from 'node:assert/strict';
import { blank } from '../editions/mage-ascension-2e/schema.js';
import { defaultM20 } from '../editions/mage-ascension-m20/schema.js';
import { pdfSections } from './pdfSections.js';

for (const m20 of [false, true]) {
  test('PDF uses sheet groups and retains ratings for ' + (m20 ? 'M20' : '2E'), () => {
    const s = m20 ? defaultM20() : blank();
    const skills = m20 ? s.abilities.skills : s.abilities;
    skills.Firearms = 3;
    if (!m20) s.specialities.Firearms = 'Pistols';
    const before = structuredClone(s);
    const sections = Object.fromEntries(pdfSections(s, m20));
    assert.ok(sections['Attributes - Physical'].includes('Strength: 1'));
    assert.ok(sections['Abilities - Skills'].includes(m20 ? 'Firearms: 3' : 'Firearms: 3 (Pistols)'));
    assert.ok(sections['Abilities - Talents'].includes('Alertness: 0'));
    assert.ok(sections['Abilities - Knowledges'].includes('Law: 0'));
    assert.equal(sections.Health.length, 7);
    assert.deepEqual(s, before);
  });
}
