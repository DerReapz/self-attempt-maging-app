# Builds drill/recorder.apk, whose recorder talks to a stand-in server on this
# computer instead of Supabase. See .github/workflows/recorder-drill.yml.
set -euo pipefail
export GITHUB_REPOSITORY=${GITHUB_REPOSITORY:-DerReapz/self-attempt-maging-app} SOURCE=drill
export VITE_SUPABASE_URL=https://drill.invalid VITE_SUPABASE_ANON_KEY=sb_publishable_drill
node -e "const f='capacitor.config.json',fs=require('fs'),c=JSON.parse(fs.readFileSync(f));c.appId='com.magesheet.drill';fs.writeFileSync(f,JSON.stringify(c))"
GITHUB_RUN_ID=1 npm run build
npm install --prefix "$RUNNER_TEMP/cap" @capacitor/cli@6.2.1
"$RUNNER_TEMP/cap/node_modules/.bin/cap" add android
CODE=100 node scripts/apk-release.mjs prepare mage-player-staging-apk
# Only in this generated project: an unencrypted server at the emulator's name for this computer.
node - <<'JS'
const fs = require('fs'), app = 'android/app/src/main/';
const swap = (file, from, to) => {
  const text = fs.readFileSync(app + file, 'utf8');
  if (text.split(from).length !== 2) throw Error(`${file} should contain ${from} once`);
  fs.writeFileSync(app + file, text.replace(from, () => to));
};
swap('java/com/magesheet/drill/Recorder.java', '"https://[a-z0-9]+\\\\.supabase\\\\.co"', '"http://10\\\\.0\\\\.2\\\\.2:[0-9]+"');
swap('AndroidManifest.xml', '<application', '<application android:usesCleartextTraffic="true"');
JS
chmod +x android/gradlew
mkdir -p drill
(cd android && ./gradlew -q assembleDebug --no-daemon)
cp android/app/build/outputs/apk/debug/app-debug.apk drill/recorder.apk
