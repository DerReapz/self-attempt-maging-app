package __PACKAGE__;

import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

// Installed into the generated Android project by the Build APK workflow
// (the android/ directory is created fresh in CI by `npx cap add android`,
// so this file is the source of truth — see .github/workflows/build-apk.yml).
//
// Why this exists: when the app sits in the background long enough, Android
// may kill the WebView's renderer process to reclaim memory. On resume the
// Activity survives but its WebView is dead — the screen paints solid black,
// no JS runs (so no error boundary can fire), and the only way out is a
// force-stop. Handling onRenderProcessGone and recreating the Activity makes
// Capacitor rebuild the WebView and reload the app automatically instead.
public class MainActivity extends BridgeActivity {

  private boolean repairing;

  @Override
  public void onCreate(android.os.Bundle state) {
    repairing = RecoveryActivity.needed(this);
    if (repairing) {
      super.onCreate(null);
      startActivity(new android.content.Intent(this, RecoveryActivity.class));
      finish();
      return;
    }
    RecoveryActivity.watch(this, timer);
    registerPlugin(MageExport.class);
    registerPlugin(AppUpdates.class);
    registerPlugin(Recorder.class);
    if ("com.magesheet.ascension.staging".equals(getPackageName())) prepareUpdates("staging");
    if ("com.magesheet.ascension.gptfork".equals(getPackageName())) prepareUpdates("public");
    super.onCreate(state);
  }

  @Override protected void load() { if (!repairing) super.load(); }

  // The bytes wait in a private file while the picker is open. Capacitor copies
  // the plugin call into the Activity's saved state, and Android kills an app
  // whose saved state passes about 1 MB, so the call may only hold the file name.
  @com.getcapacitor.annotation.CapacitorPlugin(name = "MageExport")
  public static class MageExport extends com.getcapacitor.Plugin {
    private final java.util.concurrent.atomic.AtomicBoolean busy = new java.util.concurrent.atomic.AtomicBoolean();

    private java.io.File folder() {
      return new java.io.File(getContext().getNoBackupFilesDir(), "exports");
    }

    private void clearPending() {
      java.io.File[] files = folder().listFiles();
      if (files != null) for (java.io.File file : files) file.delete();
    }

    @com.getcapacitor.PluginMethod
    public void save(com.getcapacitor.PluginCall call) {
      if (!busy.compareAndSet(false, true)) {
        call.reject("Finish the current export first.");
        return;
      }
      try {
        clearPending();
        byte[] bytes = android.util.Base64.decode(call.getString("data", ""), android.util.Base64.DEFAULT);
        if (bytes.length == 0) throw new java.io.IOException("Nothing to export");
        String pending = java.util.UUID.randomUUID().toString();
        folder().mkdirs();
        try (java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(folder(), pending))) {
          out.write(bytes);
        }
        call.getData().remove("data");
        call.getData().put("pending", pending);
      } catch (Exception e) {
        clearPending();
        busy.set(false);
        call.reject("Could not prepare the export. Check free space.", e);
        return;
      }
      try {
        String name = call.getString("name", "Mage.pdf");
        android.content.Intent intent = new android.content.Intent(android.content.Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(android.content.Intent.CATEGORY_OPENABLE);
        intent.setType(name.endsWith(".zip") ? "application/zip" : "application/pdf");
        intent.putExtra(android.content.Intent.EXTRA_TITLE, name);
        startActivityForResult(call, intent, "saveResult");
      } catch (Exception e) {
        clearPending();
        busy.set(false);
        call.reject("Could not open the Android file picker.", e);
      }
    }

    @com.getcapacitor.annotation.ActivityCallback
    private void saveResult(com.getcapacitor.PluginCall call, androidx.activity.result.ActivityResult result) {
      if (result.getResultCode() != android.app.Activity.RESULT_OK) {
        clearPending();
        busy.set(false);
        if (call != null) call.resolve(new com.getcapacitor.JSObject().put("cancelled", true));
        return;
      }
      android.content.Intent data = result.getData();
      android.net.Uri uri = data == null ? null : data.getData();
      if (uri == null || !"content".equals(uri.getScheme())) {
        finish(call, "Select a writable document location.", null);
        return;
      }
      String pending = call == null ? null : call.getString("pending");
      if (pending == null) {
        finish(call, "The app restarted during the export. Delete the empty file and export again.", null);
        return;
      }
      getBridge().execute(() -> {
        try (java.io.InputStream in = new java.io.FileInputStream(new java.io.File(folder(), pending));
             java.io.OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
          if (out == null) throw new java.io.IOException("Cannot open document");
          byte[] buffer = new byte[16384];
          for (int n; (n = in.read(buffer)) != -1;) out.write(buffer, 0, n);
        } catch (Exception e) {
          finish(call, "Could not write the export. Check free space or choose another folder.", e);
          return;
        }
        finish(call, null, null);
      });
    }

