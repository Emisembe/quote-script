import AVFoundation
import AVKit
import CoreImage
import UIKit
import VideoToolbox

/// Films in the app itself, with one camera or, for an interview, with the front and
/// the back camera at once, joined into one video. The picture lies behind the page,
/// which only adds the words. A page that films by itself stands still now and then,
/// and on iOS it can only open one camera.
final class DualCamera: NSObject {
    /// Shows exactly the picture that is recorded.
    let screen = PictureView()
    /// Called on the main thread: what happened, and its details.
    var tell: (String, [String: Any]) -> Void = { _, _ in }

    /// Where each camera goes in the video, in points of the video from the top left.
    struct Layout {
        var size = CGSize(width: 1080, height: 1920)
        var front = CGRect.zero
        var back = CGRect(x: 0, y: 0, width: 1080, height: 1920)
        var frontIsSmall = true // drawn last, with a frame around it
        var framed = false
        var look: [CGFloat] = [0, 0, 0, 0, 0] // lift, haze, warm, rich, soft, as in the page
        var orientation = AVCaptureVideoOrientation.portrait
        var only = "" // front, back, wide or tele: this camera alone. Empty: an interview
        var slide = false // with one camera: it goes where `front` is, a still picture where `back` is
        var long: CGFloat { max(size.width, size.height) }
    }

    static var isPossible: Bool {
        #if DEBUG
        if ProcessInfo.processInfo.environment["SELFTEST"] != nil { return true }
        #endif
        return AVCaptureMultiCamSession.isMultiCamSupported
    }

    // Everything about pictures and the video file happens on this queue.
    private let queue = DispatchQueue(label: "dual camera", qos: .userInitiated)
    private var session: AVCaptureSession?
    private var frontOutput: AVCaptureVideoDataOutput?
    private var backOutput: AVCaptureVideoDataOutput?
    private var observers: [NSObjectProtocol] = []
    private var layout = Layout()
    private var asked: CGFloat = 0 // the long side the page wants
    private var most: CGFloat = 3840 // the longest side this camera can film
    private var run = 0
    private var announced = false
    private var arrivedAt = 0.0 // when the last picture came
    private var still = false // the page knows that no pictures come
    private var devices: [AVCaptureDeviceInput] = []
    private var pressure: [NSKeyValueObservation] = []
    #if DEBUG
    var hold = false // the pretend cameras stand still
    private var joining: [Double] = [] // how long joining took
    #endif

    private var frontPicture: CVPixelBuffer?
    private var backPicture: CVPixelBuffer?
    private var lastBig = CMTime.invalid
    private var slidePicture: CVPixelBuffer?
    private let painter = CIContext(options: [.workingColorSpace: NSNull(), .cacheIntermediates: false])
    private var pool: CVPixelBufferPool?
    private var poolSize = CGSize.zero
    private var mask: CIImage?
    private var frame: CIImage?

    // MARK: Opening and closing

    func open(_ wanted: Layout) {
        DispatchQueue.global(qos: .utility).async { _ = Self.looks } // read from the app before it is needed
        watchBattery()
        queue.async { self.begin(wanted) }
    }

    private func begin(_ wanted: Layout) {
        close()
        run += 1
        announced = false
        still = false
        asked = wanted.long
        most = 3840
        use(wanted)
        mind(run)
        #if DEBUG
        if ProcessInfo.processInfo.environment["SELFTEST"] != nil { pretend(run); return }
        #endif
        let current = run
        AVCaptureDevice.requestAccess(for: .video) { allowed in
            self.queue.async {
                guard self.run == current else { return }
                guard allowed else { self.say("failed", ["why": "The camera is not allowed. Allow it for Teleprompter in Settings, Apps."]); return }
                do { try self.start() } catch {
                    self.close()
                    self.say("failed", ["why": (error as? Problem)?.text ?? error.localizedDescription])
                }
            }
        }
    }

    /// An iPhone that switches itself off would take the unfinished video with it.
    private func watchBattery() {
        DispatchQueue.main.async {
            guard self.batteryLow == nil else { return }
            let phone = UIDevice.current
            phone.isBatteryMonitoringEnabled = true
            self.batteryLow = NotificationCenter.default.addObserver(forName: UIDevice.batteryLevelDidChangeNotification, object: nil, queue: .main) { [weak self] _ in
                let phone = UIDevice.current
                guard phone.batteryState == .unplugged, phone.batteryLevel >= 0, phone.batteryLevel <= 0.031 else { return }
                self?.queue.async {
                    guard let self = self, self.writer != nil else { return }
                    self.cut = "battery"
                    self.finish()
                }
            }
        }
    }

    /// Another camera or another quality opens afresh, everything else changes at once.
    func change(_ wanted: Layout) {
        queue.async {
            let other = wanted.only != self.layout.only || (!wanted.only.isEmpty && wanted.long != self.asked)
            if other, self.writer == nil { self.begin(wanted) } else { self.use(wanted) }
        }
    }

