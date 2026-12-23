import AVFoundation
import AVKit
import UIKit
import WebKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        application.isIdleTimerDisabled = true
        window = UIWindow(frame: UIScreen.main.bounds)
        window?.rootViewController = PageController()
        window?.makeKeyAndVisible()
        return true
    }
}

/// Shows the teleprompter page and passes finished videos to the iPhone's share menu.
class PageController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private static let host = "emisembe.github.io"
    private static let path = "/quote-script/teleprompter/"
    private static let home = URL(string: "https://\(host)\(path)")!

    // The page calls these three to save a file, piece by piece.
    private static let bridge = """
    window.TeleprompterNative = {
      begin: (name, type) => { webkit.messageHandlers.save.postMessage({ step: 'begin', name, type }); },
      chunk: (data) => { webkit.messageHandlers.save.postMessage({ step: 'chunk', data }); },
      end: () => { webkit.messageHandlers.save.postMessage({ step: 'end' }); },
      remoteButtons: (on) => { webkit.messageHandlers.save.postMessage({ step: 'remote', on }); }
    };
    """

    private var web: WKWebView!
    private var usingBundled = false
    private var fileURL: URL?
    private var file: FileHandle?
    private var saveFailed = false

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name: "save")
        config.userContentController.addUserScript(
            WKUserScript(source: Self.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #if DEBUG
        prepareSelfTest(config)
        #endif
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.navigationDelegate = self
        web.uiDelegate = self
        view.addSubview(web)

        if CommandLine.arguments.contains("-bundled") {
            loadBundled()
        } else {
            web.load(URLRequest(url: Self.home, timeoutInterval: 10))
        }
    }

    /// The copy inside the app, for when there is no internet. It keeps the same
    /// address, so saved scripts are still there.
    private func loadBundled() {
        guard !usingBundled, let url = Bundle.main.url(forResource: "index", withExtension: "html"),
              let html = try? String(contentsOf: url, encoding: .utf8) else { return }
        usingBundled = true
        web.loadSimulatedRequest(URLRequest(url: Self.home), responseHTML: html)
    }

    // MARK: Navigation

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        loadBundled()
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if response.isForMainFrame, let http = response.response as? HTTPURLResponse, http.statusCode >= 400 {
            decisionHandler(.cancel) // ends up in didFailProvisionalNavigation
        } else {
            decisionHandler(.allow)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let scheme = url.scheme, scheme.hasPrefix("http"),
              !(url.host == Self.host && url.path.hasPrefix("/quote-script/teleprompter")) else {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        UIApplication.shared.open(url) // other sites open in Safari
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // MARK: Camera, and the page's questions

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        // iOS still asks the person itself, once.
        decisionHandler(origin.host == Self.host ? .grant : .deny)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    // MARK: Saving

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.securityOrigin.host == Self.host,
              let body = message.body as? [String: Any] else { return }
        #if DEBUG
        if message.name == "test" {
            print("TEST", body["line"] ?? "")
            fflush(stdout)
            return
        }
        #endif
        guard let step = body["step"] as? String else { return }
        switch step {
        case "begin":
            discardFile()
            let name = ((body["name"] as? String) ?? "video.mp4").replacingOccurrences(of: "/", with: "-")
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            saveFailed = !FileManager.default.createFile(atPath: url.path, contents: nil)
            fileURL = url
            file = try? FileHandle(forWritingTo: url)
        case "chunk":
            guard let text = body["data"] as? String, let data = Data(base64Encoded: text), let file = file else {
                saveFailed = true
                return
            }
            do { try file.write(contentsOf: data) } catch { saveFailed = true }
        case "end":
            try? file?.close()
            file = nil
            guard let url = fileURL, !saveFailed else {
                discardFile()
                let alert = UIAlertController(title: "Not saved", message: "The iPhone may be out of storage. Your video is still open, so free some space and try again.", preferredStyle: .alert)
                alert.addAction(UIAlertAction(title: "OK", style: .default))
                present(alert, animated: true)
                return
            }
            let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            share.popoverPresentationController?.sourceView = view
            share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
            share.completionWithItemsHandler = { [weak self] activity, done, _, _ in
                // Closed without choosing: warn again before the video is deleted.
                if !done { self?.web.evaluateJavaScript("window.teleprompterNotSaved && window.teleprompterNotSaved()") }
                if done || activity == nil { self?.discardFile() }
            }
            present(share, animated: true)
        case "remote":
            setRemoteButtons((body["on"] as? Bool) ?? false)
        default:
            break
        }
    }

    // MARK: Bluetooth buttons

    private var remoteInteraction: UIInteraction?

    /// Selfie buttons press the volume keys. While the camera is open, iOS 17.2 and
    /// later can hand those presses to the app instead of changing the volume.
    private func setRemoteButtons(_ on: Bool) {
        guard #available(iOS 17.2, *) else { return }
        if remoteInteraction == nil {
            let press = { [weak self] (key: String) -> (AVCaptureEvent) -> Void in
                { event in
                    guard event.phase == .ended else { return }
                    self?.web.evaluateJavaScript("window.teleprompterKey && window.teleprompterKey('\(key)')")
                }
            }
            let interaction = AVCaptureEventInteraction(primary: press("VolumeDown"), secondary: press("VolumeUp"))
            view.addInteraction(interaction)
            remoteInteraction = interaction
        }
        (remoteInteraction as? AVCaptureEventInteraction)?.isEnabled = on
    }

    #if DEBUG
    /// Used by the automatic test only: WebKit's built-in pretend camera, and a
    /// script that uses the page the way a person would. Not in release builds.
    private func prepareSelfTest(_ config: WKWebViewConfiguration) {
        guard let script = ProcessInfo.processInfo.environment["SELFTEST"] else { return }
        config.preferences.setValue(true, forKey: "mockCaptureDevicesEnabled")
        config.userContentController.add(self, name: "test")
        config.userContentController.addUserScript(
            WKUserScript(source: script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }
    #endif

    private func discardFile() {
        try? file?.close()
        file = nil
        if let url = fileURL { try? FileManager.default.removeItem(at: url) }
        fileURL = nil
    }
}
