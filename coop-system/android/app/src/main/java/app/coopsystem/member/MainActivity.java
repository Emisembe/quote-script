package app.coopsystem.member;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.net.URI;
import java.util.Locale;

/**
 * Coop System member app.
 *
 * The app holds no money data of its own. It opens the cooperative's own web app
 * (a Google Apps Script link that the cooperative's office gives its members) and shows it full screen.
 * The link is asked for once, on first open, and kept on the phone.
 */
public class MainActivity extends Activity {

    private static final String PREFS = "coop";
    private static final String KEY_URL = "url";
    private static final int PICK_FILE = 41;

    private WebView web;
    private View setupView, errorView;
    private ProgressBar progress;
    private EditText linkInput;
    private TextView setupMsg;
    private ValueCallback<Uri[]> fileCallback;
    private String homeUrl;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setContentView(R.layout.activity_main);

        View root = findViewById(R.id.root);
        if (Build.VERSION.SDK_INT >= 35) {
            // Android 15 draws apps edge to edge: keep content clear of the status bar, the navigation bar and the keyboard.
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        web = findViewById(R.id.web);
        setupView = findViewById(R.id.setup);
        errorView = findViewById(R.id.error);
        progress = findViewById(R.id.progress);
        linkInput = findViewById(R.id.link);
        setupMsg = findViewById(R.id.setupMsg);

        setUpWebView();

        ((Button) findViewById(R.id.paste)).setOnClickListener(v -> paste());
        ((Button) findViewById(R.id.connect)).setOnClickListener(v -> connect());
        ((Button) findViewById(R.id.retry)).setOnClickListener(v -> openHome());
        ((Button) findViewById(R.id.changeLink)).setOnClickListener(v -> showSetup());

        homeUrl = prefs().getString(KEY_URL, null);
        if (saved != null) web.restoreState(saved);
        if (homeUrl == null) showSetup();
        else if (saved == null) openHome();
        else showWeb();
    }

    // ---------- the web view ----------

    private void setUpWebView() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);           // the cooperative's pages need it
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(false);     // links that open a new tab load here and are checked below
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);          // for choosing a photo of a payment slip
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true); // Apps Script shows its page from a second Google address

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return route(req.getUrl(), req.isForMainFrame());
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                progress.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progress.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showError();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int p) {
                progress.setProgress(p);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                try {
                    startActivityForResult(params.createIntent(), PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    toast(getString(R.string.no_file_app));
                    return false;
                }
                return true;
            }
        });
    }

    /**
     * Decides where a link goes. Google's own pages stay in the app.
     * Phone, email and WhatsApp links, and any other website, go to the phone's own apps.
     * Returns true when the app has handled the link itself.
     */
    private boolean route(Uri uri, boolean mainFrame) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);

        if (scheme.equals("https") && isGoogleHost(host)) return false;   // stay in the app
        if (!mainFrame && scheme.equals("https")) return false;           // content inside the page

        if (scheme.equals("tel")) return launch(new Intent(Intent.ACTION_DIAL, uri));
        if (scheme.equals("mailto")) return launch(new Intent(Intent.ACTION_SENDTO, uri));
        if (scheme.equals("https") || scheme.equals("http") || scheme.equals("whatsapp")
                || scheme.equals("sms") || scheme.equals("geo")) {
            return launch(new Intent(Intent.ACTION_VIEW, uri));
        }
        return true; // anything else (for example intent: links) is ignored for safety
    }

    private static boolean isGoogleHost(String host) {
        return host.equals("script.google.com")
                || host.endsWith(".googleusercontent.com")
                || host.equals("accounts.google.com")
                || host.equals("www.google.com");
    }

    private boolean launch(Intent i) {
        i.addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast(getString(R.string.no_app));
        }
        return true;
    }

    @Override
    protected void onActivityResult(int req, int result, Intent data) {
        if (req == PICK_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            fileCallback = null;
            return;
        }
        super.onActivityResult(req, result, data);
    }

    // ---------- the first-open screen ----------

    /** Accepts only Google Apps Script web app links, so the app cannot be pointed at another website. */
    static String cleanLink(String raw) {
        if (raw == null) return null;
        // Accept a whole pasted message: take the first cooperative link found in it.
        String s = raw.trim();
        int at = s.indexOf("https://script.google.com/");
        if (at > 0) s = s.substring(at);
        String[] words = s.split("\\s+", 2);
        s = words.length > 0 ? words[0] : "";
        URI u;
        try {
            u = new URI(s);
        } catch (Exception e) {
            return null;
        }
        if (!"https".equals(u.getScheme()) || !"script.google.com".equals(u.getHost())
                || u.getPort() != -1 || u.getUserInfo() != null) return null;
        String path = u.getPath() == null ? "" : u.getPath();
        if (!path.contains("/macros/") || !(path.endsWith("/exec") || path.endsWith("/dev"))) return null;
        return s;
    }

    private void paste() {
        ClipboardManager cb = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        ClipData clip = cb == null ? null : cb.getPrimaryClip();
        if (clip != null && clip.getItemCount() > 0 && clip.getItemAt(0).getText() != null) {
            linkInput.setText(clip.getItemAt(0).getText().toString().trim());
            setupMsg.setVisibility(View.GONE);
        } else {
            toast(getString(R.string.nothing_to_paste));
        }
    }

    private void connect() {
        String url = cleanLink(linkInput.getText().toString());
        if (url == null) {
            setupMsg.setText(R.string.bad_link);
            setupMsg.setVisibility(View.VISIBLE);
            return;
        }
        homeUrl = url;
        prefs().edit().putString(KEY_URL, url).apply();
        web.clearHistory();
        openHome();
    }

    // ---------- screens ----------

    private void openHome() {
        showWeb();
        web.loadUrl(homeUrl);
    }

    private void showWeb() {
        setupView.setVisibility(View.GONE);
        errorView.setVisibility(View.GONE);
        web.setVisibility(View.VISIBLE);
    }

    private void showSetup() {
        if (homeUrl != null) linkInput.setText(homeUrl);
        setupMsg.setVisibility(View.GONE);
        web.setVisibility(View.GONE);
        errorView.setVisibility(View.GONE);
        progress.setVisibility(View.GONE);
        setupView.setVisibility(View.VISIBLE);
    }

    private void showError() {
        progress.setVisibility(View.GONE);
        web.setVisibility(View.GONE);
        setupView.setVisibility(View.GONE);
        errorView.setVisibility(View.VISIBLE);
    }

    @Override
    public void onBackPressed() {
        if (web.getVisibility() == View.VISIBLE && web.canGoBack()) {
            web.goBack();
            return;
        }
        if (setupView.getVisibility() == View.VISIBLE && homeUrl != null) {
            openHome();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle(R.string.app_name)
                .setItems(new CharSequence[]{getString(R.string.close_app), getString(R.string.change_link)}, (d, which) -> {
                    if (which == 0) finish();
                    else showSetup();
                })
                .setNegativeButton(android.R.string.cancel, null)
                .show();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    private SharedPreferences prefs() {
        return getSharedPreferences(PREFS, MODE_PRIVATE);
    }

    private void toast(String s) {
        Toast.makeText(this, s, Toast.LENGTH_LONG).show();
    }
}
