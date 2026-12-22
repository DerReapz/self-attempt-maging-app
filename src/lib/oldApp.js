import { Capacitor } from '@capacitor/core';

// Apps installed before 2.2.0 receive new interfaces, so they show a new
// version number, but cannot install the APK that goes with it.
export const isOldApp = (cap = Capacitor) => cap.isNativePlatform()
  && cap.isPluginAvailable('PlayerUpdates') && !cap.isPluginAvailable('AppUpdates');

// The newest APK for this app's channel, or null if none has been published.
export async function newestApk(channel, get = fetch) {
  const branch = channel.replace(/-v1$/, '-apk');
  const feed = `https://raw.githubusercontent.com/DerReapz/self-attempt-maging-app/${branch}/`;
  const reply = await get(feed + 'apk.json');
  if (!reply.ok) return null;
  const { channel: published, file, version } = await reply.json();
  if (published !== branch || !/^[A-Za-z0-9-]+\.apk$/.test(file)) return null;
  return { version, link: feed + file };
}
