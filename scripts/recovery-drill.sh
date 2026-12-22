# Builds drill/good.apk (100), drill/broken.apk (101) and drill/recovery.apk (102).
# The broken app's interface never starts. See .github/workflows/recovery-drill.yml.
set -euo pipefail
export GITHUB_REPOSITORY=${GITHUB_REPOSITORY:-DerReapz/self-attempt-maging-app} SOURCE=drill
export VITE_SUPABASE_URL=https://drill.invalid VITE_SUPABASE_ANON_KEY=sb_publishable_drill
node -e "const f='capacitor.config.json',fs=require('fs'),c=JSON.parse(fs.readFileSync(f));c.appId='com.magesheet.drill';fs.writeFileSync(f,JSON.stringify(c))"
GITHUB_RUN_ID=1 npm run build
npm install --prefix "$RUNNER_TEMP/cap" @capacitor/cli@6.2.1
cap="$RUNNER_TEMP/cap/node_modules/.bin/cap"
"$cap" add android
CODE=100 node scripts/apk-release.mjs prepare mage-player-staging-apk
chmod +x android/gradlew
mkdir -p drill
build() {
  sed -i "s/versionCode [0-9]*/versionCode $2/" android/app/build.gradle
  (cd android && ./gradlew -q assembleDebug --no-daemon)
  cp android/app/build/outputs/apk/debug/app-debug.apk "drill/$1.apk"
}
build good 100
page=android/app/src/main/assets/public/index.html
cp "$page" drill/index.html
echo '<script>throw Error("drill")</script>' > "$page"
build broken 101
cp drill/index.html "$page"
build recovery 102
