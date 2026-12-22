// Unassigned device data stays under the original keys. Signing in never
// claims that data. An owner can explicitly export and import a backup.
let scope = { uid: null, revision: 0 };
const listeners = new Set();
export const currentScope = () => scope;
export function subscribeScope(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function selectAccount(uid) {
  if (uid === scope.uid) return;
  scope = { uid, revision: scope.revision + 1 };
  for (const notify of listeners) notify();
}
export function accountKey(key, owner = scope) {
  return owner.uid ? key + ':user:' + owner.uid : key;
}
export function checkScope(owner) {
  if (owner !== scope) throw new Error('Account changed. Reopen this action in the correct account.');
}
