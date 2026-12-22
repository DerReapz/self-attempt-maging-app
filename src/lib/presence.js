import { supabase } from './supabase.js';

// Tells the database that this player has the app open on screen. "Here" in the
// loot window means seen in the past 5 minutes.
const EVERY = 60000;

export async function touchPresence() {
  if (document.hidden) return;
  // Before database update 018 there is nothing to tell.
  try { await supabase.rpc('touch_presence'); } catch { /* the next beat retries */ }
}

export function startPresence() {
  touchPresence();
  const timer = setInterval(touchPresence, EVERY);
  window.addEventListener('online', touchPresence);
  document.addEventListener('visibilitychange', touchPresence);
  return () => {
    clearInterval(timer);
    window.removeEventListener('online', touchPresence);
    document.removeEventListener('visibilitychange', touchPresence);
  };
}