    /// The still picture or slide that is talked about.
    func slide(_ data: Data?) {
        queue.async {
            guard let data = data, let image = UIImage(data: data)?.cgImage else { self.slidePicture = nil; return }
            var made: CVPixelBuffer?
            CVPixelBufferCreate(nil, image.width, image.height, kCVPixelFormatType_32BGRA,
                                [kCVPixelBufferIOSurfacePropertiesKey: [:], kCVPixelBufferMetalCompatibilityKey: true] as CFDictionary, &made)
            guard let picture = made else { return }
            CVPixelBufferLockBaseAddress(picture, [])
            let space = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
            let pen = CGContext(data: CVPixelBufferGetBaseAddress(picture), width: image.width, height: image.height, bitsPerComponent: 8,
                                bytesPerRow: CVPixelBufferGetBytesPerRow(picture), space: space,
                                bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
            pen?.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
            #if DEBUG
            if let base = CVPixelBufferGetBaseAddress(picture) {
                let dot = base.assumingMemoryBound(to: UInt8.self) + (image.height / 2) * CVPixelBufferGetBytesPerRow(picture) + (image.width / 2) * 4
                print("TEST slide arrived \(image.width)x\(image.height), middle \(dot[2]) \(dot[1]) \(dot[0]), filming \(self.writer != nil)")
                fflush(stdout)
            }
            #endif
            CVPixelBufferUnlockBaseAddress(picture, [])
            self.slidePicture = picture
        }
    }

    func shut() {
        queue.async {
            self.slidePicture = nil
            self.run += 1
            self.finish()
            self.close()
            self.say("closed")
        }
    }

    private struct Problem: Error { let text: String }

    private func start() throws {
        if layout.only.isEmpty { try startBoth() } else { try startOne() }
    }

    private static func camera(_ name: String) -> AVCaptureDevice? {
        let kinds: [String: AVCaptureDevice.DeviceType] = ["wide": .builtInUltraWideCamera, "tele": .builtInTelephotoCamera]
        return AVCaptureDevice.default(kinds[name] ?? .builtInWideAngleCamera, for: .video, position: name == "front" ? .front : .back)
    }

    /// The names of the cameras this iPhone has.
    private static let cameras: [String] = {
        #if DEBUG
        if ProcessInfo.processInfo.environment["SELFTEST"] != nil { return ["front", "back"] }
        #endif
        return ["front", "back", "wide", "tele"].filter { DualCamera.camera($0) != nil }
    }()

    private func startOne() throws {
        guard let device = Self.camera(layout.only) else { throw Problem(text: "This camera was not found.") }
        let session = AVCaptureSession()
        session.automaticallyConfiguresApplicationAudioSession = false
        session.automaticallyConfiguresCaptureDeviceForWideColor = false
        let input = try AVCaptureDeviceInput(device: device)
        let output = pictureOutput()
        session.beginConfiguration()
        guard session.canAddInput(input), session.canAddOutput(output) else {
            session.commitConfiguration()
            throw Problem(text: "The camera cannot be used now. Close other apps that use it and try again.")
        }
        session.addInput(input)
        session.addOutput(output)
        most = session.canSetSessionPreset(.hd4K3840x2160) ? 3840 : 1920
        use(layout) // smaller, if this camera cannot do what was asked
        let preset = layout.long > 1920 ? AVCaptureSession.Preset.hd4K3840x2160 : .hd1920x1080
        session.sessionPreset = session.canSetSessionPreset(preset) ? preset : .high
        session.commitConfiguration()
        pace(device, slow: false)
        devices = [input]
        self.session = session
        if layout.only == "front" { frontOutput = output } else { backOutput = output }
        turn()
        watch(session)
        session.startRunning()
        guard session.isRunning else { throw Problem(text: "The camera did not start. Close other apps that use it and try again.") }
    }

    private func pictureOutput() -> AVCaptureVideoDataOutput {
        let output = AVCaptureVideoDataOutput()
        output.alwaysDiscardsLateVideoFrames = true
        output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]
        output.setSampleBufferDelegate(self, queue: queue)
        return output
    }

    private func startBoth() throws {
        guard AVCaptureMultiCamSession.isMultiCamSupported else {
            throw Problem(text: "This iPhone cannot use both cameras at once.")
        }
        let session = AVCaptureMultiCamSession()
        // The sound comes from Microphone, which knows how to hold on to the chosen one.
        session.automaticallyConfiguresApplicationAudioSession = false
        session.automaticallyConfiguresCaptureDeviceForWideColor = false
        session.beginConfiguration()
        let front = try add(.front, to: session)
        let back = try add(.back, to: session)
        session.commitConfiguration()
        // Promising never to film faster than 30 pictures a second costs the iPhone less.
        if session.hardwareCost > 1 {
            session.beginConfiguration()
            for input in devices { input.videoMinFrameDurationOverride = CMTime(value: 1, timescale: 30) }
            session.commitConfiguration()
        }
        // Still too much work for this iPhone: smaller pictures until it fits.
        for width in [Int32(1280), 960, 640] where session.hardwareCost > 1 || session.systemPressureCost > 1 {
            session.beginConfiguration()
            // The smaller picture of the two goes first.
            try setFormat(front.device, most: width)
            if session.hardwareCost > 1 || width < 1280 { try setFormat(back.device, most: width) }
            session.commitConfiguration()
        }
        if session.hardwareCost > 1 { throw Problem(text: "This iPhone cannot use both cameras at once.") }
        self.session = session
        frontOutput = front.output
        backOutput = back.output
        turn()
        watch(session)
        session.startRunning()
        guard session.isRunning else { throw Problem(text: "The two cameras did not start. Close other apps that use the camera and try again.") }
    }

