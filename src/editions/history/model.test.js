import test from 'node:test';
import assert from 'node:assert/strict';
import { chronological, clampZoom, connected, disconnectMember, fitZoom, freePosition, minZoom, position, today } from './model.js';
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
test('connections reject self-links and reversed duplicates, movement stays within the board', () => {
  assert.equal(connected(chart.links,'b','a'), true);
  assert.equal(connected([], 'b','b'), true);
  assert.equal(connected([], 'a','b'), false);
  assert.deepEqual(position(-1,150),{x:0,y:100});
});

test('small cabals open at full size and larger organizations open zoomed out', () => {
  assert.deepEqual([0,1,6].map(fitZoom),[1,1,1]);
  assert.equal(fitZoom(24),.5);
  assert.equal(fitZoom(5000),minZoom);
  assert.deepEqual([0,.5,3].map(clampZoom),[minZoom,.5,1]);
});

test('new members of a large organization do not land on top of each other', () => {
  const members = [];
  while (members.length < 40) members.push(freePosition(members));
  members.forEach((a,i) => {
    assert.deepEqual(position(a.x,a.y),a);
    members.slice(i+1).forEach(b => assert.ok(Math.hypot(a.x-b.x,a.y-b.y) > 8));
  });
});

test('member removal retains other connections and does not change the original graph', () => {
  const updated = disconnectMember(chart,'a');
  assert.deepEqual(updated.links,[chart.links[2]]);
  assert.equal(updated.members.length,2);
  assert.equal(chart.links.length,3);
});

test('legacy biography, journals, chart and sketch survive JSON backup, vault and merge', () => {
  const sheet = mergeSheet({awakening:'March',history:'Old history',page4:{
    awakeningStory:'Story',seekings:[{id:'one',date:'1995-02-05',text:'One'}],
    quiets:[{id:'two',date:'1995-02-05',text:'Two'}],cabal:chart,sketch:'data:image/jpeg;base64,AA==' }});
  const backup = createCharacterBackup({mage:{id:'mage',sheet}});
  const record = parseCharacterBackup(JSON.parse(JSON.stringify(backup))).mage;
  const restored = mapPlayerVaultRowToLocal(buildPlayerVaultRow('p','mage',record));
  assert.deepEqual(mergeSheet(restored.sheet),sheet);
});
