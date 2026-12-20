import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { currentScope, selectAccount, checkScope } from './accountScope.js';
import { getStoredKey, storeKey } from './aiProvider.js';
import { getCloudConfig, setCloudConfig } from './autoBackup.js';
import { loadAll, saveAll } from './storage.js';

test('same character ID, DM links and provider settings stay with the owner', async t => {
  const data = new Map([['mage_session_links', '{"story":"device"}']]);
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{
    getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v),
  }});
  t.after(()=>{
    selectAccount(null);
    if (prior) Object.defineProperty(globalThis,'localStorage',prior);
    else delete globalThis.localStorage;
  });
  const mock = 'data:text/javascript,export const supabase={}; export const isConfigured=()=>true;';
  const hooks = registerHooks({resolve(specifier,context,next){
    if (specifier==='./supabase.js') return {url:mock,shortCircuit:true};
    return next(specifier,context);
  }});
  const dm = await import('../lib/dmSync.js').finally(()=>hooks.deregister());
  assert.equal(dm.getLink('story'),'device');
  selectAccount('first');
  assert.deepEqual(dm.getLinks(),{});
  dm.setLink('story','one');
  saveAll({one:{sheet:{identity:{name:'First mage'}}}});
  storeKey('claude','first-test-key');
  setCloudConfig({enabled:true,provider:'webdav',username:'first'});
  const owner = currentScope();
  selectAccount('first');
  checkScope(owner);
  selectAccount('second');
  assert.deepEqual(dm.getLinks(),{});
  assert.deepEqual(loadAll(),{});
  assert.equal(getStoredKey('claude'),'');
  assert.equal(getCloudConfig().enabled,false);
  assert.equal(getCloudConfig().username,'');
  dm.setLink('story','two');
  saveAll({one:{sheet:{identity:{name:'Second mage'}}}});
  selectAccount('first');
  assert.throws(()=>checkScope(owner),/Account changed/);
  assert.equal(dm.getLink('story'),'one');
  assert.equal(loadAll().one.sheet.identity.name,'First mage');
  assert.equal(getStoredKey('claude'),'first-test-key');
  assert.equal(getCloudConfig().username,'first');
  selectAccount(null);
  assert.equal(dm.getLink('story'),'device');
  assert.deepEqual(loadAll(),{});
});