    private func add(_ position: AVCaptureDevice.Position, to session: AVCaptureMultiCamSession) throws -> (device: AVCaptureDevice, output: AVCaptureVideoDataOutput) {
        let name = position == .front ? "front" : "back"
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position) else {
            throw Problem(text: "No \(name) camera was found.")
        }
        let input = try AVCaptureDeviceInput(device: device)
        guard session.canAddInput(input) else { throw Problem(text: "The \(name) camera cannot be used now.") }
        session.addInputWithNoConnections(input)
        devices.append(input)
        try setFormat(device, most: 1920)
        let output = pictureOutput()
        guard session.canAddOutput(output),
              let port = input.ports(for: .video, sourceDeviceType: device.deviceType, sourceDevicePosition: position).first else {
            throw Problem(text: "The \(name) camera cannot be used now.")
        }
        session.addOutputWithNoConnections(output)
        let connection = AVCaptureConnection(inputPorts: [port], output: output)
        guard session.canAddConnection(connection) else { throw Problem(text: "The \(name) camera cannot be used now.") }
        session.addConnection(connection)
        return (device, output)
    }

    /// The largest 16:9 picture up to this width that both cameras can give together.
    private func setFormat(_ device: AVCaptureDevice, most: Int32) throws {
        func size(_ f: AVCaptureDevice.Format) -> CMVideoDimensions { CMVideoFormatDescriptionGetDimensions(f.formatDescription) }
        let wide = device.formats.filter { f in
            let s = size(f)
            return f.isMultiCamSupported && s.width <= most && s.width * 9 == s.height * 16
                && f.videoSupportedFrameRateRanges.contains { $0.minFrameRate <= 30 && $0.maxFrameRate >= 30 }
        }
        let usual = wide.filter { CMFormatDescriptionGetMediaSubType($0.formatDescription) == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange }
        let fit = usual.isEmpty ? wide : usual
        // Of equal sizes, the binned one costs less and is better in the dark.
        guard let best = fit.max(by: { (size($0).width, $0.isVideoBinned ? 1 : 0) < (size($1).width, $1.isVideoBinned ? 1 : 0) }) else { return }
        try device.lockForConfiguration()
        device.activeFormat = best
        device.activeVideoMinFrameDuration = CMTime(value: 1, timescale: 30)
        device.activeVideoMaxFrameDuration = CMTime(value: 1, timescale: 30)
        device.unlockForConfiguration()
    }

    private func turn() {
        for output in [frontOutput, backOutput] {
            guard let connection = output?.connection(with: .video) else { continue }
            if connection.isVideoOrientationSupported { connection.videoOrientation = layout.orientation }
            if connection.isVideoMirroringSupported {
                connection.automaticallyAdjustsVideoMirroring = false
                connection.isVideoMirrored = false // text on a shirt stays readable
            }
        }
    }

    private func watch(_ session: AVCaptureSession) {
        let current = run
        func on(_ name: Notification.Name, _ work: @escaping (Notification) -> Void) {
            observers.append(NotificationCenter.default.addObserver(forName: name, object: session, queue: nil) { [weak self] note in
                self?.queue.async { if self?.run == current { work(note) } }
            })
        }
        on(.AVCaptureSessionWasInterrupted) { [weak self] _ in
            // Another app, or this one in the background: keep what has been filmed.
            self?.finish()
        }
        // Back in the app: the time away was not a picture that stands still.
        observers.append(NotificationCenter.default.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: nil) { [weak self] _ in
            self?.queue.async { self?.arrivedAt = ProcessInfo.processInfo.systemUptime }
        })
        // Filming makes an iPhone hot. Fewer pictures keep it going; without this
        // iOS switches the cameras off in the end.
        pressure = devices.map { input in
            input.device.observe(\.systemPressureState, options: [.initial, .new]) { [weak self] device, _ in
                let level = device.systemPressureState.level
                self?.queue.async { if self?.run == current { self?.pace(device, slow: level == .serious || level == .critical || level == .shutdown) } }
            }
        }
        on(.AVCaptureSessionRuntimeError) { [weak self] note in
            guard let self = self else { return }
            self.finish()
            let error = note.userInfo?[AVCaptureSessionErrorKey] as? AVError
            if error?.code == .mediaServicesWereReset { self.session?.startRunning(); return }
            self.close()
            self.say("failed", ["why": "The camera stopped. \(error?.localizedDescription ?? "")"])
        }
    }

    private func pace(_ device: AVCaptureDevice, slow: Bool) {
        let wanted: Int32 = slow ? 20 : 30
        let each = CMTime(value: 1, timescale: wanted), rate = Double(wanted)
        guard device.activeVideoMaxFrameDuration != each || device.activeVideoMinFrameDuration != each,
              device.activeFormat.videoSupportedFrameRateRanges.contains(where: { $0.minFrameRate <= rate && $0.maxFrameRate >= rate }),
              (try? device.lockForConfiguration()) != nil else { return }
        // In this order the shortest time is never longer than the longest.
        if each > device.activeVideoMaxFrameDuration {
            device.activeVideoMaxFrameDuration = each
            device.activeVideoMinFrameDuration = each
        } else {
            device.activeVideoMinFrameDuration = each
            device.activeVideoMaxFrameDuration = each
        }
        device.unlockForConfiguration()
    }

    /// Looks once a second whether everything still runs.
    private func mind(_ current: Int, second: Int = 1, again: Bool = false) {
        queue.asyncAfter(deadline: .now() + 1) { [weak self] in
            guard let self = self, self.run == current else { return }
            var again = again
            if self.announced {
                if ProcessInfo.processInfo.systemUptime - self.arrivedAt > 3 {
                    if !self.still { self.still = true; self.say("still") }
                    if let session = self.session, !session.isRunning, !session.isInterrupted { session.startRunning() }
                }
            } else if second >= 6, !again, self.session != nil {
                // The browser part may have held on to the camera for too long: once more.
                again = true
                self.close()
                do { try self.start() } catch {
                    self.close()
                    self.say("failed", ["why": (error as? Problem)?.text ?? error.localizedDescription])
                    return
                }
            }
            if self.writer != nil, second % 5 == 0, Self.freeSpace < 150_000_000 {
                self.cut = "full"
                self.finish()
            }
            self.mind(current, second: second + 1, again: again)
        }
    }

    private static var freeSpace: Int64 {
        let facts = try? FileManager.default.attributesOfFileSystem(forPath: NSTemporaryDirectory())
        return (facts?[.systemFreeSize] as? NSNumber)?.int64Value ?? .max
    }

    private func close() {
        pressure = []
        devices = []
        observers.forEach { NotificationCenter.default.removeObserver($0) }
        observers = []
        frontOutput?.setSampleBufferDelegate(nil, queue: nil)
        backOutput?.setSampleBufferDelegate(nil, queue: nil)
        session?.stopRunning()
        session = nil
        frontOutput = nil
        backOutput = nil
        frontPicture = nil
        backPicture = nil
        lastBig = .invalid
        DispatchQueue.main.async { self.screen.clear() }
    }

    private func say(_ what: String, _ details: [String: Any] = [:]) {
        DispatchQueue.main.async { self.tell(what, details) }
    }

    // MARK: Joining the pictures

    private func use(_ wanted: Layout) {
        var wanted = wanted
        if !wanted.only.isEmpty, wanted.long > most {
            let k = most / wanted.long
            wanted.size = CGSize(width: (wanted.size.width * k).rounded(), height: (wanted.size.height * k).rounded())
        }
        // The size of a video cannot change while it is being recorded.
        if writer != nil {
            if wanted.size != layout.size || wanted.only != layout.only { return }
            wanted.orientation = layout.orientation
        }
        if wanted.size.width < 16 || wanted.size.height < 16 { wanted.size = layout.size }
        let turned = wanted.orientation != layout.orientation
        layout = wanted
        if turned {
            frontPicture = nil
            backPicture = nil
            turn()
        }
        // A mirror is what people expect of a front camera. The video itself is not mirrored.
        let mirrored = wanted.only == "front" && !wanted.slide
        DispatchQueue.main.async { self.screen.mirrored = mirrored }
        mask = nil
        frame = nil
        guard wanted.framed else { return }
        let small = wanted.frontIsSmall ? wanted.front : wanted.back
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = false
        let round = small.width * 0.09
        func draw(_ paint: @escaping () -> Void) -> CIImage? {
            let image = UIGraphicsImageRenderer(size: small.size, format: format).image { _ in paint() }
            return CIImage(image: image)?.transformed(by: place(small))
        }
        let inside = CGRect(origin: .zero, size: small.size)
        mask = draw {
            UIColor.white.setFill()
            UIBezierPath(roundedRect: inside, cornerRadius: round).fill()
        }
        frame = draw {
            UIColor.white.setStroke()
            let line = UIBezierPath(roundedRect: inside.insetBy(dx: 2, dy: 2), cornerRadius: round - 2)
            line.lineWidth = 4
            line.stroke()
        }
    }

    /// Core Image counts from the bottom left.
    private func flipped(_ r: CGRect) -> CGRect {
        CGRect(x: r.minX, y: layout.size.height - r.maxY, width: r.width, height: r.height)
    }
    private func place(_ r: CGRect) -> CGAffineTransform {
        let to = flipped(r)
        return CGAffineTransform(translationX: to.minX, y: to.minY)
    }

    /// Fills the place completely and cuts off what is too much at the sides.
    private func fit(_ picture: CVPixelBuffer, _ to: CGRect) -> CIImage {
        let image = CIImage(cvPixelBuffer: picture)
        let to = flipped(to), from = image.extent
        let scale = max(to.width / from.width, to.height / from.height)
        return image
            .transformed(by: CGAffineTransform(scaleX: scale, y: scale))
            .transformed(by: CGAffineTransform(translationX: to.midX - from.midX * scale, y: to.midY - from.midY * scale))
            .cropped(to: to)
    }

    private func arrived(front isFront: Bool, _ picture: CVPixelBuffer, at time: CMTime) {
        arrivedAt = ProcessInfo.processInfo.systemUptime
        if still { still = false; say("moving") }
        if isFront { frontPicture = picture } else { backPicture = picture }
        if layout.only.isEmpty {
            // The big picture sets the pace. If it ever stands still, the other one does.
            if isFront == layout.frontIsSmall {
                if lastBig.isValid, (time - lastBig).seconds < 0.2 { return }
            } else {
                lastBig = time
            }
            guard frontPicture != nil, backPicture != nil else { return }
        }
        #if DEBUG
        let since = ProcessInfo.processInfo.systemUptime
        defer { joining.append(ProcessInfo.processInfo.systemUptime - since) }
        #endif
        guard let joined = join() else { return }
        screen.show(joined, at: time)
        if !announced {
            announced = true
            say("ready", ["width": Int(layout.size.width), "height": Int(layout.size.height),
                          "only": layout.only, "most": Int(most), "cameras": Self.cameras])
        }
        write(joined, at: time)
    }

    private func join() -> CVPixelBuffer? {
        if pool == nil || poolSize != layout.size {
            poolSize = layout.size
            pool = nil
            CVPixelBufferPoolCreate(nil, nil, [
                kCVPixelBufferPixelFormatTypeKey: kCVPixelFormatType_32BGRA,
                kCVPixelBufferWidthKey: Int(poolSize.width),
                kCVPixelBufferHeightKey: Int(poolSize.height),
                kCVPixelBufferIOSurfacePropertiesKey: [:] as CFDictionary,
                kCVPixelBufferMetalCompatibilityKey: true
            ] as CFDictionary, &pool)
        }
        guard let pool = pool else { return nil }
        var made: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made)
        guard let joined = made else { return nil }
        CVBufferSetAttachment(joined, kCVImageBufferColorPrimariesKey, kCVImageBufferColorPrimaries_ITU_R_709_2, .shouldPropagate)
        CVBufferSetAttachment(joined, kCVImageBufferTransferFunctionKey, kCVImageBufferTransferFunction_ITU_R_709_2, .shouldPropagate)
        CVBufferSetAttachment(joined, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2, .shouldPropagate)

        let whole = CGRect(origin: .zero, size: layout.size)
        var all: CIImage
        if layout.only.isEmpty {
            guard let front = frontPicture, let back = backPicture else { return nil }
            let big = layout.frontIsSmall ? fit(back, layout.back) : fit(front, layout.front)
            var small = layout.frontIsSmall ? fit(front, layout.front) : fit(back, layout.back)
            if let mask = mask {
                small = small.applyingFilter("CIBlendWithAlphaMask", parameters: [
                    kCIInputBackgroundImageKey: big, kCIInputMaskImageKey: mask])
            }
            all = graded(small.composited(over: big), whole)
        } else {
            guard let picture = layout.only == "front" ? frontPicture : backPicture else { return nil }
            if layout.slide {
                // The look is for the person. A document keeps its own colours.
                let me = graded(fit(picture, layout.front), flipped(layout.front))
                let shown = slidePicture.map { fit($0, layout.back) } ?? CIImage(color: .black).cropped(to: flipped(layout.back))
                if let mask = mask {
                    let big = layout.frontIsSmall ? shown : me, small = layout.frontIsSmall ? me : shown
                    all = small.applyingFilter("CIBlendWithAlphaMask", parameters: [
                        kCIInputBackgroundImageKey: big, kCIInputMaskImageKey: mask]).composited(over: big)
                } else {
                    // Side by side the picture has to be on top: a look can paint beyond its place.
                    all = shown.composited(over: me)
                }
            } else {
                all = graded(fit(picture, whole), whole)
            }
        }
        if let frame = frame { all = frame.composited(over: all) }
        painter.render(all, to: joined, bounds: whole, colorSpace: nil)
        return joined
    }

    private func graded(_ image: CIImage, _ place: CGRect) -> CIImage {
        guard layout.look.contains(where: { $0 != 0 }), let looks = Self.looks else { return image }
        return looks.apply(extent: place, roiCallback: { _, part in part.insetBy(dx: -10, dy: -10) },
                           arguments: [image.clampedToExtent()] + layout.look.map { $0 as Any }) ?? image
    }

    /// The page's looks, from Looks.metal.
    private static let looks: CIKernel? = {
        guard let url = Bundle.main.url(forResource: "default", withExtension: "metallib"),
              let data = try? Data(contentsOf: url) else { return nil }
        return try? CIKernel(functionName: "look", fromMetalLibraryData: data)
    }()

    // MARK: Recording

    private var writer: AVAssetWriter?
    private var pictures: AVAssetWriterInput?
    private var adaptor: AVAssetWriterInputPixelBufferAdaptor?
    private var sound: AVAssetWriterInput?
    private var began = CMTime.invalid
    private var lastPicture = CMTime.invalid
    private var soundCount = 0 // samples in the file so far
    private var soundRate = 0.0
    private var heardRate = 48000.0
    private var soundFormat: CMAudioFormatDescription?
    private var hadSound = false
    private var cut = "" // why the recording was stopped without asking: full, battery
    private var batteryLow: NSObjectProtocol?
    private(set) var file: URL? // main thread: the last finished video

    func record() {
        queue.async {
            guard self.writer == nil else { return }
            self.cut = ""
            let large = self.layout.long > 1920
            guard Self.freeSpace > (large ? 900_000_000 : 300_000_000) else {
                self.say("recordFailed", ["why": "The iPhone's storage is full. Free some space and try again: a minute needs about \(large ? 300 : 100) MB."])
                return
            }
            let stamp = DateFormatter()
            stamp.locale = Locale(identifier: "en_US_POSIX")
            stamp.dateFormat = "yyyy-MM-dd-HHmmss"
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("\(self.layout.only.isEmpty ? "interview" : "video")-\(stamp.string(from: Date())).mp4")
            try? FileManager.default.removeItem(at: url)
            do {
                let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
                // No movieFragmentInterval: it would keep a video through a crash, but it breaks
                // recordings off (error -16341) when sound or pictures come late. See test/writer.swift.
                let width = Int(self.layout.size.width), height = Int(self.layout.size.height)
                var quality: [String: Any] = [AVVideoAverageBitRateKey: large ? 40_000_000 : 12_000_000, AVVideoMaxKeyFrameIntervalDurationKey: 1]
                // H.264 plays everywhere, but not every iPhone makes it in upright 4K.
                let codec: AVVideoCodecType = large && !Self.canMakeH264(width, height) ? .hevc : .h264
                if codec == .h264 { quality[AVVideoProfileLevelKey] = AVVideoProfileLevelH264HighAutoLevel }
                let pictures = AVAssetWriterInput(mediaType: .video, outputSettings: [
                    AVVideoCodecKey: codec, AVVideoWidthKey: width, AVVideoHeightKey: height,
                    AVVideoCompressionPropertiesKey: quality
                ])
                pictures.expectsMediaDataInRealTime = true
                #if DEBUG
                print("TEST film is made as \(codec.rawValue), \(width)x\(height)")
                #endif
                let sound = AVAssetWriterInput(mediaType: .audio, outputSettings: [
                    AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000,
                    AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 128_000
                ])
                sound.expectsMediaDataInRealTime = true
                guard writer.canAdd(pictures), writer.canAdd(sound) else { throw Problem(text: "The video could not be set up.") }
                writer.add(pictures)
                writer.add(sound)
                // Has to exist before writing starts, or iOS closes the app.
                let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: pictures, sourcePixelBufferAttributes: nil)
                guard writer.startWriting() else { throw writer.error ?? Problem(text: "Is the iPhone out of storage?") }
                self.adaptor = adaptor
                self.writer = writer
                self.pictures = pictures
                self.sound = sound
                self.began = .invalid
                self.lastPicture = .invalid
                self.soundCount = 0
                self.soundFormat = nil
                self.hadSound = false
            } catch {
                self.say("recordFailed", ["why": (error as? Problem)?.text ?? error.localizedDescription])
            }
        }
    }

    private static func canMakeH264(_ width: Int, _ height: Int) -> Bool {
        var made: VTCompressionSession?
        VTCompressionSessionCreate(allocator: nil, width: Int32(width), height: Int32(height), codecType: kCMVideoCodecType_H264,
                                   encoderSpecification: nil, imageBufferAttributes: nil, compressedDataAllocator: nil,
                                   outputCallback: nil, refcon: nil, compressionSessionOut: &made)
        guard let session = made else { return false }
        defer { VTCompressionSessionInvalidate(session) }
        return VTCompressionSessionPrepareToEncodeFrames(session) == noErr
    }

    func stop() { queue.async { self.finish() } }

    private func write(_ picture: CVPixelBuffer, at time: CMTime) {
        guard let writer = writer, let pictures = pictures, let adaptor = adaptor else { return }
        if writer.status == .failed {
            finish()
            return
        }
        if !began.isValid {
            writer.startSession(atSourceTime: time)
            began = time
            say("recording")
        }
        // No sound for a second: silence takes its place meanwhile.
        if prepareSound() {
            let behind = (time - soundEnd).seconds
            if behind > 1 { _ = addSilence(behind - 0.9) }
        }
        guard pictures.isReadyForMoreMediaData, !lastPicture.isValid || time > lastPicture else { return }
        if adaptor.append(picture, withPresentationTime: time) { lastPicture = time }
    }

    /// Sound from Microphone: one channel, with the moment its first sample was heard.
    func hear(_ samples: [Int16], rate: Double, at heard: CMTime) {
        queue.async {
            self.heardRate = rate
            guard self.writer?.status == .writing, self.began.isValid, !samples.isEmpty, self.prepareSound() else { return }
            let at = CMTimeConvertScale(heard, timescale: 1_000_000_000, method: .default)
            // The clock trembles a little; follow on exactly unless something is really missing.
            let gap = (at - self.soundEnd).seconds
            if gap < -0.06 || (self.soundCount == 0 && gap < 0) { return }
            if gap > 0.06 || self.soundCount == 0 {
                guard self.addSilence(gap) else { return }
            }
            // Another microphone in the middle of a recording can come with another rate.
            if self.addSound(rate == self.soundRate ? samples : Self.convert(samples, from: rate, to: self.soundRate)) { self.hadSound = true }
        }
    }

    /// The sound in the file has no holes, so that lips and voice cannot drift apart:
    /// where nothing was heard, there is silence.
    private var soundEnd: CMTime {
        began + CMTime(seconds: soundRate > 0 ? Double(soundCount) / soundRate : 0, preferredTimescale: 1_000_000_000)
    }

    private func prepareSound() -> Bool {
        if soundFormat != nil { return true }
        soundRate = heardRate
        var kind = AudioStreamBasicDescription(
            mSampleRate: soundRate, mFormatID: kAudioFormatLinearPCM,
            mFormatFlags: kAudioFormatFlagIsSignedInteger | kAudioFormatFlagIsPacked,
            mBytesPerPacket: 2, mFramesPerPacket: 1, mBytesPerFrame: 2, mChannelsPerFrame: 1, mBitsPerChannel: 16, mReserved: 0)
        CMAudioFormatDescriptionCreate(allocator: nil, asbd: &kind, layoutSize: 0, layout: nil, magicCookieSize: 0,
                                       magicCookie: nil, extensions: nil, formatDescriptionOut: &soundFormat)
        return soundFormat != nil
    }

    private func addSilence(_ seconds: Double) -> Bool {
        var missing = Int(seconds * soundRate)
        while missing > 0 {
            let count = min(missing, 4800)
            guard addSound([Int16](repeating: 0, count: count)) else { return false }
            missing -= count
        }
        return true
    }

    private func addSound(_ samples: [Int16]) -> Bool {
        guard let sound = sound, let format = soundFormat, sound.isReadyForMoreMediaData, !samples.isEmpty else { return false }
        let bytes = samples.count * 2
        var block: CMBlockBuffer?
        CMBlockBufferCreateWithMemoryBlock(allocator: nil, memoryBlock: nil, blockLength: bytes, blockAllocator: nil,
                                           customBlockSource: nil, offsetToData: 0, dataLength: bytes, flags: 0, blockBufferOut: &block)
        guard let data = block, samples.withUnsafeBytes({
            CMBlockBufferReplaceDataBytes(with: $0.baseAddress!, blockBuffer: data, offsetIntoDestination: 0, dataLength: bytes)
        }) == kCMBlockBufferNoErr else { return false }
        var piece: CMSampleBuffer?
        CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: nil, dataBuffer: data, formatDescription: format,
                                                             sampleCount: samples.count, presentationTimeStamp: soundEnd,
                                                             packetDescriptions: nil, sampleBufferOut: &piece)
        guard let ready = piece, sound.append(ready) else { return false }
        soundCount += samples.count
        return true
    }

    private static func convert(_ samples: [Int16], from: Double, to: Double) -> [Int16] {
        let count = Int(Double(samples.count) * to / from), step = from / to
        return (0..<count).map { i -> Int16 in
            let place = Double(i) * step, k = min(Int(place), samples.count - 1)
            let a = Double(samples[k]), b = Double(samples[min(k + 1, samples.count - 1)])
            return Int16(a + (b - a) * (place - Double(k)))
        }
    }

    private func finish() {
        guard let writer = writer else { return }
        self.writer = nil
        let filmed = began.isValid && lastPicture.isValid && writer.status == .writing
        let heard = hadSound
        #if DEBUG
        print("TEST film ends: \(writer.status.rawValue) \(String(describing: writer.error)) free \(Self.freeSpace / 1_000_000) MB")
        #endif
        let note = cut
        cut = ""
        guard filmed else {
            // Broken off, but what was written until then can often still be played.
            let length = writer.status == .failed ? AVURLAsset(url: writer.outputURL).duration.seconds : 0
            if length > 1 {
                deliver(writer.outputURL, length, heard, "broken")
                return
            }
            writer.cancelWriting()
            say("recordFailed", ["why": writer.error?.localizedDescription ?? "Nothing was recorded. Please try again."])
            return
        }
        // Leaving the app must not cut the end of the video off.
        var task = UIBackgroundTaskIdentifier.invalid
        task = UIApplication.shared.beginBackgroundTask { UIApplication.shared.endBackgroundTask(task) }
        pictures?.markAsFinished()
        sound?.markAsFinished()
        let seconds = (lastPicture - began).seconds
        writer.finishWriting {
            self.queue.async {
                let length = writer.status == .completed ? seconds : AVURLAsset(url: writer.outputURL).duration.seconds
                if writer.status == .completed || length > 1 {
                    self.deliver(writer.outputURL, length, heard, writer.status == .completed ? note : "broken")
                } else {
                    self.say("recordFailed", ["why": writer.error?.localizedDescription ?? ""])
                }
                DispatchQueue.main.async { UIApplication.shared.endBackgroundTask(task) }
            }
        }
    }

    private func deliver(_ url: URL, _ seconds: Double, _ heard: Bool, _ note: String) {
        let size = layout.size
        #if DEBUG
        let times = joining.sorted()
        joining = []
        #endif
        DispatchQueue.global(qos: .userInitiated).async {
            let bytes = (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0
            let details: [String: Any] = ["seconds": seconds, "width": Int(size.width), "height": Int(size.height),
                                          "bytes": bytes, "sound": heard, "picture": Self.still(url), "note": note]
            #if DEBUG
            Self.examine(url, times)
            #endif
            DispatchQueue.main.async {
                self.discard()
                self.file = url
                self.tell("finished", details)
            }
        }
    }

    // MARK: Videos left over from a crash

    private static let savedKey = "savedInterview"
    static func remember(saved url: URL) { UserDefaults.standard.set(url.lastPathComponent, forKey: savedKey) }

    /// The newest video that was never saved, because the app was closed before.
    static func leftover() -> (url: URL, seconds: Double)? {
        let files = (try? FileManager.default.contentsOfDirectory(at: FileManager.default.temporaryDirectory, includingPropertiesForKeys: nil)) ?? []
        // The names end with the time: 2026-01-31-235959.mp4
        let films = files.filter { $0.lastPathComponent.hasPrefix("interview-") || $0.lastPathComponent.hasPrefix("video-") }
            .sorted { $0.lastPathComponent.suffix(21) > $1.lastPathComponent.suffix(21) }
        for film in films {
            if film.lastPathComponent == UserDefaults.standard.string(forKey: savedKey) {
                try? FileManager.default.removeItem(at: film)
                continue
            }
            let seconds = AVURLAsset(url: film).duration.seconds
            if seconds > 1 { return (film, seconds) }
        }
        return nil
    }

    /// A small still from the video, for the page to show.
    private static func still(_ url: URL) -> String {
        let maker = AVAssetImageGenerator(asset: AVURLAsset(url: url))
        maker.maximumSize = CGSize(width: 720, height: 720)
        guard let image = try? maker.copyCGImage(at: .zero, actualTime: nil),
              let data = UIImage(cgImage: image).jpegData(compressionQuality: 0.7) else { return "" }
        return "data:image/jpeg;base64," + data.base64EncodedString()
    }

    func discard() {
        if let file = file { try? FileManager.default.removeItem(at: file) }
        file = nil
    }

    // MARK: Watching

    /// Plays the video through the iPhone's own speaker, also with a microphone's
    /// receiver plugged in, which would otherwise swallow the sound.
    func watch(from host: UIViewController, at seconds: Double, done: @escaping () -> Void) {
        guard let file = file else { done(); return }
        // iOS can take its time over sound, and the screen must not stand still meanwhile.
        DispatchQueue.global(qos: .userInitiated).async {
            let audio = AVAudioSession.sharedInstance()
            try? audio.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
            try? audio.setActive(true)
            let wired: Set<AVAudioSession.Port> = [.headphones, .bluetoothA2DP, .airPlay]
            if !audio.currentRoute.outputs.contains(where: { wired.contains($0.portType) }) {
                try? audio.overrideOutputAudioPort(.speaker)
            }
            DispatchQueue.main.async {
                let player = Player()
                player.player = AVPlayer(url: file)
                player.closed = done // opening the microphone also ends the speaker's turn
                if seconds > 0 { player.player?.seek(to: CMTime(seconds: seconds, preferredTimescale: 600)) }
                host.present(player, animated: true) { player.player?.play() }
                player.lookAfter() // from now on: it can be closed before it is fully open
            }
        }
    }

    private final class Player: AVPlayerViewController {
        var closed: () -> Void = {}
        override func viewDidDisappear(_ animated: Bool) {
            super.viewDidDisappear(animated)
            if isBeingDismissed || presentingViewController == nil { end() }
        }
        /// The microphone waits for the end, so do not rely on being told about it.
        func lookAfter() {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [self] in
                if presentingViewController == nil { end() } else { lookAfter() }
            }
        }
        private func end() {
            player?.pause()
            let closed = self.closed
            self.closed = {}
            closed()
        }
    }

    // MARK: For the automatic test only

    #if DEBUG
    /// The simulator has no cameras: a blue picture for the front and a red one for the back.
    private func pretend(_ current: Int) {
        func plain(_ blue: UInt8, _ green: UInt8, _ red: UInt8) -> CVPixelBuffer? {
            var made: CVPixelBuffer?
            CVPixelBufferCreate(nil, 1080, 1920, kCVPixelFormatType_32BGRA, [kCVPixelBufferIOSurfacePropertiesKey: [:], kCVPixelBufferMetalCompatibilityKey: true] as CFDictionary, &made)
            guard let picture = made else { return nil }
            CVPixelBufferLockBaseAddress(picture, [])
            let row = CVPixelBufferGetBytesPerRow(picture), base = CVPixelBufferGetBaseAddress(picture)!.assumingMemoryBound(to: UInt8.self)
            for y in 0..<1920 { for x in 0..<1080 { let p = base + y * row + x * 4; p[0] = blue; p[1] = green; p[2] = red; p[3] = 255 } }
            CVPixelBufferUnlockBaseAddress(picture, [])
            return picture
        }
        guard let front = plain(220, 40, 30), let back = plain(30, 40, 200) else { return }
        func tick() {
            guard run == current else { return }
            if hold { queue.asyncAfter(deadline: .now() + 0.1, execute: tick); return }
            let now = CMClockGetTime(CMClockGetHostTimeClock())
            if layout.only.isEmpty || layout.only == "front" { arrived(front: true, front, at: now) }
            if layout.only != "front" { arrived(front: false, back, at: now) }
            queue.asyncAfter(deadline: .now() + 1.0 / 30, execute: tick)
        }
        tick()
    }

    /// As if the app had been closed before the last video was saved.
    func leaveBehind() {
        guard let url = file else { return }
        let copy = url.deletingLastPathComponent().appendingPathComponent("interview-2000-01-01-000000.mp4")
        try? FileManager.default.removeItem(at: copy)
        try? FileManager.default.copyItem(at: url, to: copy)
    }

    /// Reads the finished file back: where is which camera, and is the sound whole?
    private static func examine(_ url: URL, _ times: [Double]) {
        let asset = AVURLAsset(url: url)
        let maker = AVAssetImageGenerator(asset: asset)
        maker.requestedTimeToleranceBefore = .zero
        maker.requestedTimeToleranceAfter = CMTime(value: 1, timescale: 10)
        func look(_ seconds: Double) -> String {
            guard let image = try? maker.copyCGImage(at: CMTime(seconds: seconds, preferredTimescale: 600), actualTime: nil) else { return "no picture" }
            var dots = [UInt8](repeating: 0, count: 12 * 12 * 4)
            let space = CGColorSpaceCreateDeviceRGB()
            dots.withUnsafeMutableBytes { raw in
                CGContext(data: raw.baseAddress, width: 12, height: 12, bitsPerComponent: 8, bytesPerRow: 48, space: space,
                          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)?.draw(image, in: CGRect(x: 0, y: 0, width: 12, height: 12))
            }
            var map = "", colours: [String: String] = [:]
            for y in 0..<12 {
                if y > 0 { map += "/" }
                for x in 0..<12 {
                    let at: Int = (y * 12 + x) * 4
                    let red: UInt8 = dots[at], blue: UInt8 = dots[at + 2]
                    let who = red > blue ? "b" : "F"
                    map += who
                    colours[who] = "\(red) \(dots[at + 1]) \(blue)"
                }
            }
            return "\(map) front \(colours["F"] ?? "-") back \(colours["b"] ?? "-")"
        }
        let long = asset.duration.seconds
        var good = 0, parts = 0, gaps: [String] = [], quiet = 0
        if let track = asset.tracks(withMediaType: .audio).first, let reader = try? AVAssetReader(asset: asset) {
            let output = AVAssetReaderTrackOutput(track: track, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16,
                AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false])
            reader.add(output)
            reader.startReading()
            var all: [Int16] = []
            while let piece = output.copyNextSampleBuffer(), let block = CMSampleBufferGetDataBuffer(piece) {
                var some = [Int16](repeating: 0, count: CMBlockBufferGetDataLength(block) / 2)
                _ = some.withUnsafeMutableBytes { CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: $0.count, destination: $0.baseAddress!) }
                all += some
            }
            let step = 2400
            for at in stride(from: 0, to: all.count - step, by: step) {
                parts += 1
                var loud: Double = 0
                for value in all[at..<(at + step)] { loud += Double(value) * Double(value) }
                if sqrt(loud / Double(step)) > 1500 { // the app evens out the volume
                    good += 1
                    quiet = 0
                } else {
                    let here = String(format: "%.2f", Double(at) / 48000)
                    if quiet == 0 { gaps.append(here + "-" + here) } else { gaps[gaps.count - 1] = gaps[gaps.count - 1].components(separatedBy: "-")[0] + "-" + here }
                    quiet += 1
                }
            }
        }
        let size = asset.tracks(withMediaType: .video).first?.naturalSize ?? .zero
        let frames = asset.tracks(withMediaType: .video).first?.nominalFrameRate ?? 0
        print("TEST film \(Int(size.width))x\(Int(size.height)) \(String(format: "%.2f", long)) s, \(frames) pictures/s, sound \(good) of \(parts) parts, gaps \(gaps.prefix(8).joined(separator: " "))")
        if let slowest = times.last { print(String(format: "TEST film joining took %.0f ms, at most %.0f ms", times[times.count / 2] * 1000, slowest * 1000)) }
        print("TEST film looks \(looks == nil ? "missing" : "there")")
        print("TEST film start \(look(0.5))")
        print("TEST film end \(look(max(0, long - 0.5)))")
        fflush(stdout)
    }
    #endif
}