    // If Android restarted the app behind the picker, the page that asked for
    // the export is gone, so the outcome is shown as a native message instead.
    private void finish(com.getcapacitor.PluginCall call, String error, Exception cause) {
      clearPending();
      busy.set(false);
      if (call == null || com.getcapacitor.PluginCall.CALLBACK_ID_DANGLING.equals(call.getCallbackId())) {
        String text = error == null ? "Saved " + call.getString("name", "export") : "Export failed: " + error;
        android.content.Context context = getContext();
        new android.os.Handler(android.os.Looper.getMainLooper()).post(() ->
          android.widget.Toast.makeText(context, text, android.widget.Toast.LENGTH_LONG).show());
      } else if (error == null) call.resolve();
      else call.reject(error, cause);
    }
  }

  // In the background the page waits until someone looks at it again. Reloading at
  // once could go wrong several times in a row while the phone is short of memory,
  // which would look like an app that cannot start (see RecoveryActivity).
  private boolean visible, pageGone;

  @Override public void onStart() {
    super.onStart();
    visible = true;
    Bridge bridge = getBridge();
    if (pageGone) recreate();
    else if (bridge != null && bridge.getWebView() != null) bridge.getWebView().setWebViewClient(new BridgeWebViewClient(bridge) {
      @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        pageGone = true;
        if (visible) recreate();
        return true; // handled — don't let the system kill the whole app process
      }
    });
  }

  @Override public void onStop() {
    visible = false;
    super.onStop();
  }
  // Each package can only access its own web update channel. Never change the
  // WebView origin: local vaults and account storage stay on https://localhost.
  private String channel, feed;
  private static final int LIMIT = 32 * 1024 * 1024;
  private final android.os.Handler timer = new android.os.Handler(android.os.Looper.getMainLooper());
  private android.content.SharedPreferences updates;
  private long bundled, running;
  private boolean trial;

  private java.io.File versionDir(long number) {
    return new java.io.File(getNoBackupFilesDir(), "web-" + number);
  }

  private void prepareUpdates(String track) {
    channel = "mage-player-" + track + "-v1";
    feed = "https://raw.githubusercontent.com/DerReapz/self-attempt-maging-app/mage-player-" + track + "-updates/";
    updates = getSharedPreferences(channel, MODE_PRIVATE);
    try (java.io.InputStream file = getAssets().open("public/mage-version.txt")) {
      bundled = Long.parseLong(new String(readLimited(file, 32), "UTF-8").trim());
    } catch (Exception missing) { return; }
    running = bundled;
    registerPlugin(PlayerUpdates.class);
    long next = updates.getLong("pending", 0);
    long active = updates.getLong("active", 0);
    trial = next > Math.max(bundled, active);
    // Consume the pending flag before trying the bundle. If the process dies
    // before React mounts, the next launch uses the last confirmed version.
    if (trial && !updates.edit().remove("pending").commit()) trial = false;
    long version = trial ? next : active;
    java.io.File[] previous=getNoBackupFilesDir().listFiles();
    if (previous!=null) for (java.io.File dir:previous) {
      if (dir.getName().matches("web-[0-9]+") && !dir.equals(versionDir(version)) && !dir.equals(versionDir(active))) {
        try { clear(dir); } catch (java.io.IOException ignored) { /* retry next launch */ }
      }
    }
    if (version <= bundled || !new java.io.File(versionDir(version), "index.html").isFile()) {
      trial = false;
      return;
    }
    running = version;
    bridgeBuilder.setServerPath(new com.getcapacitor.ServerPath(
      com.getcapacitor.ServerPath.PathType.BASE_PATH, versionDir(version).getAbsolutePath()));
    if (trial) timer.postDelayed(() -> { if (trial && !isFinishing() && !isDestroyed()) recreate(); }, 30000);
  }

  @Override public void onDestroy() {
    timer.removeCallbacksAndMessages(null);
    super.onDestroy();
  }

  private static byte[] readLimited(java.io.InputStream stream, int max) throws java.io.IOException {
    java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
    byte[] buffer = new byte[16384];
    for (int n; (n = stream.read(buffer)) != -1;) {
      if (out.size() + n > max) throw new java.io.IOException("Update exceeds size limit");
      out.write(buffer, 0, n);
    }
    return out.toByteArray();
  }

  // An APK and an interface update built from the same commit are the same
  // release, so do not offer the interface again after installing the APK.
  private boolean alreadyInstalled(org.json.JSONObject release) {
    try {
      return running == bundled && ApkFeed.settings(this).getString("source").equals(release.optString("source"));
    } catch (Exception missing) { return false; }
  }

  private byte[] download(String file, int max) throws Exception {
    javax.net.ssl.HttpsURLConnection conn = (javax.net.ssl.HttpsURLConnection)new java.net.URL(feed + file).openConnection();
    conn.setInstanceFollowRedirects(false);
    conn.setConnectTimeout(12000);
    conn.setReadTimeout(30000);
    conn.setUseCaches(false);
    try {
      if (conn.getResponseCode() == 404 && file.equals("latest.json")) return null;
      if (conn.getResponseCode() != 200) throw new java.io.IOException("Update service unavailable");
      try (java.io.InputStream input = conn.getInputStream()) { return readLimited(input, max); }
    } finally { conn.disconnect(); }
  }

  private static void clear(java.io.File path) throws java.io.IOException {
    java.io.File[] children = path.listFiles();
    if (children != null) for (java.io.File child : children) clear(child);
    if (path.exists() && !path.delete()) throw new java.io.IOException("Cannot clear old bundle");
  }

  private void install(org.json.JSONObject release) throws Exception {
    long number = release.getLong("version");
    byte[] bytes = download("bundle.zip", LIMIT);
    byte[] hash = java.security.MessageDigest.getInstance("SHA-256").digest(bytes);
    String actual = String.format(java.util.Locale.ROOT, "%064x", new java.math.BigInteger(1, hash));
    if (!actual.equals(release.getString("sha256"))) throw new java.io.IOException("Checksum mismatch");
    java.io.File dest = versionDir(number);
    clear(dest);
    int remaining = LIMIT * 2, count = 0;
    try (java.util.zip.ZipInputStream zip = new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(bytes))) {
      for (java.util.zip.ZipEntry entry; (entry = zip.getNextEntry()) != null;) {
        String name = entry.getName();
        if (++count > 1500 || name.startsWith("/") || name.contains("..") || name.contains("\\"))
          throw new java.io.IOException("Invalid update entry");
        java.io.File file = new java.io.File(dest, name);
        if (!file.getCanonicalPath().startsWith(dest.getCanonicalPath() + "/"))
          throw new java.io.IOException("Invalid update path");
        if (entry.isDirectory()) continue;
        file.getParentFile().mkdirs();
        if (!file.createNewFile()) throw new java.io.IOException("Duplicate update entry");
        byte[] content = readLimited(zip, remaining);
        remaining -= content.length;
        try (java.io.FileOutputStream out = new java.io.FileOutputStream(file)) { out.write(content); }
      }
    }
    try (java.io.InputStream stamp = new java.io.FileInputStream(new java.io.File(dest,"mage-version.txt"))) {
      if (!new String(readLimited(stamp,32),"UTF-8").trim().equals(String.valueOf(number))
          || !new java.io.File(dest,"index.html").isFile()) throw new java.io.IOException("Wrong version");
    }
    if (!updates.edit().putLong("pending",number).commit()) throw new java.io.IOException("Cannot stage update");
  }

  @com.getcapacitor.annotation.CapacitorPlugin(name = "PlayerUpdates")
  public static class PlayerUpdates extends com.getcapacitor.Plugin {
    private MainActivity app() { return (MainActivity)getActivity(); }

    @com.getcapacitor.PluginMethod public void ready(com.getcapacitor.PluginCall call) {
      MainActivity a = app();
      a.runOnUiThread(() -> {
        if (a.trial && !a.isDestroyed() && a.updates.edit().putLong("active",a.running).commit()) a.trial=false;
        call.resolve(new com.getcapacitor.JSObject().put("version",a.running).put("bundled",a.bundled).put("channel",a.channel));
      });
    }

    @com.getcapacitor.PluginMethod public void restore(com.getcapacitor.PluginCall call) {
      MainActivity a=app();
      if (!a.updates.edit().remove("pending").remove("active").commit()) { call.reject("Restore failed"); return; }
      call.resolve();
      a.runOnUiThread(a::recreate);
    }

    @com.getcapacitor.PluginMethod public void check(com.getcapacitor.PluginCall call) {
      MainActivity a=app();
      getBridge().execute(() -> {
        try {
          byte[] data=a.download("latest.json",4096);
          if (data==null) { call.resolve(new com.getcapacitor.JSObject().put("empty",true)); return; }
          org.json.JSONObject release = new org.json.JSONObject(new String(data,"UTF-8"));
          if (!a.channel.equals(release.getString("channel"))) throw new java.io.IOException("Wrong channel");
          long version=release.getLong("version");
          if (version<=a.running || a.alreadyInstalled(release)) { call.resolve(); return; }
          String requested=call.getString("install");
          if (requested==null || !requested.equals(String.valueOf(version))) {
            call.resolve(new com.getcapacitor.JSObject().put("available",String.valueOf(version)));
            return;
          }
          a.install(release);
          call.resolve(new com.getcapacitor.JSObject().put("installed",true));
          a.runOnUiThread(a::recreate);
        } catch (Exception e) { call.reject("Could not verify the update. Try again later.",e); }
      });
    }
  }
}
