import Cocoa
import Darwin
import WebKit

private let cursorLock = NSLock()
private var globalCursorHidden = false

private func hideCursorSafely() -> Bool {
  cursorLock.lock()
  defer { cursorLock.unlock() }
  if globalCursorHidden { return true }
  let ok = CGDisplayHideCursor(0) == .success
  if ok { globalCursorHidden = true }
  return ok
}

private func showCursorSafely() {
  cursorLock.lock()
  defer { cursorLock.unlock() }
  if globalCursorHidden {
    CGDisplayShowCursor(0)
    globalCursorHidden = false
  }
}

private func isCursorHidden() -> Bool {
  cursorLock.lock()
  defer { cursorLock.unlock() }
  return globalCursorHidden
}

private func currentArch() -> String {
  #if arch(arm64)
    return "arm64"
  #elseif arch(x86_64)
    return "x86_64"
  #else
    return "unknown"
  #endif
}

private struct PetSpec {
  let id: String
  let label: String
  let bubble: String
}

private let petCatalog: [PetSpec] = [
  PetSpec(id: "black", label: "黑猫", bubble: "MEOW!"),
  PetSpec(id: "orange", label: "橘猫", bubble: "MEOW!"),
  PetSpec(id: "dog", label: "棕小狗", bubble: "WOOF!"),
  PetSpec(id: "pug", label: "巴哥犬", bubble: "ARF!"),
  PetSpec(id: "dachshund", label: "腊肠犬", bubble: "WOOF!"),
  PetSpec(id: "hamster", label: "金丝熊仓鼠", bubble: "SQUEAK!"),
  PetSpec(id: "rabbit", label: "灰兔子", bubble: "THUMP!"),
  PetSpec(id: "cola", label: "美短·可乐", bubble: "MEOW!"),
  PetSpec(id: "yuanbao", label: "英短·元宝", bubble: "MEOW!"),
  PetSpec(id: "wubai", label: "银渐层·五百", bubble: "MEOW!"),
]

private let validCoats = Set(petCatalog.map { $0.id })

enum CompanionMode: String {
  case work
  case play
  case paused
}

// A background menu bar app otherwise gets success even while the arrow stays visible.
func enableBackgroundCursor() -> Bool {
  let handle = dlopen(nil, 0)
  guard let get = dlsym(handle, "CGSMainConnectionID"),
    let set = dlsym(handle, "CGSSetConnectionProperty")
  else { return false }
  let id = unsafeBitCast(get, to: (@convention(c) () -> Int32).self)()
  let property = unsafeBitCast(
    set, to: (@convention(c) (Int32, Int32, CFString, CFTypeRef) -> Int32).self)
  return property(id, id, "SetsCursorInBackground" as CFString, kCFBooleanTrue) == 0
}

// Inspect only the sender of mouse input. A running remote application by
// itself is not evidence that a person is controlling this Mac.
struct RemoteInput {
  private var lastPID: pid_t = -1
  private var lastName = ""
  private var remoteSender = false
  private(set) var awaitingInput = true
  private var lastRemote = -Double.infinity
  private var uuOverlay = false
  private(set) var active = false

  static func isRemote(_ name: String) -> Bool {
    let source = name.lowercased()
    let names = [
      "uuremoteserver", "uuremoteservice", "uuremote", "sunlogin", "rustdesk",
      "todesk", "teamviewer", "anydesk", "screensharingd", "screensharingagent",
      "ardagent", "remoting_host", "parsecd", "splashtop", "srserver", "jumpdesktopconnect",
    ]
    return names.contains { source.hasPrefix($0) }
  }

  mutating func inspect(_ event: NSEvent) {
    guard let cg = event.cgEvent else { return }
    let pid = pid_t(truncatingIfNeeded: cg.getIntegerValueField(.eventSourceUnixProcessID))
    if lastPID != pid {
      lastPID = pid
      lastName = ""
      if pid > 0 {
        var buffer = [CChar](repeating: 0, count: 1024)
        let count = proc_name(pid, &buffer, UInt32(buffer.count))
        if count > 0 {
          lastName = String(cString: buffer)
        } else {
          lastName =
            NSRunningApplication(processIdentifier: pid)?.executableURL?.lastPathComponent ?? ""
        }
      }
      remoteSender = pid > 0 && Self.isRemote(lastName)
    }
    let hardware =
      !remoteSender && (active || awaitingInput)
      && (pid == 0 || lastName == "WindowServer"
        || CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: .mouseMoved) < 0.1)
      && (event.type == .mouseMoved || event.type == .leftMouseDragged)
      && (event.deltaX != 0 || event.deltaY != 0)
    input(remote: remoteSender, local: hardware, now: event.timestamp)
  }

  mutating func input(remote: Bool, local: Bool, now: TimeInterval) {
    if remote || local { awaitingInput = false }
    if remote {
      active = true
      lastRemote = now
    } else if local && now - lastRemote > 0.5 {
      active = false
    }
  }

  mutating func checkUU() {
    guard
      let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], 0)
        as? [[String: Any]]
    else { return }
    let present = windows.contains { w in
      guard w[kCGWindowOwnerName as String] as? String == "UURemoteServer",
        let level = w[kCGWindowLayer as String] as? Int,
        level >= Int(CGWindowLevelForKey(.cursorWindow)),
        let bounds = w[kCGWindowBounds as String] as? [String: CGFloat],
        let width = bounds["Width"], let height = bounds["Height"]
      else { return false }
      return NSScreen.screens.contains {
        width >= $0.frame.width - 1 && height >= $0.frame.height - 1
      }
    }
    if present && !uuOverlay { active = true }
    uuOverlay = present
  }
}

final class NonActivatingPanel: NSPanel {
  override var canBecomeKey: Bool { false }
  override var canBecomeMain: Bool { false }
}

func overlay(_ rect: NSRect, level: Int) -> NonActivatingPanel {
  let panel = NonActivatingPanel(
    contentRect: rect, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered,
    defer: false)
  panel.backgroundColor = .clear
  panel.isOpaque = false
  panel.hasShadow = false
  panel.hidesOnDeactivate = false
  panel.ignoresMouseEvents = true
  panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
  panel.level = .init(rawValue: Int(CGWindowLevelForKey(.cursorWindow)) + level)
  panel.animationBehavior = .none
  return panel
}

final class Laser: NSView {
  override func draw(_ dirtyRect: NSRect) {
    let red = NSColor(srgbRed: 1, green: 0.045, blue: 0.08, alpha: 1)
    NSGradient(starting: red.withAlphaComponent(0.8), ending: red.withAlphaComponent(0))!
      .draw(in: NSBezierPath(ovalIn: bounds), relativeCenterPosition: .zero)
    NSColor.white.setFill()
    NSBezierPath(ovalIn: bounds.insetBy(dx: 7, dy: 7)).fill()
    red.setFill()
    NSBezierPath(ovalIn: bounds.insetBy(dx: 8.5, dy: 8.5)).fill()
    NSColor.white.withAlphaComponent(0.85).setFill()
    NSBezierPath(ovalIn: bounds.insetBy(dx: 11, dy: 11)).fill()
  }
}

final class CatInteractionView: NSView {
  weak var owner: App?
  private var downScreenPoint: NSPoint?
  private var didDrag = false

  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

  private func screenPoint(for event: NSEvent) -> NSPoint {
    if owner?.headlessMode == true, let win = event.window ?? window {
      return win.convertPoint(toScreen: event.locationInWindow)
    }
    return NSEvent.mouseLocation
  }

  override func hitTest(_ point: NSPoint) -> NSView? {
    guard let owner, owner.mode == .work else { return nil }
    guard let window else { return nil }
    if owner.isPressingCat || owner.isDraggingCat {
      return self
    }
    let localPoint = convert(point, from: superview)
    let winPoint = convert(localPoint, to: nil)
    let screenPoint = window.convertPoint(toScreen: winPoint)
    if owner.isPointOverCat(screenPoint) {
      return self
    }
    return nil
  }

  override func mouseDown(with event: NSEvent) {
    guard let owner, owner.mode == .work else { return }
    if event.modifierFlags.contains(.control) {
      NSMenu.popUpContextMenu(owner.buildPetContextMenu(), with: event, for: self)
      return
    }
    downScreenPoint = screenPoint(for: event)
    didDrag = false
    owner.isPressingCat = true
  }

