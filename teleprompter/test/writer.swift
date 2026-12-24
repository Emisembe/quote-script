// Runs on a Mac, without a simulator: which ways of writing a video survive sound that
// comes late or stays away? The rules in DualCamera.swift follow what this prints.
import AVFoundation

struct Way { let fragment: Double, lag: Double, drop: Bool, fillAfter: Double, realTime: Bool }
var ways: [Way] = []
for fragment in [0.0, 5.0, 10.0] {
    for lag in [0.1, 0.6, 1.5, 3.0] { ways.append(Way(fragment: fragment, lag: lag, drop: false, fillAfter: 1, realTime: true)) }
    for fill in [0.4, 1.0, 99] { ways.append(Way(fragment: fragment, lag: 0.1, drop: true, fillAfter: fill, realTime: true)) }
    ways.append(Way(fragment: fragment, lag: 0.1, drop: true, fillAfter: 1, realTime: false))
    ways.append(Way(fragment: fragment, lag: 1.5, drop: false, fillAfter: 1, realTime: false))
}

func run(_ way: Way, _ number: Int) -> String {
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("lab-\(number).mp4")
    try? FileManager.default.removeItem(at: url)
    let writer = try! AVAssetWriter(outputURL: url, fileType: .mp4)
    if way.fragment > 0 { writer.movieFragmentInterval = CMTime(seconds: way.fragment, preferredTimescale: 600) }
    let pictures = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: 320, AVVideoHeightKey: 240])
    let sound = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 128_000])
    pictures.expectsMediaDataInRealTime = way.realTime
    sound.expectsMediaDataInRealTime = way.realTime
    writer.add(pictures); writer.add(sound)
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: pictures, sourcePixelBufferAttributes: nil)
    writer.startWriting()
    let began = CMClockGetTime(CMClockGetHostTimeClock())
    writer.startSession(atSourceTime: began)
    var buffer: CVPixelBuffer?
    CVPixelBufferCreate(nil, 320, 240, kCVPixelFormatType_32BGRA, [kCVPixelBufferIOSurfacePropertiesKey: [:]] as CFDictionary, &buffer)
    var kind = AudioStreamBasicDescription(mSampleRate: 48000, mFormatID: kAudioFormatLinearPCM, mFormatFlags: kAudioFormatFlagIsSignedInteger | kAudioFormatFlagIsPacked,
                                           mBytesPerPacket: 2, mFramesPerPacket: 1, mBytesPerFrame: 2, mChannelsPerFrame: 1, mBitsPerChannel: 16, mReserved: 0)
    var format: CMAudioFormatDescription?
    CMAudioFormatDescriptionCreate(allocator: nil, asbd: &kind, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil, formatDescriptionOut: &format)
    var count = 0, soundLate = 0, picturesLate = 0
    func add(_ n: Int, _ loud: Bool) -> Bool {
        guard sound.isReadyForMoreMediaData else { soundLate += 1; return false }
        let samples = (0..<n).map { Int16(loud ? sin(Double(count + $0) * 2 * .pi * 440 / 48000) * 12000 : 0) }
        var block: CMBlockBuffer?
        CMBlockBufferCreateWithMemoryBlock(allocator: nil, memoryBlock: nil, blockLength: n * 2, blockAllocator: nil, customBlockSource: nil, offsetToData: 0, dataLength: n * 2, flags: 0, blockBufferOut: &block)
        _ = samples.withUnsafeBytes { CMBlockBufferReplaceDataBytes(with: $0.baseAddress!, blockBuffer: block!, offsetIntoDestination: 0, dataLength: n * 2) }
        var piece: CMSampleBuffer?
        let at = began + CMTime(value: Int64(count), timescale: 48000)
        CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: nil, dataBuffer: block!, formatDescription: format!, sampleCount: n, presentationTimeStamp: at, packetDescriptions: nil, sampleBufferOut: &piece)
        guard sound.append(piece!) else { return false }
        count += n
        return true
    }
    var broke = ""
    for i in 0..<(14 * 30) {
        let t = Double(i) / 30
        let wait = t - (CMClockGetTime(CMClockGetHostTimeClock()) - began).seconds
        if wait > 0 { Thread.sleep(forTimeInterval: wait) }
        if writer.status == .failed {
            let e = writer.error! as NSError
            broke = String(format: "FAILED at %.1f s: ", t) + "\(e.code) \((e.userInfo[NSUnderlyingErrorKey] as? NSError)?.code ?? 0) \(e.localizedDescription)"
            break
        }
        if pictures.isReadyForMoreMediaData { adaptor.append(buffer!, withPresentationTime: began + CMTime(value: Int64(i), timescale: 30)) } else { picturesLate += 1 }
        let silent = way.drop && t > 4.9 && t < 9
        while !silent, Double(count) / 48000 + 0.1 + way.lag <= t { if !add(4800, true) { break } }
        if silent, t - Double(count) / 48000 > way.fillAfter { _ = add(Int((t - Double(count) / 48000 - way.fillAfter + 0.1) * 48000), false) }
    }
    if broke.isEmpty {
        let done = DispatchSemaphore(value: 0)
        pictures.markAsFinished(); sound.markAsFinished()
        writer.finishWriting { done.signal() }
        done.wait()
        broke = writer.status == .completed ? "ok" : "FAILED at the end \(String(describing: writer.error))"
    }
    let asset = AVURLAsset(url: url)
    let lengths = asset.tracks.map { "\($0.mediaType.rawValue) \(String(format: "%.1f", $0.timeRange.duration.seconds))" }.joined(separator: ", ")
    return "fragment \(way.fragment) lag \(way.lag) drop \(way.drop) fill \(way.fillAfter) realtime \(way.realTime): \(broke); \(lengths); not ready: pictures \(picturesLate), sound \(soundLate)"
}

// One way for each start, so that one that hangs does not hold up the others.
let number = Int(CommandLine.arguments.dropFirst().first ?? "0") ?? 0
if number < ways.count {
    let way = ways[number]
    DispatchQueue.global().asyncAfter(deadline: .now() + 40) {
        print("LAB \(number) \(way): HANGS")
        exit(1)
    }
    print("LAB \(number)", run(way, number))
}
