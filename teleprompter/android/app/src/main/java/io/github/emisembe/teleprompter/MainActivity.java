package io.github.emisembe.teleprompter;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.IOException;
import java.io.OutputStream;

/** Shows the teleprompter page, and adds what a web page can't do itself on Android. */
public class MainActivity extends Activity {
    private static final String HOST = "emisembe.github.io";
    private static final String PATH = "/quote-script/teleprompter/";
    private static final String HOME = "https://" + HOST + PATH;
    private static final int ASK_CAMERA = 1;
    private static final int PICK_FILE = 2;
    private static final int ASK_BLUETOOTH = 3;

    private WebView web;
    private volatile boolean remoteButtons;
    /** True when the online page can't be reached: the copy inside the app is used. */
    private volatile boolean useBundled;
    private PermissionRequest pendingPermission;
    private ValueCallback<Uri[]> pendingFile;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        useBundled = getIntent().getBooleanExtra("bundled", false);
        WebView.setWebContentsDebuggingEnabled(debuggable);

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Saver(), "TeleprompterNative");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chrome());

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.addView(web);
        root.setOnApplyWindowInsetsListener(MainActivity::keepClearOfSystemBars);
        setContentView(root);
        web.loadUrl(HOME);
    }

    private static WindowInsets keepClearOfSystemBars(View v, WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= 30) {
            Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        }
        v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
        return insets.consumeSystemWindowInsets();
    }

    private static boolean isOurs(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost())
                && u.getPath() != null && u.getPath().startsWith(PATH);
    }

    private class Pages extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (isOurs(request.getUrl())) return false;
            // Anything else opens in the browser, never in here.
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
            } catch (ActivityNotFoundException ignored) {
            }
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (!useBundled || !request.isForMainFrame() || !isOurs(request.getUrl())) return null;
            try {
                return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
            } catch (IOException e) {
                return null;
            }
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) fallBack(view);
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) fallBack(view);
        }

        private void fallBack(WebView view) {
            if (useBundled) return;
            useBundled = true;
            view.post(() -> view.loadUrl(HOME));
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            if (!HOST.equals(request.getOrigin().getHost())) {
                request.deny();
                return;
            }
            if (hasCameraAndMic()) {
                request.grant(request.getResources());
                return;
            }
            if (pendingPermission != null) pendingPermission.deny();
            pendingPermission = request;
            requestPermissions(new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, ASK_CAMERA);
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (pendingFile != null) pendingFile.onReceiveValue(null);
            pendingFile = callback;
            String[] kinds = params.getAcceptTypes();
            boolean pictures = kinds != null && kinds.length > 0 && kinds[0].startsWith("image/");
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(pictures ? "image/*" : "text/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, pictures);
            try {
                startActivityForResult(pick, PICK_FILE);
                return true;
            } catch (ActivityNotFoundException e) {
                pendingFile = null;
                return false;
            }
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (remoteButtons && (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN)) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                web.evaluateJavascript("window.teleprompterKey && window.teleprompterKey('"
                        + (code == KeyEvent.KEYCODE_VOLUME_UP ? "VolumeUp" : "VolumeDown") + "')", null);
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private boolean hasCameraAndMic() {
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code == ASK_BLUETOOTH) {
            boolean allowed = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            Toast.makeText(this, allowed
                    ? "Connect your microphone, then close Teleprompter and open it again."
                    : "To use a Bluetooth microphone, allow Nearby devices for Teleprompter in Settings, Apps.",
                    Toast.LENGTH_LONG).show();
            return;
        }
        if (code != ASK_CAMERA || pendingPermission == null) return;
        if (hasCameraAndMic()) {
            pendingPermission.grant(pendingPermission.getResources());
        } else {
            pendingPermission.deny();
            Toast.makeText(this, "Allow Camera and Microphone for Teleprompter in your phone's Settings, Apps.",
                    Toast.LENGTH_LONG).show();
        }
        pendingPermission = null;
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code != PICK_FILE || pendingFile == null) return;
        ClipData several = result == RESULT_OK && data != null ? data.getClipData() : null;
        if (several != null && several.getItemCount() > 0) {
            Uri[] all = new Uri[several.getItemCount()];
            for (int i = 0; i < all.length; i++) all[i] = several.getItemAt(i).getUri();
            pendingFile.onReceiveValue(all);
        } else {
            pendingFile.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        }
        pendingFile = null;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.teleprompterBack && window.teleprompterBack())", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** Called by the page. Videos go to the Gallery, text files to Downloads. */
    private class Saver {
        /** True while Android still hides Bluetooth microphones from this app. */
        @JavascriptInterface
        public boolean needsBluetooth() {
            return Build.VERSION.SDK_INT >= 31
                    && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED;
        }

        /** This app can offer pictures to choose from; older ones only had text files. */
        @JavascriptInterface
        public boolean pictures() {
            return true;
        }

        @JavascriptInterface
        public void allowBluetooth() {
            runOnUiThread(() -> {
                if (needsBluetooth()) requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, ASK_BLUETOOTH);
            });
        }

        /** While the camera is open, Bluetooth buttons (which press "volume") control the script. */
        @JavascriptInterface
        public void remoteButtons(boolean on) {
            remoteButtons = on;
        }

        private Uri uri;
        private OutputStream out;
        private String type;

        @JavascriptInterface
        public synchronized boolean begin(String name, String mime) {
            abandon();
            boolean video = mime.startsWith("video/");
            type = mime;
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH,
                    (video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_DOWNLOADS) + "/Teleprompter");
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            try {
                uri = getContentResolver().insert(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                        : MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                out = uri == null ? null : getContentResolver().openOutputStream(uri);
            } catch (IOException | RuntimeException e) {
                out = null;
            }
            if (out == null) abandon();
            return out != null;
        }

        @JavascriptInterface
        public synchronized boolean chunk(String base64) {
            if (out == null) return false;
            try {
                out.write(Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (IOException | IllegalArgumentException e) {
                abandon();
                return false;
            }
        }

        @JavascriptInterface
        public synchronized boolean end() {
            if (out == null) return false;
            try {
                out.close();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update(uri, v, null, null);
            } catch (IOException | RuntimeException e) {
                abandon();
                return false;
            }
            Uri saved = uri;
            String mime = type;
            out = null;
            uri = null;
            runOnUiThread(() -> share(saved, mime));
            return true;
        }

        private void abandon() {
            try {
                if (out != null) out.close();
            } catch (IOException ignored) {
            }
            if (uri != null) getContentResolver().delete(uri, null, null);
            out = null;
            uri = null;
        }
    }

    private void share(Uri file, String mime) {
        Toast.makeText(this, mime.startsWith("video/") ? "Saved in your Gallery" : "Saved in Downloads",
                Toast.LENGTH_LONG).show();
        Intent send = new Intent(Intent.ACTION_SEND).setType(mime)
                .putExtra(Intent.EXTRA_STREAM, file)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(Intent.createChooser(send, "Saved. Send it somewhere too?"));
    }
}
