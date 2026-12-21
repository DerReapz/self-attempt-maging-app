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

  @Override
  public void onCreate(android.os.Bundle state) {
    registerPlugin(MageExport.class);
    super.onCreate(state);
  }

  // Keep the bytes in the plugin call, never in the picker Intent.
  @com.getcapacitor.annotation.CapacitorPlugin(name = "MageExport")
  public static class MageExport extends com.getcapacitor.Plugin {
    private final java.util.concurrent.atomic.AtomicBoolean busy = new java.util.concurrent.atomic.AtomicBoolean();

    @com.getcapacitor.PluginMethod
    public void save(com.getcapacitor.PluginCall call) {
      if (!busy.compareAndSet(false, true)) {
        call.reject("Finish the current export first.");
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
        busy.set(false);
        call.reject("Could not open the Android file picker.", e);
      }
    }

    @com.getcapacitor.annotation.ActivityCallback
    private void saveResult(com.getcapacitor.PluginCall call, androidx.activity.result.ActivityResult result) {
      if (call == null) { busy.set(false); return; }
      if (result.getResultCode() != android.app.Activity.RESULT_OK) {
        busy.set(false);
        call.resolve(new com.getcapacitor.JSObject().put("cancelled", true));
        return;
      }
      android.content.Intent data = result.getData();
      android.net.Uri uri = data == null ? null : data.getData();
      if (uri == null || !"content".equals(uri.getScheme())) {
        busy.set(false);
        call.reject("Select a writable document location.");
        return;
      }
      getBridge().execute(() -> {
        try {
          byte[] bytes = android.util.Base64.decode(call.getString("data"), android.util.Base64.DEFAULT);
          try (java.io.OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (stream == null) throw new java.io.IOException("Cannot open document");
            stream.write(bytes);
          }
          call.resolve();
        } catch (Exception e) {
          call.reject("Could not write the export. Check free space or choose another folder.", e);
        } finally {
          busy.set(false);
        }
      });
    }
  }

  @Override
  public void onStart() {
    super.onStart();
    Bridge bridge = getBridge();
    if (bridge == null || bridge.getWebView() == null) return;
    bridge.getWebView().setWebViewClient(new BridgeWebViewClient(bridge) {
      @Override
      public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        runOnUiThread(() -> recreate());
        return true; // handled — don't let the system kill the whole app process
      }
    });
  }
}
