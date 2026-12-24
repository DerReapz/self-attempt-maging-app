import { useTheme } from '../context/ThemeContext.jsx';
import { needsHomeScreen } from '../lib/webApp.js';

// Shown in the browser on iPhones and iPads, until Mage is opened from the Home Screen.
export default function HomeScreenNotice() {
  const t = useTheme();
  if (!needsHomeScreen()) return null;
  return <aside aria-label="Add to Home Screen" style={{ flex: 'none', background: t.surface, color: t.text,
    padding: '12px 16px', borderBottom: `1px solid ${t.goldDim}`, font: '14px/1.5 system-ui' }}>
    <strong style={{ fontFamily: 'Cinzel,serif', color: t.gold }}>Add Mage to your Home Screen</strong>
    <p style={{ marginTop: 4 }}>In Safari tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>, and open Mage from there.
      It then works without a connection.</p>
    <p style={{ marginTop: 4 }}>Do this before you create a character. The Home Screen app starts empty, and Safari can delete
      characters that are kept only in the browser.</p>
  </aside>;
}