extension DualCamera: AVCaptureVideoDataOutputSampleBufferDelegate {
    func captureOutput(_ output: AVCaptureOutput, didOutput piece: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let picture = CMSampleBufferGetImageBuffer(piece), let clock = session?.synchronizationClockForPictures else { return }
        // The same clock as the sound, or lips and voice drift apart.
        let time = CMSyncConvertTime(CMSampleBufferGetPresentationTimeStamp(piece), from: clock, to: CMClockGetHostTimeClock())
        arrived(front: output === frontOutput, picture, at: time)
    }
}

private extension AVCaptureSession {
    var synchronizationClockForPictures: CMClock? {
        if #available(iOS 15.4, *) { return synchronizationClock }
        return masterClock
    }
}

/// Draws finished pictures straight from the graphics chip, filling the screen.
final class PictureView: UIView {
    override class var layerClass: AnyClass { AVSampleBufferDisplayLayer.self }
    private var pictures: AVSampleBufferDisplayLayer { layer as! AVSampleBufferDisplayLayer }
    private lazy var target: AVSampleBufferDisplayLayer = pictures

    var mirrored = false {
        didSet { if mirrored != oldValue { transform = mirrored ? CGAffineTransform(scaleX: -1, y: 1) : .identity } }
    }

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .black
        target.videoGravity = .resizeAspectFill
        isUserInteractionEnabled = false
    }
    required init?(coder: NSCoder) { nil }

    func show(_ picture: CVPixelBuffer, at time: CMTime) {
        var format: CMVideoFormatDescription?
        CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: picture, formatDescriptionOut: &format)
        guard let kind = format else { return }
        var timing = CMSampleTimingInfo(duration: .invalid, presentationTimeStamp: time, decodeTimeStamp: .invalid)
        var piece: CMSampleBuffer?
        CMSampleBufferCreateReadyWithImageBuffer(allocator: nil, imageBuffer: picture, formatDescription: kind, sampleTiming: &timing, sampleBufferOut: &piece)
        guard let ready = piece else { return }
        if let notes = CMSampleBufferGetSampleAttachmentsArray(ready, createIfNecessary: true), CFArrayGetCount(notes) > 0 {
            let first = unsafeBitCast(CFArrayGetValueAtIndex(notes, 0), to: CFMutableDictionary.self)
            CFDictionarySetValue(first, Unmanaged.passUnretained(kCMSampleAttachmentKey_DisplayImmediately).toOpaque(),
                                 Unmanaged.passUnretained(kCFBooleanTrue).toOpaque())
        }
        if target.status == .failed || target.requiresFlushToResumeDecoding { target.flush() }
        if target.isReadyForMoreMediaData { target.enqueue(ready) }
    }

    func clear() { target.flushAndRemoveImage() }
}
