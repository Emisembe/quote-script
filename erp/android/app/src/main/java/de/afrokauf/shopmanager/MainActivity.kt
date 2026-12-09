package de.afrokauf.shopmanager

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import org.json.JSONObject

/**
 * AfroKauf Shop Manager for Android.
 *
 * The app shows the shop's own phone app (the Apps Script web app of its Shop Manager sheet) full screen.
 * It adds three things the browser cannot do well:
 *  - connect once by scanning a QR code from the sheet (menu › Connect the Android app),
 *  - the phone's own fast barcode scanner (Google code scanner), offered to the page through "AKBridge",
 *  - an AfroKauf icon on the home screen and no browser bar.
 * Every improvement to App.html appears in the app at once; there is nothing to update in the app itself.
 */
class MainActivity : ComponentActivity() {

    private lateinit var web: WebView
    private val prefs by lazy { getSharedPreferences("afrokauf", MODE_PRIVATE) }
    private val assets by lazy {
        WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
    }
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingPermission: PermissionRequest? = null

    private val pickFile = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res.resultCode, res.data))
        fileCallback = null
    }
    private val askCamera = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val req = pendingPermission ?: return@registerForActivityResult
        if (granted) req.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else req.deny()
        pendingPermission = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = FrameLayout(this).apply { setBackgroundColor(Color.parseColor("#0E4D3A")) }
        web = WebView(this)
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)
        // Android 15 draws apps under the status bar: keep the page between the bars and above the keyboard
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
            WindowInsetsCompat.CONSUMED
        }

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            userAgentString = "$userAgentString AfroKaufShopApp/${BuildInfo.VERSION}"
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.webViewClient = Client()
        web.webChromeClient = Chrome()
        addBridge()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else openStart()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    private fun shopUrl(): String? = prefs.getString("url", null)
    private fun openStart() { val u = shopUrl(); if (u != null) web.loadUrl(u) else showConnect() }
    private fun showConnect() = web.loadUrl("$LOCAL/assets/connect.html")

    // ------------------------------------------------------------------ the bridge to the page
    // Messages are JSON: {cmd:"scan"|"connect"|"disconnect"|"info", id, url}. Only these origins can use it:
    // the shop's phone app (Apps Script serves it from *.googleusercontent.com) and the app's own pages.
    private fun addBridge() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return   // the page then uses the web camera
        WebViewCompat.addWebMessageListener(web, "AKBridge", setOf("https://*.googleusercontent.com", LOCAL)) {
                _: WebView, message: WebMessageCompat, origin: Uri, _: Boolean, reply: JavaScriptReplyProxy ->
            val msg = try { JSONObject(message.data ?: "{}") } catch (e: Exception) { JSONObject() }
            val id = msg.optString("id")
            val local = origin.toString().trimEnd('/') == LOCAL
            when (msg.optString("cmd")) {
                "info" -> answer(reply, id, JSONObject().put("ok", true).put("version", BuildInfo.VERSION).put("connected", shopUrl() != null))
                "scan" -> scan(reply, id, msg.optBoolean("qr"))
                "connect" -> if (local) connect(reply, id, msg.optString("url")) else answer(reply, id, fail("not allowed"))
                "disconnect" -> {
                    prefs.edit().remove("url").apply()
                    answer(reply, id, JSONObject().put("ok", true))
                    web.post { web.clearHistory(); showConnect() }
                }
                "retry" -> if (local) web.post { openStart() }
                else -> answer(reply, id, fail("unknown command"))
            }
        }
    }

    private fun scan(reply: JavaScriptReplyProxy, id: String, qrOnly: Boolean) {
        val formats = if (qrOnly) intArrayOf(Barcode.FORMAT_QR_CODE) else intArrayOf(
            Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E,
            Barcode.FORMAT_CODE_128, Barcode.FORMAT_CODE_39, Barcode.FORMAT_ITF, Barcode.FORMAT_QR_CODE, Barcode.FORMAT_DATA_MATRIX)
        val opts = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(formats.first(), *formats.drop(1).toIntArray())
            .enableAutoZoom().build()
        runOnUiThread {
            GmsBarcodeScanning.getClient(this, opts).startScan()
                .addOnSuccessListener { b -> answer(reply, id, JSONObject().put("ok", true).put("text", b.rawValue ?: "")) }
                .addOnCanceledListener { answer(reply, id, fail("cancel")) }
                .addOnFailureListener { e -> answer(reply, id, fail("unavailable: " + (e.message ?: ""))) }
        }
    }

    private fun connect(reply: JavaScriptReplyProxy, id: String, raw: String) {
        val url = raw.trim()
        if (!SHOP_URL.matches(url)) { answer(reply, id, fail("This is not a Shop Manager address or an AfroKauf door-check link. It starts with https://script.google.com/macros/s/.")); return }
        prefs.edit().putString("url", url).apply()
        answer(reply, id, JSONObject().put("ok", true))
        web.post { web.clearHistory(); web.loadUrl(url) }
    }

    private fun fail(why: String) = JSONObject().put("ok", false).put("error", why)
    private fun answer(reply: JavaScriptReplyProxy, id: String, o: JSONObject) {
        o.put("id", id)
        runOnUiThread { try { reply.postMessage(o.toString()) } catch (e: Exception) { /* page was closed */ } }
    }

    // ------------------------------------------------------------------ what may open inside the app
    private inner class Client : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
            assets.shouldInterceptRequest(request.url)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (!request.isForMainFrame) return false
            val u = request.url
            val host = u.host ?: ""
            val inside = u.scheme == "https" && (host == "script.google.com" || host.endsWith(".googleusercontent.com") ||
                host == "accounts.google.com" || host == LOCAL_HOST)
            if (inside) return false
            // WhatsApp, phone, email and other websites open in their own apps
            try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (e: Exception) { }
            return true
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) view.loadUrl("$LOCAL/assets/offline.html")
        }
    }

    private inner class Chrome : WebChromeClient() {
        // web camera fallback (html5-qrcode) when the Google scanner is missing
        override fun onPermissionRequest(request: PermissionRequest) {
            runOnUiThread {
                if (!request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) { request.deny(); return@runOnUiThread }
                if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                } else { pendingPermission = request; askCamera.launch(Manifest.permission.CAMERA) }
            }
        }

        // photo of a barcode (the page's last fallback)
        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            return try { pickFile.launch(params.createIntent()); true } catch (e: Exception) { fileCallback = null; false }
        }
    }

    companion object {
        const val LOCAL_HOST = "appassets.androidplatform.net"
        const val LOCAL = "https://$LOCAL_HOST"
        // the Shop Manager address, or an AfroKauf door-check link for an event (…/exec?a=door&r=EV0042&l=English&s=…)
        val SHOP_URL = Regex("^https://script\\.google\\.com/(a/[\\w.-]+/)?macros/s/[\\w-]{20,}/exec(\\?a=door&r=EV\\d{4,}&l=[\\w%.-]{2,30}&s=[\\w-]{10,40})?$")
    }
}

object BuildInfo { const val VERSION = "1.1" }
