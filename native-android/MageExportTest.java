package __PACKAGE__;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Looper;
import android.os.Parcel;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.lang.reflect.Method;
import java.util.Base64;
import java.util.Random;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.Shadows;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowToast;
import org.robolectric.shadows.ShadowWebView;

// Run by the Build APK workflow. Android kills an app whose saved state passes
// about 1 MB, which used to happen while the picker was open for a large PDF.
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 33)
public class MageExportTest {
  private static final Uri TARGET = Uri.parse("content://documents/ada.pdf");
  private final byte[] pdf = new byte[2 * 1024 * 1024];

  private static class Call extends PluginCall {
    volatile String reply;
    Call(byte[] bytes) {
      super(null, "MageExport", "call-1", "save", new JSObject()
        .put("name", "Ada.pdf").put("data", Base64.getEncoder().encodeToString(bytes)));
    }
    @Override public void resolve() { reply = "saved"; }
    @Override public void resolve(JSObject data) { reply = data.toString(); }
    @Override public void reject(String message, String code, Exception e, JSObject data) { reply = message; }
  }

  @Before public void setUp() {
    new Random(1).nextBytes(pdf);
    android.content.pm.PackageInfo web = new android.content.pm.PackageInfo();
    web.packageName = "com.google.android.webview";
    web.versionName = "120.0.0.0";
    ShadowWebView.setCurrentWebViewPackage(web);
  }

  private static MainActivity.MageExport plugin(MainActivity app) {
    return (MainActivity.MageExport) app.getBridge().getPlugin("MageExport").getInstance();
  }

  private static File[] pending(MainActivity app) {
    File[] files = new File(app.getNoBackupFilesDir(), "exports").listFiles();
    return files == null ? new File[0] : files;
  }

  private static ByteArrayOutputStream target(MainActivity app) {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    Shadows.shadowOf(app.getContentResolver()).registerOutputStream(TARGET, out);
    return out;
  }

  // Deliver the picker's answer the way Capacitor does.
  private static void answer(MainActivity app, int code) throws Exception {
    Method deliver = com.getcapacitor.Plugin.class.getDeclaredMethod("triggerActivityCallback", Method.class, ActivityResult.class);
    deliver.setAccessible(true);
    deliver.invoke(plugin(app), MainActivity.MageExport.class.getDeclaredMethod("saveResult", PluginCall.class, ActivityResult.class),
      new ActivityResult(code, new Intent().setData(TARGET)));
  }

  private interface Check { boolean done(); }
  private static void await(Check check) throws Exception {
    for (int i = 0; i < 100 && !check.done(); i++) {
      Thread.sleep(50);
      Shadows.shadowOf(Looper.getMainLooper()).idle();
    }
    assertTrue("Timed out", check.done());
  }

  private static Bundle saveState(ActivityController<MainActivity> app) {
    Bundle state = new Bundle();
    app.pause().saveInstanceState(state).stop();
    return state;
  }

  @Test public void savedStateStaysSmallWhilePickerIsOpen() {
    ActivityController<MainActivity> app = Robolectric.buildActivity(MainActivity.class).setup();
    plugin(app.get()).save(new Call(pdf));
    assertNotNull(Shadows.shadowOf(app.get()).getNextStartedActivityForResult());
    Parcel parcel = Parcel.obtain();
    parcel.writeBundle(saveState(app));
    int size = parcel.dataSize();
    parcel.recycle();
    assertTrue("Saved state is " + size + " bytes", size < 100 * 1024);
  }

  @Test public void writesTheWholeFile() throws Exception {
    MainActivity app = Robolectric.buildActivity(MainActivity.class).setup().get();
    ByteArrayOutputStream out = target(app);
    Call call = new Call(pdf);
    plugin(app).save(call);
    answer(app, Activity.RESULT_OK);
    await(() -> call.reply != null);
    assertEquals("saved", call.reply);
    assertArrayEquals(pdf, out.toByteArray());
    await(() -> pending(app).length == 0);
  }

  @Test public void finishesAfterAndroidRestartsTheApp() throws Exception {
    ActivityController<MainActivity> first = Robolectric.buildActivity(MainActivity.class).setup();
    plugin(first.get()).save(new Call(pdf));
    Bundle state = saveState(first);
    first.destroy();
    MainActivity app = Robolectric.buildActivity(MainActivity.class).setup(state).get();
    ByteArrayOutputStream out = target(app);
    answer(app, Activity.RESULT_OK);
    await(() -> out.size() == pdf.length && ShadowToast.getTextOfLatestToast() != null);
    assertArrayEquals(pdf, out.toByteArray());
    assertEquals("Saved Ada.pdf", ShadowToast.getTextOfLatestToast());
  }

  @Test public void cancelRemovesThePendingCopy() throws Exception {
    MainActivity app = Robolectric.buildActivity(MainActivity.class).setup().get();
    Call call = new Call(pdf);
    plugin(app).save(call);
    answer(app, Activity.RESULT_CANCELED);
    assertEquals("{\"cancelled\":true}", call.reply);
    assertEquals(0, pending(app).length);
  }

  @Test public void lostExportShowsAnError() throws Exception {
    MainActivity app = Robolectric.buildActivity(MainActivity.class).setup(new Bundle()).get();
    answer(app, Activity.RESULT_OK);
    await(() -> ShadowToast.getTextOfLatestToast() != null);
    assertTrue(ShadowToast.getTextOfLatestToast().startsWith("Export failed"));
  }
}
