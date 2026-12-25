import AVFoundation
import AVKit
import CallKit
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

    // The page calls the first three to save a file, piece by piece. `mic` opens a
    // microphone by name in the app itself, or closes it when the name is empty.
    // `dual` films in the app, with one camera or with two at once.
    private static let bridge = """
    window.TeleprompterNative = {
      begin: (name, type) => { webkit.messageHandlers.save.postMessage({ step: 'begin', name, type }); },
      chunk: (data) => { webkit.messageHandlers.save.postMessage({ step: 'chunk', data }); },
      end: (soundDelay) => { webkit.messageHandlers.save.postMessage({ step: 'end', soundDelay: soundDelay || 0 }); },
      mic: (name, quick) => { webkit.messageHandlers.save.postMessage({ step: 'mic', name, quick: !!quick }); },
      micShare: () => { webkit.messageHandlers.save.postMessage({ step: 'micShare' }); },
      dualCamera: \(DualCamera.isPossible),
      soloCamera: true,
      slides: true,
      voice: true,
      dual: (what, details) => { webkit.messageHandlers.save.postMessage({ ...details, step: 'dual', what }); },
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
        dual.screen.frame = view.bounds
        dual.screen.isHidden = true
        view.addSubview(dual.screen)
        view.addSubview(web)

        if CommandLine.arguments.contains("-bundled") {
            loadBundled()
        } else {
            web.load(URLRequest(url: Self.home, timeoutInterval: 10))
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        // Not by its frame, which means nothing while the picture is mirrored.
        dual.screen.bounds = CGRect(origin: .zero, size: view.bounds.size)
        dual.screen.center = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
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
        microphone.stop()
        closeDual() // a running video is finished, and offered once the page is back
        pageKnowsFilm = false
        webView.reload()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in self?.offerLeftover() }
    }

    /// A video is not lost when the app was closed before it was saved.
    private func offerLeftover() {
        guard dual.screen.isHidden, dual.file == nil || !pageKnowsFilm, presentedViewController == nil,
              let film = DualCamera.leftover() else { return }
        let length = String(format: "%d:%02d", Int(film.seconds) / 60, Int(film.seconds) % 60)
        #if DEBUG
        print("TEST leftover video offered, \(length)")
        fflush(stdout)
        #endif
        let alert = UIAlertController(title: "A video was not saved", message: "The app was closed before this video (\(length)) was saved.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Save or send", style: .default) { [weak self] _ in self?.share(film.url, keep: true) })
        alert.addAction(UIAlertAction(title: "Not now", style: .cancel))
        alert.addAction(UIAlertAction(title: "Delete", style: .destructive) { _ in try? FileManager.default.removeItem(at: film.url) })
        present(alert, animated: true)
    }
    private var pageKnowsFilm = false // the page that is open shows the finished video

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
            // Sound from the app's own microphone arrives a little after the picture.
            let delay = (body["soundDelay"] as? Double) ?? 0
            if delay > 0.02, delay < 2 {
                SoundShift.apply(to: url, by: delay) { [weak self] in self?.share(url) }
            } else {
                share(url)
            }
        case "mic":
            let name = (body["name"] as? String) ?? ""
            if name.isEmpty { microphone.stop() } else { microphone.start(name, quick: (body["quick"] as? Bool) ?? false) }
        case "micShare":
            microphone.share()
        case "dual":
            dualStep(body)
        case "remote":
            setRemoteButtons((body["on"] as? Bool) ?? false)
        default:
            break
        }
    }

    private func share(_ url: URL, keep: Bool = false) {
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
        share.completionWithItemsHandler = { [weak self] activity, done, _, _ in
            // Closed without choosing: warn again before the video is deleted.
            if !done { self?.web.evaluateJavaScript("window.teleprompterNotSaved && window.teleprompterNotSaved()") }
            if keep, done { DualCamera.remember(saved: url) }
            if !keep, done || activity == nil { self?.discardFile() }
        }
        present(share, animated: true)
    }

    // MARK: Filming in the app

    private lazy var dual: DualCamera = {
        let dual = DualCamera()
        dual.tell = { [weak self] what, details in
            guard let data = try? JSONSerialization.data(withJSONObject: details) else { return }
            if what == "finished" { self?.pageKnowsFilm = true }
            self?.web.evaluateJavaScript("window.teleprompterDual && teleprompterDual('\(what)', \(String(decoding: data, as: UTF8.self)))")
        }
        return dual
    }()

    private func dualStep(_ body: [String: Any]) {
        switch (body["what"] as? String) ?? "" {
        case "open":
            // The page draws only words and buttons now; the picture lies behind it.
            dual.screen.isHidden = false
            web.backgroundColor = .clear
            web.scrollView.backgroundColor = .clear
            microphone.listener = { [weak self] samples, rate, time in self?.dual.hear(samples, rate: rate, at: time) }
            microphone.improve(numbers(body["voice"]))
            microphone.start((body["mic"] as? String) ?? "", quick: false)
            dual.open(layout(body))
        case "mic":
            microphone.start((body["mic"] as? String) ?? "", quick: false)
        case "voice":
            microphone.improve(numbers(body["voice"]))
        case "mics":
            microphone.list()
        case "layout":
            dual.change(layout(body))
        case "slide":
            if let text = body["data"] as? String { dual.slide(Data(base64Encoded: text)) }
        case "record":
            dual.record()
        case "stop":
            dual.stop()
        case "watch":
            let at = (body["at"] as? Double) ?? 0
            microphone.stop { [weak self] in
                guard let self = self else { return }
                self.dual.watch(from: self, at: at) { [weak self] in
                    self?.web.evaluateJavaScript("window.teleprompterDual && teleprompterDual('watched', {})")
                }
            }
        case "share":
            if let file = dual.file { share(file, keep: true) }
        #if DEBUG
        case "hold", "go":
            dual.hold = (body["what"] as? String) == "hold"
        case "leave":
            dual.leaveBehind()
        case "offer":
            offerLeftover()
        case "unwatch":
            print("TEST player shown: \(presentedViewController != nil), sound goes to \(AVAudioSession.sharedInstance().currentRoute.outputs.map { $0.portType.rawValue })")
            fflush(stdout)
            dismiss(animated: true)
        #endif
        case "discard":
            dual.discard()
        case "close":
            closeDual()
        default:
            break
        }
    }

    private func numbers(_ list: Any?) -> [Int32] { ((list as? [NSNumber]) ?? []).map { $0.int32Value } }

    private func closeDual() {
        guard !dual.screen.isHidden else { return }
        dual.shut()
        dual.screen.isHidden = true
        web.backgroundColor = .black
        web.scrollView.backgroundColor = .black
        microphone.stop()
        microphone.listener = nil
    }

    private func layout(_ body: [String: Any]) -> DualCamera.Layout {
        func numbers(_ key: String) -> [CGFloat] { ((body[key] as? [NSNumber]) ?? []).map { CGFloat(truncating: $0) } }
        var layout = DualCamera.Layout()
        let size = numbers("size"), front = numbers("front"), back = numbers("back")
        guard size.count == 2, front.count == 4, back.count == 4 else { return layout }
        layout.size = CGSize(width: size[0], height: size[1])
        layout.front = CGRect(x: front[0], y: front[1], width: front[2], height: front[3])
        layout.back = CGRect(x: back[0], y: back[1], width: back[2], height: back[3])
        layout.frontIsSmall = (body["small"] as? String) != "back"
        layout.only = (body["only"] as? String) ?? ""
        layout.slide = (body["slide"] as? Bool) ?? false
        layout.framed = (body["framed"] as? Bool) ?? false
        let look = numbers("look")
        if look.count == 5 { layout.look = look }
        switch view.window?.windowScene?.interfaceOrientation {
        case .landscapeLeft: layout.orientation = .landscapeLeft
        case .landscapeRight: layout.orientation = .landscapeRight
        default: layout.orientation = .portrait
        }
        return layout
    }

    // MARK: Microphone

    private lazy var microphone = Microphone { [weak self] script in
        self?.web.evaluateJavaScript("window.teleprompterMic && teleprompterMic.\(script)")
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

/// Records from a chosen microphone and hands the sound to the page. The browser
/// part of iOS lists Bluetooth microphones but may return to the iPhone's own one.
final class Microphone {
    private let tell: (String) -> Void // runs a call on the page's `teleprompterMic`
    private var engine: AVAudioEngine?
    private var name = ""
    private var run = 0 // a newer start or stop ends an older one
    /// Takes the sound inside the app instead of the page, with the moment it was heard.
    /// Set it before starting. An empty name then means the iPhone's own microphone.
    var listener: (([Int16], Double, CMTime) -> Void)?
    private var ownOne = false
    private var lastLevel = 0.0
    private var heardAt = 0.0 // when the last sound came
    private var silences = 0
    private var guarding = 0
    private var away = false // the app is in the background
    private var observers: [NSObjectProtocol] = []
    private var session: AVAudioSession { AVAudioSession.sharedInstance() }

    /// Everything here happens on this queue: iOS can take seconds to answer about
    /// sound, and the screen must not freeze meanwhile.
    private let queue = DispatchQueue(label: "microphone", qos: .userInitiated)
    private lazy var arrivals: OperationQueue = {
        let arrivals = OperationQueue()
        arrivals.maxConcurrentOperationCount = 1
        arrivals.underlyingQueue = queue
        return arrivals
    }()

    init(tell: @escaping (String) -> Void) {
        self.tell = { script in DispatchQueue.main.async { tell(script) } }
        let center = NotificationCenter.default
        center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: arrivals) { [weak self] _ in self?.list() }
        center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: arrivals) { [weak self] _ in self?.away = true }
        center.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: arrivals) { [weak self] _ in
            self?.away = false
            self?.heardAt = ProcessInfo.processInfo.systemUptime
        }
    }

    private func heard() {
        heardAt = ProcessInfo.processInfo.systemUptime
        silences = 0
    }

    /// After a call or another interruption iOS does not always say that the microphone
    /// is free again, and the sound just stays away. So look, and open it afresh.
    private func keepHearing(_ current: Int) {
        guarding += 1
        let mine = guarding
        heardAt = ProcessInfo.processInfo.systemUptime
        func look() {
            queue.asyncAfter(deadline: .now() + 1) { [weak self] in
                guard let self = self, self.run == current, self.guarding == mine, self.engine != nil || self.isTone else { return }
                if self.away || self.calls.calls.contains(where: { !$0.hasEnded }) {
                    self.heardAt = ProcessInfo.processInfo.systemUptime
                } else if ProcessInfo.processInfo.systemUptime - self.heardAt > 3 + Double(min(self.silences, 4)) * 3 {
                    self.silences += 1
                    self.note("no sound any more, opens it again")
                    self.reopen(current)
                    return
                }
                look()
            }
        }
        look()
    }

    private func reopen(_ current: Int) {
        observers.forEach { NotificationCenter.default.removeObserver($0) }
        observers = []
        engine?.inputNode.removeTap(onBus: 0)
        engine?.stop()
        engine = nil
        open(current)
    }
    #if DEBUG
    private var isTone: Bool { name.hasPrefix("Test ") }
    private var dropped = false
    #else
    private let isTone = false
    #endif

    func start(_ wanted: String, quick: Bool) { queue.async { self.begin(wanted, quick) } }
    func stop(then: (() -> Void)? = nil) {
        queue.async {
            self.halt()
            if let then = then { DispatchQueue.main.async(execute: then) }
        }
    }
    /// What to do with the sound that `listener` gets: noise out, even volume, fuller voice.
    func improve(_ wish: [Int32]) {
        queue.async {
            self.wish = wish
            self.voice?.set(wish)
        }
    }
    private var wish: [Int32] = []
    private var voice: VoiceSound?

    func share() { queue.async { self.mixIn() } }
    /// Tells the page which microphones are connected.
    func list() {
        queue.async {
            guard !self.name.isEmpty || self.engine != nil else { return }
            let names = (self.session.availableInputs ?? []).map { $0.portName }
            guard !names.isEmpty, let data = try? JSONSerialization.data(withJSONObject: names) else { return }
            self.tell("inputs?.(\(String(decoding: data, as: UTF8.self)))")
        }
    }

    private func note(_ what: @autoclosure () -> String) {
        #if DEBUG
        print("TEST native", String(format: "%.2f", ProcessInfo.processInfo.systemUptime), what())
        fflush(stdout)
        #endif
    }

    private func begin(_ wanted: String, _ quick: Bool) {
        halt()
        shared = false
        waysNow = quick ? 2 : Self.ways.count
        name = wanted
        ownOne = wanted.isEmpty
        let current = run
        #if DEBUG
        dropped = false
        if isTone { testTone(current); return }
        #endif
        note("asks for \(wanted)")
        session.requestRecordPermission { [weak self] allowed in
            self?.queue.async {
                guard let self = self, self.run == current else { return }
                self.note("allowed: \(allowed)")
                if allowed { self.open(current) } else { self.fail("not allowed") }
            }
        }
    }

    private func halt() {
        run += 1
        observers.forEach { NotificationCenter.default.removeObserver($0) }
        observers = []
        coolDown()
        guard engine != nil || !name.isEmpty else { return }
        name = ""
        engine?.inputNode.removeTap(onBus: 0)
        engine?.stop()
        engine = nil
        try? session.setActive(false, options: .notifyOthersOnDeactivation)
    }

    /// The ways to ask the iPhone for a microphone, best first. Sharing the sound
    /// with others comes last: a sharing app may not decide which microphone is used.
    private struct Way {
        let label: String
        var mode = AVAudioSession.Mode.default
        var options: AVAudioSession.CategoryOptions = [.allowBluetooth]
        var detour = false // go to another microphone first, so the change is a real one
        var named = true // false: the iPhone picks the connected microphone, as for a camera app
        var patience = 10 // quarters of a second
    }
    private static let ways = [
        Way(label: "by itself", named: false, patience: 20),
        Way(label: "alone", patience: 12),
        Way(label: "as a call", mode: .voiceChat),
        Way(label: "by a detour", detour: true),
        Way(label: "shared", options: [.allowBluetooth, .mixWithOthers])
    ]
    private var bestWay = 0
    private var waysNow = 0 // how many of them to try
    private var shared = false // the page needs to play sound beside it
    private var warmUp: AVAudioEngine?
    private let calls = CXCallObserver()

    private func open(_ current: Int) {
        #if DEBUG
        if isTone { testTone(current); return }
        #endif
        // The iPhone's own microphone has to be asked for by name when another is plugged in.
        if ownOne { attempt(current, order: [1, 0], notes: []); return }
        attempt(current, order: [bestWay] + (0..<waysNow).filter { $0 != bestWay }, notes: [])
    }

    private func attempt(_ current: Int, order: [Int], notes: [String]) {
        guard run == current else { return }
        guard let index = order.first else { giveUp(notes); return }
        let way = Self.ways[index]
        let options = shared ? way.options.union(.mixWithOthers) : way.options
        var problem = ""
        let step = { (what: String, work: () throws -> Void) in
            do { try work() } catch { problem += " \(what) error \((error as NSError).code)" }
            self.note("\(way.label): \(what)\(problem)")
        }
        coolDown()
        try? session.setActive(false)
        step("category") { try session.setCategory(.playAndRecord, mode: way.mode, options: options) }
        if ownOne, let port = session.availableInputs?.first(where: { $0.portType == .builtInMic }) { name = port.portName }
        if way.detour {
            step("active") { try session.setActive(true) }
            if let other = session.availableInputs?.first(where: { $0.portName != name }) {
                try? session.setPreferredInput(other)
            }
        }
        if way.named { step("choice") { try choose() } } else { try? session.setPreferredInput(nil) }
        step("active") { try session.setActive(true) }
        if way.named { step("choice") { try choose() } } // some routes accept the choice only once active
        // Some Bluetooth microphones only connect once sound is really running.
        let engine = AVAudioEngine()
        if session.isInputAvailable, !inUse.isEmpty, engine.inputNode.inputFormat(forBus: 0).sampleRate > 0 {
            engine.inputNode.installTap(onBus: 0, bufferSize: 4096, format: nil) { _, _ in }
            engine.prepare()
            step("start") { try engine.start() }
            warmUp = engine
        }
        waitForRoute(current, tries: 0, limit: way.patience) { [weak self] arrived in
            guard let self = self else { return }
            self.coolDown()
            if arrived {
                if !self.ownOne { self.bestWay = index }
                self.listen(current)
            } else {
                let stayed = self.inUse.isEmpty ? "none" : self.inUse
                self.note("\(way.label) stayed on \(stayed)")
                // Not even listed: the other ways cannot find it either.
                let listed = self.session.availableInputs?.contains { $0.portName == self.name } ?? false
                self.attempt(current, order: listed ? Array(order.dropFirst()) : [], notes: notes + ["\(way.label): \(stayed)\(problem)"])
            }
        }
    }

    private func coolDown() {
        warmUp?.inputNode.removeTap(onBus: 0)
        warmUp?.stop()
        warmUp = nil
    }

    private func giveUp(_ notes: [String]) {
        let ports = session.availableInputs ?? []
        let kind = ports.first(where: { $0.portName == name })?.portType.rawValue ?? "not offered"
        let onCall = calls.calls.contains { !$0.hasEnded }
        fail("\(notes.joined(separator: ", ")); \(name) is \(kind); call: \(onCall ? "yes" : "no"), other sound: \(session.isOtherAudioPlaying ? "yes" : "no")", onCall ? "call" : "")
    }

    /// Lets the page play sound beside this microphone, when it could not otherwise.
    private func mixIn() {
        guard engine != nil, !shared else { return }
        shared = true
        try? session.setCategory(.playAndRecord, mode: session.mode, options: [.allowBluetooth, .mixWithOthers])
        try? choose()
    }

    private func choose() throws {
        guard let port = session.availableInputs?.first(where: { $0.portName == name }) else { return }
        try session.setPreferredInput(port)
    }

    private var inUse: String { session.currentRoute.inputs.first?.portName ?? "" }

    /// A Bluetooth microphone needs a moment before it is really the one in use.
    private func waitForRoute(_ current: Int, tries: Int, limit: Int, then: @escaping (Bool) -> Void) {
        guard run == current else { return }
        if inUse == name { then(true); return }
        let listed = session.availableInputs?.contains { $0.portName == name } ?? false
        if tries >= (listed ? limit : 8) { then(false); return }
        // Once more, but no oftener: each time can start the connection from the beginning.
        if tries == limit * 3 / 5 { try? choose() }
        queue.asyncAfter(deadline: .now() + 0.25) { [weak self] in
            self?.waitForRoute(current, tries: tries + 1, limit: limit, then: then)
        }
    }

    private func listen(_ current: Int, tries: Int = 0) {
        guard run == current else { return }
        let engine = AVAudioEngine()
        let input = engine.inputNode
        let format = input.inputFormat(forBus: 0)
        // Right after a change the old and the new microphone can be mixed up.
        guard format.sampleRate > 0, format.channelCount > 0, abs(format.sampleRate - session.sampleRate) < 1 else {
            if tries >= 8 { fail("it gives no sound (\(format.sampleRate), \(session.sampleRate))"); return }
            queue.asyncAfter(deadline: .now() + 0.25) { [weak self] in self?.listen(current, tries: tries + 1) }
            return
        }
        let latency = session.inputLatency
        let listener = self.listener
        let voice = VoiceSound(wish)
        self.voice = voice
        input.installTap(onBus: 0, bufferSize: 1024, format: nil) { [weak self] buffer, when in
            guard let channels = buffer.floatChannelData else { return }
            let rate = buffer.format.sampleRate
            // Two wireless microphones on one receiver can arrive as left and right.
            let count = Int(buffer.format.channelCount), step = buffer.stride
            let sound = (0..<Int(buffer.frameLength)).map { i -> Int16 in
                var sum: Float = 0
                for c in 0..<count { sum += channels[c][i * step] }
                return Int16(max(-1, min(1, sum / Float(count))) * 32767)
            }
            if let listener = listener {
                let heard = when.isHostTimeValid ? CMClockMakeHostTimeFromSystemUnits(when.hostTime) : CMClockGetTime(CMClockGetHostTimeClock())
                voice.improve(sound, rate, heard - CMTime(seconds: latency, preferredTimescale: 1_000_000_000), listener)
                self?.level(sound, current)
                return
            }
            let text = sound.withUnsafeBytes { Data($0) }.base64EncodedString()
            self?.queue.async {
                guard let self = self, self.run == current else { return }
                self.heard()
                self.tell("sound('\(text)', \(rate), \(latency))")
            }
        }
        do {
            engine.prepare()
            try engine.start()
        } catch {
            input.removeTap(onBus: 0)
            fail(error.localizedDescription)
            return
        }
        self.engine = engine
        report()
        watch(engine, current)
        keepHearing(current)
    }

    /// The page only needs to show that something is heard.
    private func level(_ sound: [Int16], _ current: Int) {
        let peak = sound.reduce(0) { max($0, abs(Int($1))) }
        queue.async {
            let now = ProcessInfo.processInfo.systemUptime
            guard self.run == current else { return }
            self.heard()
            guard now - self.lastLevel > 0.09 else { return }
            self.lastLevel = now
            self.tell("level(\(Double(peak) / 32768))")
        }
    }

    /// Starts again after a call, an unplugged cable or another change.
    private func watch(_ engine: AVAudioEngine, _ current: Int) {
        let restart: (Notification) -> Void = { [weak self] note in
            guard let self = self, self.run == current else { return }
            if note.name == AVAudioSession.interruptionNotification,
               note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.began.rawValue { return }
            if note.name == AVAudioSession.routeChangeNotification, self.inUse == self.name, engine.isRunning { return }
            self.reopen(current)
        }
        let center = NotificationCenter.default
        observers = [
            center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: arrivals, using: restart),
            center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: arrivals, using: restart),
            center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: arrivals, using: restart)
        ]
    }

    private func report() {
        tell("state(true, \(quoted(name)))")
        list()
    }

    private func fail(_ why: String, _ reason: String = "") {
        halt()
        tell("state(false, \(quoted(why, reason)))")
    }

    private func quoted(_ texts: String...) -> String {
        let data = (try? JSONSerialization.data(withJSONObject: texts)) ?? Data("[\"\"]".utf8)
        return "..." + String(decoding: data, as: UTF8.self) // spread, so the text is safely quoted
    }

    #if DEBUG
    /// For the automatic test only: a steady tone, sent the way a microphone would be.
    private func testTone(_ current: Int, at start: Int = 0, since: DispatchTime = .now()) {
        guard run == current else { return }
        if start == 0 {
            // Holds the sound the way a real microphone does: the page must go on playing.
            try? session.setCategory(.playAndRecord, mode: .default, options: [.allowBluetooth])
            try? session.setActive(true)
            voice = VoiceSound(wish)
            report()
            keepHearing(current)
        }
        // As if an interruption had silenced it, without a word from iOS.
        if name == "Test drop", !dropped, start >= 112000 { dropped = true; return }
        let step: Double = 2 * Double.pi * 440 / 16000
        let hiss = name == "Test hiss"
        let sound: [Int16] = (0..<1600).map { (i: Int) -> Int16 in
            if hiss { return Int16.random(in: -9000...9000) }
            let height: Double = sin(Double(start + i) * step) * 12000
            return Int16(height)
        }
        if let listener = listener {
            voice?.improve(sound, 16000, CMClockGetTime(CMClockGetHostTimeClock()), listener)
            level(sound, current)
        } else {
            heard()
            tell("sound('\(sound.withUnsafeBytes { Data($0) }.base64EncodedString())', 16000, 0)")
        }
        // By the clock, because a real microphone is never late either.
        let next = start + 1600
        queue.asyncAfter(deadline: since + Double(next) / 16000) { [weak self] in self?.testTone(current, at: next, since: since) }
    }
    #endif
}

/// Makes a voice sound better while it is recorded (../../voice/voice.c). It runs where the
/// microphone delivers, so the pictures never wait for it.
final class VoiceSound {
    private let lock = NSLock()
    private var wish: [Int32] = []
    private var voice: OpaquePointer?
    private var rate = 0.0
    private var worked = 0.0, heard = 0.0 // seconds
    private var tooSlow = false // this iPhone cannot keep up: better plain sound than a hole

    init(_ wish: [Int32]) { set(wish) }
    deinit { voice_free(voice) }

    func set(_ wish: [Int32]) {
        lock.lock()
        self.wish = wish.count == 3 && wish.contains(1) ? wish : []
        lock.unlock()
    }

    func improve(_ sound: [Int16], _ rate: Double, _ at: CMTime, _ next: ([Int16], Double, CMTime) -> Void) {
        lock.lock()
        let wish = self.wish
        lock.unlock()
        guard !wish.isEmpty, !sound.isEmpty, !tooSlow else {
            voice_free(voice)
            voice = nil
            next(sound, rate, at)
            return
        }
        if voice == nil || rate != self.rate {
            voice_free(voice)
            voice = voice_new(rate)
            self.rate = rate
        }
        guard let voice = voice else { next(sound, rate, at); return }
        let began = ProcessInfo.processInfo.systemUptime
        voice_set(voice, wish[0], wish[1], wish[2])
        // What comes out was heard a little earlier than what goes in now.
        let time = at + CMTime(seconds: voice_offset(voice), preferredTimescale: 1_000_000_000)
        let come = sound.map { Float($0) / 32768 }
        var out = [Float](repeating: 0, count: Int(voice_room(voice, Int32(come.count))))
        let made = Int(voice_run(voice, come, Int32(come.count), &out))
        worked += ProcessInfo.processInfo.systemUptime - began
        heard += Double(sound.count) / rate
        if heard > 5 {
            #if DEBUG
            print(String(format: "TEST native better sound took %.1f ms for 100 ms", worked / heard * 100))
            fflush(stdout)
            #endif
            tooSlow = worked > heard * 0.9
            worked = 0
            heard = 0
        }
        if made > 0 { next(out[0..<made].map { Int16(max(-1, min(1, $0)) * 32767) }, 48000, time) }
    }
}

/// Moves the sound of a finished video earlier, without touching its quality.
enum SoundShift {
    static func apply(to url: URL, by seconds: Double, done: @escaping () -> Void) {
        let asset = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
        let whole = AVMutableComposition()
        let finish = { DispatchQueue.main.async(execute: done) }
        guard let video = asset.tracks(withMediaType: .video).first, let audio = asset.tracks(withMediaType: .audio).first,
              let newVideo = whole.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid),
              let newAudio = whole.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else { return finish() }
        let shift = CMTime(seconds: seconds, preferredTimescale: 48000)
        let from = audio.timeRange.start + shift
        guard audio.timeRange.duration > shift else { return finish() }
        do {
            try newVideo.insertTimeRange(video.timeRange, of: video, at: video.timeRange.start)
            newVideo.preferredTransform = video.preferredTransform
            try newAudio.insertTimeRange(CMTimeRange(start: from, end: audio.timeRange.end), of: audio, at: audio.timeRange.start)
        } catch { return finish() }
        let output = url.deletingLastPathComponent().appendingPathComponent("shifted-" + url.lastPathComponent)
        try? FileManager.default.removeItem(at: output)
        guard let export = AVAssetExportSession(asset: whole, presetName: AVAssetExportPresetPassthrough) else { return finish() }
        export.outputURL = output
        export.outputFileType = url.pathExtension.lowercased() == "mov" ? .mov : .mp4
        export.exportAsynchronously {
            // If anything goes wrong, the video is shared as it was recorded.
            #if DEBUG
            print("TEST", export.status == .completed ? "PASS" : "FAIL", "sound moved by", seconds, export.error?.localizedDescription ?? "", AVURLAsset(url: output).tracks.map { "\($0.mediaType.rawValue) \($0.timeRange.duration.seconds)" })
            fflush(stdout)
            #endif
            if export.status == .completed { _ = try? FileManager.default.replaceItemAt(url, withItemAt: output) }
            try? FileManager.default.removeItem(at: output)
            finish()
        }
    }
}
