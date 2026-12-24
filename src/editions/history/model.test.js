import test from 'node:test';
import assert from 'node:assert/strict';
import { chronological, today } from './model.js';
import { createCharacterBackup, parseCharacterBackup } from '../../utils/storage.js';
import { buildPlayerVaultRow, mapPlayerVaultRowToLocal } from '../../lib/characterSyncPayloads.js';
import { mergeSheet } from '../mage-ascension-unconfirmed/defaultSheet.js';

test('chronology preserves same-day order, original dates, and undated drafts', () => {
  const entries = ['2002-11-27', '', '1992-01-01', '2002-11-27'].map((date,id) => ({date,id}));
  assert.deepEqual(chronological(entries).map(e => e.id), [2,0,3,1]);
  assert.equal(entries[0].date, '2002-11-27');
  assert.equal(today(new Date(1999, 2, 8, 23)), '1999-03-08');
});

const chart = { members: ['a','b','c'].map(id => ({id,name:id,x:10,y:60})),
  links: [{from:'a',to:'b',label:'Allies'}, {from:'c',to:'a',label:'Rivals'}, {from:'b',to:'c',label:'Friends'}] };
test('legacy biography, journals, chart and sketch survive JSON backup, vault and merge', () => {
  const sheet = mergeSheet({awakening:'March',history:'Old history',page4:{
    awakeningStory:'Story',seekings:[{id:'one',date:'1995-02-05',text:'One'}],
    quiets:[{id:'two',date:'1995-02-05',text:'Two'}],cabal:chart,sketch:'data:image/jpeg;base64,AA==' }});
  const backup = createCharacterBackup({mage:{id:'mage',sheet}});
  const record = parseCharacterBackup(JSON.parse(JSON.stringify(backup))).mage;
  const restored = mapPlayerVaultRowToLocal(buildPlayerVaultRow('p','mage',record));
  assert.deepEqual(mergeSheet(restored.sheet),sheet);
});