  override func mouseDragged(with event: NSEvent) {
    guard let owner, owner.mode == .work, let start = downScreenPoint else { return }
    let current = screenPoint(for: event)
    if !didDrag && hypot(current.x - start.x, current.y - start.y) >= 3 {
      didDrag = true
      owner.startCatDrag(at: start)
    }
    if didDrag {
      owner.updateCatDrag(at: current)
    }
  }

  override func mouseUp(with event: NSEvent) {
    guard let owner, owner.mode == .work else { return }
    let current = screenPoint(for: event)
    if didDrag {
      owner.finishCatDrag(at: current)
    } else if downScreenPoint != nil {
      owner.triggerPetCat()
    }
    downScreenPoint = nil
    didDrag = false
    owner.isPressingCat = false
  }

  func cancelActiveInteraction(finishAt screenPoint: NSPoint?) {
    if let owner, didDrag, let pt = screenPoint {
      downScreenPoint = nil
      didDrag = false
      owner.finishCatDrag(at: pt)
      return
    }
    downScreenPoint = nil
    didDrag = false
    owner?.isPressingCat = false
    owner?.isDraggingCat = false
    owner?.syncWorkHitPanel()
  }

  override func rightMouseDown(with event: NSEvent) {
    guard let owner, owner.mode == .work else { return }
    NSMenu.popUpContextMenu(owner.buildPetContextMenu(), with: event, for: self)
  }
}

private func cliOptionValue(_ flag: String) -> String? {
  let args = CommandLine.arguments
  let prefix = flag + "="
  for (i, arg) in args.enumerated() {
    if arg == flag, i + 1 < args.count {
      return args[i + 1]
    }
    if arg.hasPrefix(prefix) {
      return String(arg.dropFirst(prefix.count))
    }
  }
  return nil
}

