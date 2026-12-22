import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { isOldApp, newestApk } from '../lib/oldApp.js';

export default function OldAppNotice({ channel }) {
  const t = useTheme();
  const [apk, setApk] = useState(null);
  useEffect(() => {
    if (!channel || !isOldApp()) return undefined;
    let active = true;
    newestApk(channel).then((found) => { if (active) setApk(found); }).catch(() => {});
    return () => { active = false; };
  }, [channel]);
  if (!apk) return null;
  return <aside aria-label="Reinstall needed" style={{ flex: 'none', background: t.surface, color: t.text,
    padding: '12px 16px', borderBottom: `1px solid ${t.goldDim}`, font: '14px/1.5 system-ui' }}>
    <details>
      <summary style={{ color: t.gold, cursor: 'pointer', padding: '4px 0' }}>
        <strong>Reinstall needed for Mage {apk.version}</strong>
      </summary>
      <p style={{ margin: '6px 0' }}>This is an older app showing a newer interface. It cannot install new versions
        until you reinstall it once. After that, Update now does it for you.</p>
      <ol style={{ paddingLeft: 20 }}>
        <li>Sign in, then tap <strong>↑ Backup to Cloud</strong> under Characters and check the number it reports.</li>
        <li>Tap <strong>↓ Backup PDF ZIP</strong> and save the file outside the app.</li>
        <li><a href={apk.link} target="_blank" rel="noreferrer" style={{ color: t.gold }}>Download Mage {apk.version}</a>.</li>
        <li>Uninstall this app, install the download, and sign in with the same account.</li>
      </ol>
      <p style={{ marginTop: 6 }}><strong>Uninstalling deletes any character you have not backed up.</strong></p>
    </details>
  </aside>;
}
