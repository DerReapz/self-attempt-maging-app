import { v4 as uuid } from 'uuid';
import { getLinks } from '../lib/dmSync.js';
import { isConfigured, supabase } from '../lib/supabase.js';
import { currentScope } from '../utils/accountScope.js';
import { createDiceLog } from './diceLog.js';

export const diceLog = createDiceLog((name, args) => supabase.rpc(name, args), () => currentScope().uid);
window.addEventListener('online', diceLog.flush);

// The chronicles this character is shared with, each with an ID for the next roll.
export function chroniclesOf(charId) {
  if (!isConfigured() || !currentScope().uid) return [];
  return Object.entries(getLinks()).filter(([, linked]) => linked === charId).map(([id]) => ({ id, roll: uuid() }));
}