final class App: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
  let companionStdio = CommandLine.arguments.contains("--companion-stdio")
  let selfTest = CommandLine.arguments.contains("--self-test")
  let headlessFlag = CommandLine.arguments.contains("--headless")
  let benchmarkDrag = CommandLine.arguments.contains("--benchmark-drag")
  let benchmark = CommandLine.arguments.contains("--benchmark")
  var headlessMode: Bool { selfTest || headlessFlag }

  let stdoutQueue = DispatchQueue(label: "catcursor.stdout", qos: .userInteractive)
  var statusItem: NSStatusItem?
  let dot = overlay(NSRect(x: 0, y: 0, width: 24, height: 24), level: 0)
  let panel = overlay(.zero, level: -1)
  let hitPanel = overlay(.zero, level: -1)
  let interactionView = CatInteractionView(frame: .zero)
  let web: WKWebView = {
    let config = WKWebViewConfiguration()
    let prefs = config.preferences
    let api = WKPreferences.self as AnyObject
    let features = NSSelectorFromString("_features")
    let setter = NSSelectorFromString("_setEnabled:forFeature:")
    if api.responds(to: features), prefs.responds(to: setter),
      let list = api.perform(features)?.takeUnretainedValue() as? [NSObject],
      let cap = list.first(where: {
        $0.responds(to: NSSelectorFromString("key"))
          && $0.value(forKey: "key") as? String == "PreferPageRenderingUpdatesNear60FPSEnabled"
      })
    {
      typealias SetFeature = @convention(c) (NSObject, Selector, Bool, NSObject) -> Void
      unsafeBitCast(prefs.method(for: setter), to: SetFeature.self)(prefs, setter, false, cap)
    }
    return WKWebView(frame: .zero, configuration: config)
  }()

  lazy var supported: Bool = headlessMode ? false : enableBackgroundCursor()
  var remote = RemoteInput()
  var sessionTimer: Timer?
  let defaults = UserDefaults.standard

  var mode: CompanionMode = .work
  var coat = "black"
  var equipped: [String: Any] = [:]
  var care: [String: Any] = [:]
  var foodCount = 0
  var careCount = 0
  var pendingActions: [[String: Any]] = []
  var scale = 0.78
  var lowPower = false
  var alwaysKeep = false
  var soundBubble = true
  var keepPointer: Bool {
    if mode != .play { return true }
    return alwaysKeep || remote.active || remote.awaitingInput
  }

  let visible = dlsym(dlopen(nil, 0), "CGCursorIsVisible").map {
    unsafeBitCast($0, to: (@convention(c) () -> Bool).self)
  }

  var lastRefresh = -Double.infinity
  var lastPointerMode = true
  var nextCheck: TimeInterval = 0
  var ready = false
  var drawn = false
  var screen: NSRect?
  var previous: NSPoint?
  var pressOrigin: NSPoint?
  var dragging = false
  var isPressingCat = false
  var isDraggingCat = false
  var catJsX: Double?
  var catJsY: Double?
  var catScreenX: Double = -1e9
  var catScreenY: Double = -1e9
  var latestAgentPayload: [String: Any] = ["state": "idle"]
  var lastAckSeq: Any?
  var timer: CADisplayLink?
  var monitors = [Any]()
  var stdioThread: Thread?

  func resolveIndexURL() -> URL? {
    let fm = FileManager.default
    if let dir = cliOptionValue("--resources") {
      let url = URL(fileURLWithPath: dir).appendingPathComponent("index.html")
      if fm.fileExists(atPath: url.path) { return url }
    }
    if let bundled = Bundle.main.url(forResource: "index", withExtension: "html") {
      return bundled
    }
    let exeDir = URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent()
    let candidates = [
      exeDir.appendingPathComponent("Resources/index.html"),
      exeDir.appendingPathComponent("../../Resources/index.html"),
      URL(fileURLWithPath: fm.currentDirectoryPath).appendingPathComponent("Resources/index.html"),
    ]
    for url in candidates where fm.fileExists(atPath: url.path) {
      return url.standardizedFileURL
    }
    return nil
  }

  func loadInitialPreferences() {
    lowPower = CommandLine.arguments.contains("--low-power")
    if !headlessMode && !companionStdio {
      defaults.register(defaults: [
        "scale": 0.78, "coat": "black", "mode": "work", "soundBubble": true,
      ])
      let savedCoat = defaults.string(forKey: "coat") ?? "black"
      coat = validCoats.contains(savedCoat) ? savedCoat : "black"
      let savedScale = defaults.double(forKey: "scale")
      scale = savedScale > 0 ? savedScale : 0.78
      lowPower = lowPower || defaults.bool(forKey: "lowPower")
      alwaysKeep = defaults.bool(forKey: "keepPointer")
      soundBubble = defaults.bool(forKey: "soundBubble")
      if let rawMode = defaults.string(forKey: "mode"), let m = CompanionMode(rawValue: rawMode) {
        mode = m
      }
    }
    if benchmark || benchmarkDrag {
      mode = .play
    }
  }

  func persistPreferences() {
    guard !headlessMode && !companionStdio else { return }
    defaults.set(mode.rawValue, forKey: "mode")
    defaults.set(coat, forKey: "coat")
    defaults.set(scale, forKey: "scale")
    defaults.set(lowPower, forKey: "lowPower")
    defaults.set(alwaysKeep, forKey: "keepPointer")
    defaults.set(soundBubble, forKey: "soundBubble")
  }

  func emitJSON(_ payload: [String: Any]) {
    guard companionStdio else { return }
    stdoutQueue.async {
      guard var data = try? JSONSerialization.data(withJSONObject: payload, options: []) else {
        return
      }
      data.append(0x0A)
      FileHandle.standardOutput.write(data)
    }
  }

  func emitConfigChanged() {
    emitJSON([
      "type": "config_changed",
      "mode": mode.rawValue,
      "coat": coat,
      "scale": scale,
      "lowPower": lowPower,
      "soundBubble": soundBubble,
    ])
  }

  func callJS(_ fnName: String, _ payload: Any) {
    guard ready else { return }
    guard
      let data = try? JSONSerialization.data(withJSONObject: payload, options: [.fragmentsAllowed]),
      let json = String(data: data, encoding: .utf8)
    else { return }
    web.evaluateJavaScript("\(fnName)(\(json))") { [weak self] _, error in
      if let error { self?.fail(error.localizedDescription) }
    }
  }

  func syncConfigToJS() {
    guard ready else { return }
    var payload: [String: Any] = [
      "equipped": equipped,
      "mode": mode.rawValue,
      "coat": coat,
      "scale": scale,
      "lowPower": lowPower,
      "soundBubble": soundBubble,
    ]
    if !care.isEmpty {
      payload["care"] = care
    }
    callJS("setConfig", payload)
  }

  func syncViewportToJS(_ rect: NSRect) {
    guard ready else { return }
    web.evaluateJavaScript("setViewportSize(\(rect.width),\(rect.height))")
  }

  func applicationDidFinishLaunching(_ note: Notification) {
    signal(SIGPIPE, SIG_IGN)
    NSApp.setActivationPolicy(.accessory)
    loadInitialPreferences()

    guard let indexURL = resolveIndexURL() else {
      FileHandle.standardError.write(
        Data("CatCursor: Resources/index.html not found\n".utf8))
      exit(1)
    }

    if companionStdio {
      startStdioReader()
    }

    let initialFrame = NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
    screen = initialFrame
    panel.setFrame(initialFrame, display: false)

    let container = NSView(frame: NSRect(origin: .zero, size: initialFrame.size))
    container.autoresizingMask = [.width, .height]
    web.frame = container.bounds
    web.autoresizingMask = [.width, .height]
    web.setValue(false, forKey: "drawsBackground")
    web.configuration.userContentController.add(self, name: "status")
    web.navigationDelegate = self
    container.addSubview(web)
    panel.contentView = container
    panel.ignoresMouseEvents = true

    interactionView.owner = self
    interactionView.frame = .zero
    interactionView.autoresizingMask = [.width, .height]
    hitPanel.contentView = interactionView
    hitPanel.ignoresMouseEvents = true
    dot.contentView = Laser(frame: dot.contentView!.bounds)

    if !headlessMode {
      let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
      item.button?.image =
        NSImage(systemSymbolName: "cat.fill", accessibilityDescription: "猫猫光标")
        ?? NSImage(systemSymbolName: "pawprint.fill", accessibilityDescription: "猫猫光标")
      statusItem = item
      remote.checkUU()
      lastPointerMode = keepPointer
      sessionTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
        guard let self, self.mode == .play, !self.keepPointer,
          !NSRunningApplication.runningApplications(withBundleIdentifier: "com.netease.uuremote")
            .isEmpty
        else { return }
        self.remote.checkUU()
        self.updatePointerMode()
      }
      refreshMenu()

      let mask: NSEvent.EventTypeMask = [
        .mouseMoved, .leftMouseDown, .leftMouseDragged, .leftMouseUp, .rightMouseDown,
        .otherMouseDown, .scrollWheel,
      ]
      if let global = NSEvent.addGlobalMonitorForEvents(
        matching: mask, handler: { [weak self] e in self?.handleGlobalEvent(e, isGlobal: true) })
      {
        monitors.append(global)
      }
      if let local = NSEvent.addLocalMonitorForEvents(
        matching: mask,
        handler: { [weak self] e in
          self?.handleGlobalEvent(e, isGlobal: false)
          return e
        })
      {
        monitors.append(local)
      }
      let clock = panel.displayLink(target: self, selector: #selector(refresh(_:)))
      timer = clock
      configureRate()
      clock.add(to: .main, forMode: .common)
      applyModeVisuals()
    }

    web.loadFileURL(indexURL, allowingReadAccessTo: indexURL.deletingLastPathComponent())
  }

  func startStdioReader() {
    let thread = Thread { [weak self] in
      let maxLineBytes = 65536
      var pending = Data()
      var discardingOversizedLine = false
      var buffer = [UInt8](repeating: 0, count: 4096)
      while true {
        let count = Darwin.read(STDIN_FILENO, &buffer, buffer.count)
        if count > 0 {
          var offset = 0
          while offset < count {
            if discardingOversizedLine {
              if let nl = buffer[offset..<count].firstIndex(of: 0x0A) {
                discardingOversizedLine = false
                offset = nl + 1
              } else {
                offset = count
              }
              continue
            }
            if let nl = buffer[offset..<count].firstIndex(of: 0x0A) {
              let partLen = nl - offset
              if pending.count + partLen <= maxLineBytes {
                pending.append(contentsOf: buffer[offset..<nl])
                if !pending.isEmpty {
                  self?.handleStdioLine(pending)
                }
              }
              pending.removeAll(keepingCapacity: false)
              offset = nl + 1
            } else {
              let partLen = count - offset
              if pending.count + partLen > maxLineBytes {
                pending.removeAll(keepingCapacity: false)
                discardingOversizedLine = true
              } else {
                pending.append(contentsOf: buffer[offset..<count])
              }
              offset = count
            }
          }
        } else if count < 0 && errno == EINTR {
          continue
        } else {
          // EOF or closed pipe: release cursor immediately and exit well under 50ms.
          showCursorSafely()
          DispatchQueue.global(qos: .userInteractive).asyncAfter(deadline: .now() + 0.025) {
            _exit(0)
          }
          DispatchQueue.main.async {
            self?.restore()
            exit(0)
          }
          return
        }
      }
    }
    thread.qualityOfService = .userInteractive
    thread.name = "catcursor.stdin"
    stdioThread = thread
    thread.start()
  }

  func handleStdioLine(_ data: Data) {
    guard
      let obj = try? JSONSerialization.jsonObject(with: data, options: []) as? [String: Any],
      let type = obj["type"] as? String
    else { return }
    DispatchQueue.main.async { [weak self] in
      self?.handleCommand(type: type, obj: obj)
    }
  }

  func handleCommand(type: String, obj: [String: Any]) {
    switch type {
    case "config":
      applyConfigDict(obj, fromUser: false)
    case "action":
      guard mode != .paused, let actionName = obj["name"] as? String,
        let item = obj["itemId"] as? String
      else { return }
      if actionName == "feed" {
        guard item == "driedFish" || item == "freezeDried" || item == "cannedFood" else { return }
        if ready { callJS("feedPet", obj) }
        else if pendingActions.count < 32 { pendingActions.append(obj) }
      } else if actionName == "care" {
        guard item == "groomBrush" || item == "bubbleBath" else { return }
        if ready { callJS("carePet", obj) }
        else if pendingActions.count < 32 { pendingActions.append(obj) }
      }
    case "agent":
      var payload: [String: Any] = [
        "state": obj["state"] as? String ?? "idle"
      ]
      if let toolName = obj["toolName"] { payload["toolName"] = toolName }
      if let seq = obj["seq"] { payload["seq"] = seq }
      latestAgentPayload = payload
      if ready { callJS("setAgentState", payload) }
    case "quit":
      restore()
      exit(0)
    case "_test_ui_config":
      guard headlessMode else { return }
      applyConfigDict(obj, fromUser: true)
    case "_test_pet":
      guard headlessMode else { return }
      triggerPetCat()
    case "_test_quick_action":
      guard headlessMode, let act = obj["action"] as? String,
        act == "quick_feed" || act == "quick_care"
      else { return }
      emitJSON(["type": "quick_action", "action": act])
    case "_test_stats":
      guard headlessMode else { return }
      emitJSON([
        "type": "stats",
        "fps": obj["fps"] as? Double ?? 60.0,
        "worstMs": obj["worstMs"] as? Double ?? 16.6,
      ])
    default:
      break
    }
  }

  func applyConfigDict(_ obj: [String: Any], fromUser: Bool) {
    if let rawMode = obj["mode"] as? String, let nextMode = CompanionMode(rawValue: rawMode) {
      mode = nextMode
    }
    if let nextCoat = obj["coat"] as? String, validCoats.contains(nextCoat) {
      if nextCoat != coat {
        equipped = [:]
        care = [:]
        foodCount = 0
        careCount = 0
      }
      coat = nextCoat
    }
    if let slots = obj["equipped"] as? [String: Any] { equipped = slots }
    if let nextCare = obj["care"] as? [String: Any] { care = nextCare }
    if let supplies = obj["supplies"] as? [String: Any] {
      if let n = supplies["foodCount"] as? NSNumber {
        foodCount = max(0, n.intValue)
      }
      if let n = supplies["careCount"] as? NSNumber {
        careCount = max(0, n.intValue)
      }
    }
    if let nextScale = obj["scale"] as? Double, nextScale > 0 {
      scale = nextScale
    }
    if let nextLowPower = obj["lowPower"] as? Bool {
      lowPower = nextLowPower
    }
    if let nextKeep = obj["keepPointer"] as? Bool {
      alwaysKeep = nextKeep
    }
    if let nextSoundBubble = obj["soundBubble"] as? Bool {
      soundBubble = nextSoundBubble
    }
    previous = nil
    configureRate()
    applyModeVisuals()
    syncWorkHitPanel()
    syncConfigToJS()
    if mode == .work && ready {
      callJS("setAgentState", latestAgentPayload)
    }
    if !headlessMode { refreshMenu() }
    if fromUser {
      persistPreferences()
      emitConfigChanged()
    }
  }

  func updatePointerMode() {
    guard keepPointer != lastPointerMode else { return }
    lastPointerMode = keepPointer
    if keepPointer { releaseCursor() }
    previous = nil
    if !headlessMode { refreshMenu() }
  }

  func releaseCursor() {
    showCursorSafely()
  }

  func configureRate() {
    timer?.preferredFrameRateRange =
      lowPower
      ? CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
      : CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120)
    if ready { web.evaluateJavaScript("setLowPower(\(lowPower))") }
    lastRefresh = -Double.infinity
  }

  func applyModeVisuals() {
    panel.ignoresMouseEvents = true
    switch mode {
    case .work:
      releaseCursor()
      dot.orderOut(nil)
      timer?.isPaused = true
      if !headlessMode {
        if let frame = screen ?? NSScreen.main?.frame {
          panel.setFrame(frame, display: true)
          syncViewportToJS(frame)
        }
        panel.orderFrontRegardless()
      }
      syncWorkHitPanel()
    case .play:
      interactionView.cancelActiveInteraction(finishAt: nil)
      hitPanel.ignoresMouseEvents = true
      hitPanel.orderOut(nil)
      if !headlessMode {
        timer?.isPaused = false
        if let frame = screen ?? NSScreen.main?.frame {
          panel.setFrame(frame, display: true)
        }
        panel.orderFrontRegardless()
        updatePointerMode()
      }
    case .paused:
      releaseCursor()
      dot.orderOut(nil)
      panel.orderOut(nil)
      interactionView.cancelActiveInteraction(finishAt: nil)
      hitPanel.ignoresMouseEvents = true
      hitPanel.orderOut(nil)
      dragging = false
      pressOrigin = nil
      previous = nil
      timer?.isPaused = true
    }
  }

  func isPointOverCat(_ pt: NSPoint) -> Bool {
    guard catScreenX > -1e8 && catScreenY > -1e8 else { return false }
    return hypot(pt.x - catScreenX, pt.y - catScreenY) <= 44.0 * scale + 1e-6
  }

  func hitPanelRect() -> NSRect? {
    guard catScreenX > -1e8 && catScreenY > -1e8 else { return nil }
    let r = ceil(44.0 * scale)
    return NSRect(x: floor(catScreenX - r), y: floor(catScreenY - r), width: r * 2, height: r * 2)
  }

  func syncWorkHitPanel() {
    panel.ignoresMouseEvents = true
    guard mode == .work else {
      hitPanel.ignoresMouseEvents = true
      hitPanel.orderOut(nil)
      return
    }
    if isPressingCat || isDraggingCat {
      hitPanel.ignoresMouseEvents = false
      return
    }
    guard let rect = hitPanelRect() else {
      hitPanel.ignoresMouseEvents = true
      hitPanel.orderOut(nil)
      return
    }
    hitPanel.setFrame(rect, display: false)
    hitPanel.ignoresMouseEvents = false
    if !headlessMode {
      if panel.isVisible {
        hitPanel.order(.above, relativeTo: panel.windowNumber)
      } else {
        hitPanel.orderFrontRegardless()
      }
    }
  }

  func recomputeCatScreenFromJS() {
    guard let jx = catJsX, let jy = catJsY else {
      syncWorkHitPanel()
      return
    }
    let frame = screen ?? NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
    catScreenX = frame.minX + jx
    catScreenY = frame.maxY - jy
    syncWorkHitPanel()
  }

  func applyScreenLayout(_ frame: NSRect) {
    screen = frame
    panel.setFrame(frame, display: !headlessMode)
    syncViewportToJS(frame)
    recomputeCatScreenFromJS()
  }

  func screenFrame(for pt: NSPoint) -> NSRect {
    return NSScreen.screens.first(where: { $0.frame.contains(pt) })?.frame
      ?? screen ?? NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
  }

  func ensurePanelOnScreen(for pt: NSPoint) -> NSRect {
    let frame = screenFrame(for: pt)
    if screen != frame {
      screen = frame
      panel.setFrame(frame, display: !headlessMode)
      syncViewportToJS(frame)
    }
    return frame
  }

  func startCatDrag(at pt: NSPoint) {
    isDraggingCat = true
    panel.ignoresMouseEvents = true
    let frame = ensurePanelOnScreen(for: pt)
    web.evaluateJavaScript("beginCatDrag(\(pt.x - frame.minX),\(frame.maxY - pt.y))")
  }

  func updateCatDrag(at pt: NSPoint) {
    let frame = ensurePanelOnScreen(for: pt)
    web.evaluateJavaScript("moveCatDrag(\(pt.x - frame.minX),\(frame.maxY - pt.y))")
  }

  func finishCatDrag(at pt: NSPoint) {
    let frame = ensurePanelOnScreen(for: pt)
    web.evaluateJavaScript("endCatDrag(\(pt.x - frame.minX),\(frame.maxY - pt.y))")
    isDraggingCat = false
    isPressingCat = false
    catScreenX = pt.x
    catScreenY = pt.y
    catJsX = pt.x - frame.minX
    catJsY = frame.maxY - pt.y
    syncWorkHitPanel()
  }

  func triggerPetCat() {
    guard ready else { return }
    web.evaluateJavaScript("petCat()")
  }

  func quickFeedMenuSpec() -> (title: String, enabled: Bool) {
    if mode == .paused { return ("快捷喂食（已暂停）", false) }
    if foodCount > 0 { return ("快捷喂食 (\(foodCount))", true) }
    return ("快捷喂食（无口粮）", false)
  }

  func quickCareMenuSpec() -> (title: String, enabled: Bool) {
    if mode == .paused { return ("快捷护理（已暂停）", false) }
    if careCount > 0 { return ("快捷护理 (\(careCount))", true) }
    return ("快捷护理（无日用品）", false)
  }

  func addQuickActionItems(to m: NSMenu) {
    let feed = quickFeedMenuSpec()
    let feedItem = m.addItem(withTitle: feed.title, action: #selector(triggerQuickFeed), keyEquivalent: "")
    feedItem.target = self
    feedItem.isEnabled = feed.enabled

    let careSpec = quickCareMenuSpec()
    let careItem = m.addItem(withTitle: careSpec.title, action: #selector(triggerQuickCare), keyEquivalent: "")
    careItem.target = self
    careItem.isEnabled = careSpec.enabled
  }

  func buildPetContextMenu() -> NSMenu {
    let m = NSMenu()
    m.autoenablesItems = false
    func addItem(_ title: String, _ action: Selector, _ tag: Int = 0, _ checked: Bool = false) {
      let i = m.addItem(withTitle: title, action: action, keyEquivalent: "")
      i.target = self
      i.tag = tag
      i.state = checked ? .on : .off
    }
    addQuickActionItems(to: m)
    m.addItem(.separator())
    addItem("营业模式（联动 Agent）", #selector(selectMode(_:)), 0, mode == .work)
    addItem("玩耍模式（激光逗猫）", #selector(selectMode(_:)), 1, mode == .play)
    addItem("暂停", #selector(selectMode(_:)), 2, mode == .paused)
    m.addItem(.separator())
    addItem("退出猫猫光标", #selector(quit))
    return m
  }

  func buildMenu() -> NSMenu {
    let m = NSMenu()
    m.autoenablesItems = false
    func addItem(_ title: String, _ action: Selector, _ tag: Int = 0, _ checked: Bool = false) {
      let i = m.addItem(withTitle: title, action: action, keyEquivalent: "")
      i.target = self
      i.tag = tag
      i.state = checked ? .on : .off
    }

    addItem("营业模式（联动 Agent）", #selector(selectMode(_:)), 0, mode == .work)
    addItem("玩耍模式（激光逗猫）", #selector(selectMode(_:)), 1, mode == .play)
    addItem("暂停", #selector(selectMode(_:)), 2, mode == .paused)
    m.addItem(.separator())
    addQuickActionItems(to: m)
    m.addItem(.separator())
    addItem("低占用模式（60 帧）", #selector(toggleRate), 0, lowPower)
    addItem("始终保留系统指针", #selector(togglePointer), 0, alwaysKeep)
    if remote.active && mode == .play {
      let infoItem = m.addItem(withTitle: "远程输入 · 已保留系统指针", action: nil, keyEquivalent: "")
      infoItem.isEnabled = false
    }
    if mode == .play && !keepPointer && !supported {
      let infoItem = m.addItem(withTitle: "此系统保留原指针", action: nil, keyEquivalent: "")
      infoItem.isEnabled = false
    }
    m.addItem(.separator())
    for (idx, pet) in petCatalog.enumerated() {
      addItem(pet.label, #selector(selectCoat(_:)), idx, coat == pet.id)
    }
    m.addItem(.separator())
    for (n, title) in [(55, "小"), (78, "中"), (116, "大")] {
      addItem(title, #selector(selectSize(_:)), n, abs(scale - Double(n) / 100) < 0.01)
    }
    m.addItem(.separator())
    addItem("退出猫猫光标", #selector(quit))
    return m
  }

  func refreshMenu() {
    statusItem?.menu = buildMenu()
  }

  @objc func selectMode(_ item: NSMenuItem) {
    let target: CompanionMode = item.tag == 0 ? .work : (item.tag == 1 ? .play : .paused)
    applyConfigDict(["mode": target.rawValue], fromUser: true)
  }

  @objc func selectCoat(_ item: NSMenuItem) {
    guard item.tag >= 0 && item.tag < petCatalog.count else { return }
    applyConfigDict(["coat": petCatalog[item.tag].id], fromUser: true)
  }

  @objc func selectSize(_ item: NSMenuItem) {
    applyConfigDict(["scale": Double(item.tag) / 100], fromUser: true)
  }

  @objc func toggleRate() {
    applyConfigDict(["lowPower": !lowPower], fromUser: true)
  }

  @objc func togglePointer() {
    applyConfigDict(["keepPointer": !alwaysKeep], fromUser: true)
  }

  @objc func triggerQuickFeed() {
    guard mode != .paused && foodCount > 0 else { return }
    emitJSON(["type": "quick_action", "action": "quick_feed"])
  }

  @objc func triggerQuickCare() {
    guard mode != .paused && careCount > 0 else { return }
    emitJSON(["type": "quick_action", "action": "quick_care"])
  }

  @objc func quit() { NSApp.terminate(nil) }

  @objc func refresh(_ clock: CADisplayLink) {
    guard mode == .play, !headlessMode else { return }
    if lowPower && clock.timestamp - lastRefresh < 1.0 / 60 - 0.002 { return }
    lastRefresh = clock.timestamp
    if benchmarkDrag {
      let t = clock.timestamp
      move(testPoint: NSPoint(x: 650 + 220 * sin(t * 3), y: 480 + 100 * cos(t * 2)), testLeft: true)
    } else {
      move()
    }
  }

  func restore() {
    releaseCursor()
    dot.orderOut(nil)
    panel.orderOut(nil)
    panel.ignoresMouseEvents = true
    interactionView.cancelActiveInteraction(finishAt: nil)
    hitPanel.orderOut(nil)
    hitPanel.ignoresMouseEvents = true
    previous = nil
    pressOrigin = nil
    dragging = false
    if ready { web.evaluateJavaScript("stopCat()") }
  }

  func applicationWillTerminate(_ notification: Notification) {
    sessionTimer?.invalidate()
    timer?.invalidate()
    monitors.forEach(NSEvent.removeMonitor)
    restore()
  }

  func applicationDidChangeScreenParameters(_ notification: Notification) {
    screen = nil
    previous = nil
    if mode == .work && !headlessMode {
      let frame = NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
      applyScreenLayout(frame)
    }
  }

  func handleGlobalEvent(_ e: NSEvent, isGlobal: Bool = false) {
    if mode == .work {
      if isGlobal && e.type == .leftMouseUp && (isPressingCat || isDraggingCat) {
        interactionView.cancelActiveInteraction(finishAt: NSEvent.mouseLocation)
      }
      return
    }
    let before = remote.active
    remote.inspect(e)
    if keepPointer != lastPointerMode {
      updatePointerMode()
    } else if before != remote.active {
      refreshMenu()
    }
    guard mode == .play else { return }
    switch e.type {
    case .mouseMoved, .leftMouseDragged: return
    case .scrollWheel: move("scroll", e.scrollingDeltaX, -e.scrollingDeltaY)
    case .leftMouseUp: move()
    case .leftMouseDown: move(e.modifierFlags.contains(.control) ? "right" : "left")
    case .rightMouseDown: move("right")
    default: move("both")
    }
  }

  func move(
    _ action: String = "", _ dx: CGFloat = 0, _ dy: CGFloat = 0, testPoint: NSPoint? = nil,
    testLeft: Bool? = nil
  ) {
    guard ready, mode == .play else { return }
    let now = ProcessInfo.processInfo.systemUptime
    if !headlessMode && !keepPointer && isCursorHidden() && now >= nextCheck {
      nextCheck = now + 0.008
      if visible?() == true {
        showCursorSafely()
        _ = hideCursorSafely()
      }
    }
    let p = testPoint ?? NSEvent.mouseLocation
    let left = testLeft ?? (NSEvent.pressedMouseButtons & 1 != 0)
    let wasDragging = dragging
    if left {
      if let start = pressOrigin {
        if hypot(p.x - start.x, p.y - start.y) >= 3 { dragging = true }
      } else {
        pressOrigin = p
      }
    } else {
      dragging = false
      pressOrigin = nil
    }
    guard p != previous || !action.isEmpty || dragging != wasDragging else { return }
    previous = p
    dot.setFrameOrigin(NSPoint(x: p.x - 12, y: p.y - 12))
    if !headlessMode {
      if dragging {
        if dot.isVisible { dot.orderOut(nil) }
      } else if !dot.isVisible {
        dot.orderFrontRegardless()
      }
      if drawn && !keepPointer && supported && !isCursorHidden() { _ = hideCursorSafely() }
    }
    let frame = screenFrame(for: p)
    if screen != frame {
      screen = frame
      panel.setFrame(frame, display: !headlessMode)
      if !headlessMode { panel.orderFrontRegardless() }
      syncViewportToJS(frame)
    }
    let command = dragging ? "drag" : (wasDragging ? "drop" : action)
    web.evaluateJavaScript(
      "input(\(p.x - frame.minX),\(frame.maxY - p.y),'\(coat)',\(scale),'\(command)',\(dx),\(dy))"
    ) { [weak self] _, error in
      if let error { self?.fail(error.localizedDescription) }
    }
  }

  func fail(_ error: String) {
    FileHandle.standardError.write(Data("CatCursor: \(error)\n".utf8))
    if selfTest { exit(1) }
    mode = .paused
    restore()
    if !headlessMode {
      refreshMenu()
      statusItem?.button?.toolTip = error
    }
  }

  func userContentController(
    _ controller: WKUserContentController, didReceive message: WKScriptMessage
  ) {
    if let dict = message.body as? [String: Any], let type = dict["type"] as? String {
      switch type {
      case "pos":
        if let jx = dict["x"] as? Double, let jy = dict["y"] as? Double {
          catJsX = jx
          catJsY = jy
          recomputeCatScreenFromJS()
        }
      case "stamina":
        if let stamina = dict["stamina"] as? Double, dict["coat"] as? String == coat {
          emitJSON(["type": "stats", "stamina": stamina, "coat": coat])
        }
      case "ack_alert":
        lastAckSeq = dict["seq"]
        var out: [String: Any] = ["type": "ack_alert"]
        if let seq = dict["seq"] { out["seq"] = seq }
        emitJSON(out)
      default:
        break
      }
      return
    }

    if let info = message.body as? String, info.hasPrefix("fps ") {
      statusItem?.button?.toolTip =
        "猫咪动画 · " + info.replacingOccurrences(of: "worstMs", with: "最长帧间隔 (ms)")
      let parts = info.split(separator: " ")
      if parts.count >= 4, let fpsVal = Double(parts[1]), let worstVal = Double(parts[3]) {
        emitJSON(["type": "stats", "fps": fpsVal, "worstMs": worstVal])
      }
      if benchmarkDrag || benchmark {
        print(info)
        quit()
      }
      return
    }

    switch message.body as? String {
    case "ready":
      ready = true
      configureRate()
      if let frame = screen { syncViewportToJS(frame) }
      syncConfigToJS()
      for action in pendingActions {
        if action["name"] as? String == "care" {
          callJS("carePet", action)
        } else {
          callJS("feedPet", action)
        }
      }
      pendingActions.removeAll()
      if mode == .work {
        callJS("setAgentState", latestAgentPayload)
      }
      if companionStdio {
        emitJSON(["type": "ready", "platform": "darwin", "arch": currentArch()])
      }
      if selfTest {
        runSafeSelfTest()
      }
    case "drawn":
      drawn = true
      previous = nil
      if mode == .play { move() }
    default:
      fail(String(describing: message.body))
    }
  }

  func evalJSON(_ js: String, completion: @escaping ([String: Any]) -> Void) {
    web.evaluateJavaScript("JSON.stringify(\(js))") { value, error in
      if let error {
        print("FAIL js error: \(error.localizedDescription) for \(js)")
        exit(1)
      }
      guard let str = value as? String,
        let data = str.data(using: .utf8),
        let obj = try? JSONSerialization.jsonObject(with: data, options: []) as? [String: Any]
      else {
        print("FAIL invalid JSON result for \(js): \(String(describing: value))")
        exit(1)
      }
      completion(obj)
    }
  }

  func runSafeSelfTest() {
    var failures = [String]()
    func check(_ name: String, _ ok: Bool, _ detail: String = "") {
      print("\(ok ? "PASS" : "FAIL") \(name)\(detail.isEmpty ? "" : ": " + detail)")
      if !ok { failures.append(name) }
    }

    check("accessoryPolicy", NSApp.activationPolicy() == .accessory)
    check(
      "noGuiInterference",
      !panel.isVisible && !hitPanel.isVisible && !dot.isVisible && !isCursorHidden(),
      "visibleOverlay=\(panel.isVisible) hitPanelVisible=\(hitPanel.isVisible) laserVisible=\(dot.isVisible) cursorHidden=\(isCursorHidden())"
    )
    check("remoteDetectUU", RemoteInput.isRemote("UURemoteServer") && !RemoteInput.isRemote("Finder"))

    // Bug #1233 regression checks: dedicated hitPanel, display resize sync, fast-exit drag capture
    mode = .work
    coat = "cola"
    scale = 1.16
    lowPower = true
    isPressingCat = false
    isDraggingCat = false
    screen = NSRect(x: 0, y: 0, width: 2560, height: 1440)
    catJsX = 800
    catJsY = 600
    recomputeCatScreenFromJS()
    let hitArchOk =
      panel.ignoresMouseEvents
      && !hitPanel.ignoresMouseEvents
      && abs(catScreenX - 800) < 0.5
      && abs(catScreenY - 840) < 0.5
      && hitPanel.frame == NSRect(x: 748, y: 788, width: 104, height: 104)
    check(
      "workHitPanelArchitecture",
      hitArchOk,
      "panelIgnore=\(panel.ignoresMouseEvents) hitIgnore=\(hitPanel.ignoresMouseEvents) cat=(\(catScreenX),\(catScreenY)) hitFrame=\(hitPanel.frame)"
    )

    applyScreenLayout(NSRect(x: 0, y: 0, width: 1920, height: 1080))
    let resizeOk =
      abs(catScreenX - 800) < 0.5
      && abs(catScreenY - 480) < 0.5
      && hitPanel.frame == NSRect(x: 748, y: 428, width: 104, height: 104)
      && panel.ignoresMouseEvents
      && !hitPanel.ignoresMouseEvents
    check(
      "workDisplayResizeSync",
      resizeOk,
      "cat=(\(catScreenX),\(catScreenY)) hitFrame=\(hitPanel.frame)"
    )

    let evDown = NSEvent.mouseEvent(
      with: .leftMouseDown, location: NSPoint(x: 52, y: 52), modifierFlags: [], timestamp: 1.0,
      windowNumber: hitPanel.windowNumber, context: nil, eventNumber: 1, clickCount: 1, pressure: 1)!
    let evDrag1 = NSEvent.mouseEvent(
      with: .leftMouseDragged, location: NSPoint(x: 180, y: 90), modifierFlags: [], timestamp: 1.02,
      windowNumber: hitPanel.windowNumber, context: nil, eventNumber: 2, clickCount: 1, pressure: 1)!
    let evDrag2 = NSEvent.mouseEvent(
      with: .leftMouseDragged, location: NSPoint(x: 220, y: 110), modifierFlags: [], timestamp: 1.04,
      windowNumber: hitPanel.windowNumber, context: nil, eventNumber: 3, clickCount: 1, pressure: 1)!
    let evUp = NSEvent.mouseEvent(
      with: .leftMouseUp, location: NSPoint(x: 220, y: 110), modifierFlags: [], timestamp: 1.06,
      windowNumber: hitPanel.windowNumber, context: nil, eventNumber: 4, clickCount: 1, pressure: 0)!
    let hitBeforeDown = interactionView.hitTest(NSPoint(x: 52, y: 52)) === interactionView
    interactionView.mouseDown(with: evDown)
    let pressingOnDown = isPressingCat
    handleGlobalEvent(evDrag1, isGlobal: true)
    let stillPressingAfterGlobalDrag = isPressingCat && !hitPanel.ignoresMouseEvents && panel.ignoresMouseEvents
    interactionView.mouseDragged(with: evDrag1)
    let draggingAfterFastExit = isDraggingCat && panel.ignoresMouseEvents && !hitPanel.ignoresMouseEvents
    interactionView.mouseDragged(with: evDrag2)
    let frameUnchangedMidDrag = hitPanel.frame == NSRect(x: 748, y: 428, width: 104, height: 104)
    interactionView.mouseUp(with: evUp)
    let dropScreen = NSPoint(x: 748 + 220, y: 428 + 110)
    let expectedDropRect = NSRect(x: dropScreen.x - 52, y: dropScreen.y - 52, width: 104, height: 104)
    let afterUpOk = !isDraggingCat && !isPressingCat && hitPanel.frame == expectedDropRect && panel.ignoresMouseEvents && !hitPanel.ignoresMouseEvents
    check(
      "workDragFastExitCapture",
      hitBeforeDown && pressingOnDown && stillPressingAfterGlobalDrag && draggingAfterFastExit && frameUnchangedMidDrag && afterUpOk,
      "hit=\(hitBeforeDown) press=\(pressingOnDown) global=\(stillPressingAfterGlobalDrag) drag=\(draggingAfterFastExit) lockedFrame=\(frameUnchangedMidDrag) up=\(afterUpOk) frame=\(hitPanel.frame)"
    )

    let testScale = 0.78
    catScreenX = 500
    catScreenY = 500
    scale = testScale
    isDraggingCat = false
    let r = 44.0 * testScale
    check(
      "workHitTestBounds",
      isPointOverCat(NSPoint(x: 500 + r, y: 500))
        && !isPointOverCat(NSPoint(x: 500 + r + 1, y: 500)),
      String(format: "radius=%.2f", r)
    )

    func checkPet(_ idx: Int) {
      if idx >= petCatalog.count {
        runAgentAndModeSelfTest(failures: failures, check: check)
        return
      }
      let pet = petCatalog[idx]
      applyConfigDict(["mode": "work", "coat": pet.id, "scale": 0.78], fromUser: false)
      evalJSON("(() => { setConfig({mode:'work',coat:'\(pet.id)',scale:0.78}); return __stepTestFrame(16.67); })()") { s in
        let rigCoat = s["rigCoat"] as? String ?? ""
        let rigAnimal = s["rigAnimal"] as? String ?? ""
        let clipsAnimal = s["clipsAnimal"] as? String ?? ""
        let bubble = s["bubbleWord"] as? String ?? ""
        let hasDangling = s["hasDanglingClip"] as? Bool == true
        let ok = rigCoat == pet.id && rigAnimal == clipsAnimal && bubble == pet.bubble && hasDangling
        check(
          "pet.\(pet.id)", ok,
          "rigCoat=\(rigCoat) rigAnimal=\(rigAnimal) clipsAnimal=\(clipsAnimal) bubble=\(bubble) dangling=\(hasDangling)"
        )
        checkPet(idx + 1)
      }
    }
    checkPet(0)
  }

  func runAgentAndModeSelfTest(
    failures initialFailures: [String], check: @escaping (String, Bool, String) -> Void
  ) {
    var failures = initialFailures
    func rec(_ name: String, _ ok: Bool, _ detail: String = "") {
      check(name, ok, detail)
      if !ok { failures.append(name) }
    }
    applyConfigDict(
      ["mode": "work", "coat": "rabbit", "scale": 0.78, "soundBubble": false,
       "equipped": ["head": "crown", "eyes": "sunglasses", "neck": "scarf"],
       "care": ["hunger": 20.0, "cleanliness": 20.0, "vibrant": false, "hungry": true, "dirty": true]], fromUser: false)
    let emptyCompactMenu = buildPetContextMenu()
    let emptyTrayMenu = buildMenu()
    let emptyCompactTitles = emptyCompactMenu.items.filter { !$0.isSeparatorItem }.map { $0.title }
    let expectedEmptyCompact = ["快捷喂食（无口粮）", "快捷护理（无日用品）", "营业模式（联动 Agent）", "玩耍模式（激光逗猫）", "暂停", "退出猫猫光标"]
    let compactExcludes = !emptyCompactTitles.contains("低占用模式（60 帧）")
      && !emptyCompactTitles.contains("始终保留系统指针")
      && !emptyCompactTitles.contains("小")
      && !emptyCompactTitles.contains("中")
      && !emptyCompactTitles.contains("大")
      && petCatalog.allSatisfy { !emptyCompactTitles.contains($0.label) }
    let compactMenuOk = emptyCompactTitles == expectedEmptyCompact && compactExcludes
    check("workMenu.compactContext", compactMenuOk, "titles=\(emptyCompactTitles)")
    if !compactMenuOk { failures.append("workMenu.compactContext") }

    let trayTitles = emptyTrayMenu.items.map { $0.title }
    let trayRequired = ["快捷喂食（无口粮）", "快捷护理（无日用品）", "营业模式（联动 Agent）", "玩耍模式（激光逗猫）", "暂停", "低占用模式（60 帧）", "始终保留系统指针", "小", "中", "大", "退出猫猫光标"]
    let trayMenuOk = trayRequired.allSatisfy { trayTitles.contains($0) }
      && petCatalog.allSatisfy { trayTitles.contains($0.label) }
    check("trayMenu.full", trayMenuOk, "count=\(trayTitles.count)")
    if !trayMenuOk { failures.append("trayMenu.full") }

    let autoDisabledOk = !emptyCompactMenu.autoenablesItems && !emptyTrayMenu.autoenablesItems
    let emptyDisabledOk =
      emptyCompactMenu.items.first(where: { $0.title == "快捷喂食（无口粮）" })?.isEnabled == false
      && emptyCompactMenu.items.first(where: { $0.title == "快捷护理（无日用品）" })?.isEnabled == false
      && emptyTrayMenu.items.first(where: { $0.title == "快捷喂食（无口粮）" })?.isEnabled == false
      && emptyTrayMenu.items.first(where: { $0.title == "快捷护理（无日用品）" })?.isEnabled == false
    applyConfigDict(["supplies": ["foodCount": 3, "careCount": 2]], fromUser: false)
    let stockedCompact = buildPetContextMenu()
    let stockedTray = buildMenu()
    let stockedEnabledOk =
      stockedCompact.items.first(where: { $0.title == "快捷喂食 (3)" })?.isEnabled == true
      && stockedCompact.items.first(where: { $0.title == "快捷护理 (2)" })?.isEnabled == true
      && stockedTray.items.first(where: { $0.title == "快捷喂食 (3)" })?.isEnabled == true
      && stockedTray.items.first(where: { $0.title == "快捷护理 (2)" })?.isEnabled == true
    applyConfigDict(["mode": "paused"], fromUser: false)
    let pausedCompact = buildPetContextMenu()
    let pausedTray = buildMenu()
    let pausedDisabledOk =
      pausedCompact.items.first(where: { $0.title == "快捷喂食（已暂停）" })?.isEnabled == false
      && pausedCompact.items.first(where: { $0.title == "快捷护理（已暂停）" })?.isEnabled == false
      && pausedTray.items.first(where: { $0.title == "快捷喂食（已暂停）" })?.isEnabled == false
      && pausedTray.items.first(where: { $0.title == "快捷护理（已暂停）" })?.isEnabled == false
    applyConfigDict(["mode": "work"], fromUser: false)
    let suppliesStateOk = autoDisabledOk && emptyDisabledOk && stockedEnabledOk && pausedDisabledOk
    check("workMenu.suppliesState", suppliesStateOk, "autoOff=\(autoDisabledOk) emptyOff=\(emptyDisabledOk) stockedOn=\(stockedEnabledOk) pausedOff=\(pausedDisabledOk)")
    if !suppliesStateOk { failures.append("workMenu.suppliesState") }
    handleCommand(type: "action", obj: ["name": "feed", "itemId": "cannedFood", "staminaGain": 90])
    handleCommand(type: "action", obj: ["name": "care", "itemId": "bubbleBath", "cleanlinessGain": 95, "staminaGain": 15])
    let script = """
      (() => {
        const mutedInit = __getTestState();
        const equippedOk = mutedInit.equipped.head === 'crown' && mutedInit.equipped.eyes === 'sunglasses' && mutedInit.equipped.neck === 'scarf';
        const feedOk = mutedInit.feedFx?.itemId === 'cannedFood' && mutedInit.stamina <= 100;
        const careOk = mutedInit.careState?.hungry === true && mutedInit.careState?.dirty === true && mutedInit.careFx?.itemId === 'bubbleBath';
        const beforeMeow = mutedInit.meowCount;
        setAgentState({state:'waiting_approval', seq: 91});
        let sawMeow = false;
        let sawSit = false;
        let sawPaw = false;
        for (let i = 0; i < 56; i++) {
          const st = __stepTestFrame(200);
          if (st.poseState === 'meow') sawMeow = true;
          if (st.poseState === 'sit') sawSit = true;
          if (st.poseState === 'pawLeft' || st.poseState === 'pawRight') sawPaw = true;
        }
        const afterMute = __getTestState();
        const soundBubbleMutedOk = mutedInit.soundBubble === false && (afterMute.meowCount - beforeMeow) === 0 && !sawMeow && sawSit && sawPaw;
        setConfig({mode:'work', coat:'rabbit', scale:0.78, soundBubble:true});
        const results = {};
        for (const st of ['thinking','streaming','tool_running','waiting_approval','completed','error','idle']) {
          setAgentState({state: st, seq: 77, toolName: st === 'tool_running' ? 'shell' : null});
          const s = __stepTestFrame(20);
          results[st] = {
            effective: s.effectiveState,
            fps: s.targetFps,
            toolYarn: s.hasToolYarn,
            roam: s.roamState,
            pose: s.poseState
          };
        }
        setAgentState({state:'waiting_approval', seq: 77});
        __stepTestFrame(20);
        petCat();
        const afterPet = __stepTestFrame(20);
        beginCatDrag(400, 300);
        moveCatDrag(460, 280);
        const dragging = __stepTestFrame(20);
        endCatDrag(480, 310);
        const afterDrop = __stepTestFrame(20);
        setConfig({mode:'play', coat:'orange', scale:0.78});
        input(400, 480, 'orange', 0.78, 'left', 0, 0);
        input(450, 480, 'orange', 0.78, 'drag', 0, 0);
        for (let i = 0; i < 6; i++) __stepTestFrame(20);
        const playDrag = __getTestState();
        input(450, 480, 'orange', 0.78, 'drop', 0, 0);
        for (let i = 0; i < 55; i++) __stepTestFrame(20);
        const playFade = __getTestState();
        setViewportSize(1920, 1080);
        setConfig({mode:'play', coat:'yuanbao', scale:0.78});
        const ybRunOnLocked = (CatController.TUNE.runOn === 1e9);
        let ybRunFrames = 0;
        let ybSawRest = false;
        let ybSawWake = false;
        let ybMaxPostWakeJump = 0;
        let ybPostWakeFrames = 0;
        let ybPrevX = null;
        let ybPrevY = null;
        let ybPrevPacer = null;
        for (let i = 0; i < 900; i++) {
          const px = !ybSawRest ? ((Math.floor(i / 20) % 2 === 0) ? 1350 : 1650) : 540;
          const py = !ybSawRest ? 180 : 900;
          input(px, py, 'yuanbao', 0.78, '', 0, 0);
          const ys = __stepTestFrame(25);
          const curPacer = ys.playPacerState ? ys.playPacerState.state : '';
          if (ys.poseState === 'run') ybRunFrames++;
          if (curPacer === 'resting') {
            if (ys.poseState !== 'bellyPant') throw Error('Unexpected fatigue clip: ' + ys.poseState);
            ybSawRest = true;
          }
          if (ybSawRest && curPacer === 'waking') ybSawWake = true;
          if (ybSawWake && curPacer === 'chasing') {
            if (ybPrevPacer === 'waking' || ybPostWakeFrames > 0) {
              if (ybPrevX !== null) {
                const j = Math.hypot(ys.catX - ybPrevX, ys.catY - ybPrevY);
                if (j > ybMaxPostWakeJump) ybMaxPostWakeJump = j;
              }
              ybPostWakeFrames++;
            }
          }
          ybPrevX = ys.catX;
          ybPrevY = ys.catY;
          ybPrevPacer = curPacer;
          if (ybPostWakeFrames >= 160) break;
        }
        const ybJumpBudget = 95 * 0.78 * 0.025 * 2.5;
        const yuanbaoPlayOk = ybRunOnLocked && ybRunFrames === 0 && ybSawRest && ybSawWake && ybPostWakeFrames >= 160 && ybMaxPostWakeJump <= ybJumpBudget;
        setConfig({mode:'play', coat:'cola', scale:0.78});
        const ybRunOnRestored = (CatController.TUNE.runOn === 185);
        setConfig({mode:'paused'});
        const pausedState = __getTestState();
        setConfig({mode:'work', coat:'cola', scale:1.16, lowPower:true});
        setViewportSize(2560, 1440);
        beginCatDrag(2100, 1200);
        moveCatDrag(2100, 1200);
        endCatDrag(2100, 1200);
        setAgentState({state:'thinking', seq: 101});
        __stepTestFrame(16.67);
        const beforeResizeCat = __getTestState();
        setViewportSize(1920, 1080);
        __stepTestFrame(16.67);
        const afterResizeCat = __stepTestFrame(16.67);
        const resizeClampOk = beforeResizeCat.catX > 1880 && afterResizeCat.catX >= 39.999 && afterResizeCat.catX <= 1880.001 && afterResizeCat.catY >= 59.999 && afterResizeCat.catY <= 1060.001 && afterResizeCat.effectiveState === 'thinking';
        setConfig({mode:'paused'});
        return {equippedOk, feedOk: feedOk && !afterMute.feedFx, careOk: careOk && !afterMute.careFx, soundBubbleMutedOk, muteDetail: {soundBubble: mutedInit.soundBubble, meowDelta: afterMute.meowCount - beforeMeow, sawMeow, sawSit, sawPaw}, results, alertAcked: afterPet.alertAcked, dragPose: dragging.poseState, dropped: !afterDrop.draggingCat, playDrag: playDrag.held && playDrag.grabbed && playDrag.hasYarn && !playDrag.ballHidden, playFade: !playFade.held && !playFade.hasYarn && playFade.ballHidden, yuanbaoPlayOk: yuanbaoPlayOk && ybRunOnRestored, yuanbaoDetail: {ybRunOnLocked, ybRunOnRestored, ybRunFrames, ybSawRest, ybSawWake, ybPostWakeFrames, ybMaxPostWakeJump: Math.round(ybMaxPostWakeJump * 100) / 100, ybJumpBudget: Math.round(ybJumpBudget * 100) / 100}, resizeClampOk, resizeDetail: {beforeX: Math.round(beforeResizeCat.catX), afterX: Math.round(afterResizeCat.catX), afterY: Math.round(afterResizeCat.catY), rawX: String(afterResizeCat.catX), rawY: String(afterResizeCat.catY), eff: afterResizeCat.effectiveState}, pausedOk: pausedState.mode === 'paused' && !pausedState.loopActive && pausedState.targetFps === 0};
      })()
      """
    evalJSON(script) { out in
      rec("equipped", out["equippedOk"] as? Bool == true)
      rec("feed", out["feedOk"] as? Bool == true)
      rec("care", out["careOk"] as? Bool == true)
      rec(
        "soundBubble.muted",
        out["soundBubbleMutedOk"] as? Bool == true,
        "\(out["muteDetail"] ?? [:])"
      )
      let res = out["results"] as? [String: [String: Any]] ?? [:]
      rec(
        "agent.thinking",
        (res["thinking"]?["effective"] as? String == "thinking")
          && ((res["thinking"]?["fps"] as? Double ?? 0) >= 30),
        "\(res["thinking"] ?? [:])"
      )
      rec(
        "agent.streaming",
        (res["streaming"]?["effective"] as? String == "streaming")
          && (res["streaming"]?["fps"] as? Double == 20),
        "\(res["streaming"] ?? [:])"
      )
      rec(
        "agent.tool_running",
        (res["tool_running"]?["effective"] as? String == "tool_running")
          && (res["tool_running"]?["toolYarn"] as? Bool == true),
        "\(res["tool_running"] ?? [:])"
      )
      rec(
        "agent.waiting_approval",
        res["waiting_approval"]?["effective"] as? String == "waiting_approval",
        "\(res["waiting_approval"] ?? [:])"
      )
      rec("agent.completed", res["completed"]?["effective"] as? String == "completed")
      rec("agent.error", res["error"]?["effective"] as? String == "error")
      rec(
        "agent.idle.roam",
        (res["idle"]?["effective"] as? String == "idle")
          && (res["idle"]?["roam"] as? String == "walk"),
        "\(res["idle"] ?? [:])"
      )
      rec(
        "petCat.ack_alert",
        out["alertAcked"] as? Bool == true && (self.lastAckSeq as? Int == 77),
        "lastAckSeq=\(String(describing: self.lastAckSeq))"
      )
      rec(
        "work.drag.dangling",
        out["dragPose"] as? String == "dangling" && out["dropped"] as? Bool == true,
        "dragPose=\(out["dragPose"] ?? "") dropped=\(out["dropped"] ?? false)"
      )
      rec("play.yarn.drag", out["playDrag"] as? Bool == true)
      rec("play.yarn.fade", out["playFade"] as? Bool == true)
      rec("yuanbao.playPacer", out["yuanbaoPlayOk"] as? Bool == true, "\(out["yuanbaoDetail"] ?? [:])")
      rec("work.resize.clampThinking", out["resizeClampOk"] as? Bool == true, "\(out["resizeDetail"] ?? [:])")
      rec("mode.paused", out["pausedOk"] as? Bool == true)
      rec(
        "stillNoGuiInterference",
        !self.panel.isVisible && !self.hitPanel.isVisible && !self.dot.isVisible && !isCursorHidden()
      )
      print("SUMMARY failures=\(failures.count)")
      exit(failures.isEmpty ? 0 : 1)
    }
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    ready = false
    drawn = false
    restore()
    webView.reload()
  }
}

private var singleInstanceLockFD: Int32 = -1

private func acquireCompanionSingleInstanceLock() {
  let args = CommandLine.arguments
  guard args.contains("--companion-stdio"),
    !args.contains("--self-test"),
    !args.contains("--headless")
  else { return }
  let envDir = ProcessInfo.processInfo.environment["TMPDIR"]
  let rawDir = (envDir?.isEmpty == false ? envDir! : NSTemporaryDirectory())
  let lockDir = rawDir.hasSuffix("/") ? String(rawDir.dropLast()) : rawDir
  let lockPath = "\(lockDir)/catcursor-\(getuid()).lock"
  let fd = open(lockPath, O_CREAT | O_RDWR, 0o600)
  guard fd >= 0 else { return }
  if flock(fd, LOCK_EX | LOCK_NB) != 0 {
    let err = errno
    close(fd)
    if err == EWOULDBLOCK || err == EAGAIN {
      exit(2)
    }
    return
  }
  _ = fcntl(fd, F_SETFD, FD_CLOEXEC)
  singleInstanceLockFD = fd
}

acquireCompanionSingleInstanceLock()
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate = App()
app.delegate = delegate
app.run()
