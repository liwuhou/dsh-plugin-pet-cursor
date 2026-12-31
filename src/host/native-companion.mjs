import { spawn as nodeSpawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const DEFAULT_STOP_TIMEOUT_MS = 1200
const DEFAULT_KILL_GRACE_MS = 500
const DEFAULT_BACKOFF_BASE_MS = 500
const DEFAULT_BACKOFF_MAX_MS = 10000
const DEFAULT_MAX_RESTARTS = 5
const DEFAULT_STABLE_RESET_MS = 5000
const MAX_STDOUT_LINE_BYTES = 65536
const RETRYABLE_CHMOD_CODES = new Set(['EACCES', 'EROFS', 'EPERM'])

export function detectNativeSupport(options = {}) {
  const {
    packageRoot,
    platform = os.platform(),
    arch = os.arch(),
    release = os.release(),
    extraArgs = [],
    fsImpl = fs,
  } = options

  if (!packageRoot) {
    return { nativeSupported: false, fallbackReason: 'missing_package_root', binaryPath: null, args: [] }
  }

  if (platform === 'darwin') {
    const major = Number.parseInt(String(release).split('.')[0], 10)
    if (!Number.isFinite(major) || major < 23) {
      return { nativeSupported: false, fallbackReason: 'macos_below_14', binaryPath: null, args: [] }
    }
    const binaryPath = path.join(packageRoot, 'bin', 'darwin', 'catcursor')
    if (!fsImpl.existsSync(binaryPath)) {
      return { nativeSupported: false, fallbackReason: 'binary_missing', binaryPath, args: [] }
    }
    return {
      nativeSupported: true,
      fallbackReason: null,
      binaryPath,
      args: ['--companion-stdio', '--resources', path.join(packageRoot, 'Resources'), ...extraArgs],
    }
  }

  if (platform === 'win32') {
    if (arch !== 'x64') {
      return { nativeSupported: false, fallbackReason: 'unsupported_arch', binaryPath: null, args: [] }
    }
    const binaryPath = path.join(packageRoot, 'bin', 'win32-x64', 'CatCursor.exe')
    if (!fsImpl.existsSync(binaryPath)) {
      return { nativeSupported: false, fallbackReason: 'binary_missing', binaryPath, args: [] }
    }
    return {
      nativeSupported: true,
      fallbackReason: null,
      binaryPath,
      args: ['--companion-stdio', ...extraArgs],
    }
  }

  return { nativeSupported: false, fallbackReason: 'unsupported_platform', binaryPath: null, args: [] }
}

function sha256File(filePath, fsImpl) {
  return createHash('sha256').update(fsImpl.readFileSync(filePath)).digest('hex')
}

function isExecutable(filePath, fsImpl) {
  try {
    fsImpl.accessSync(filePath, fs.constants.X_OK)
    return true
  } catch {
    return false
  }
}

export function ensureExecutableBinary(binaryPath, options = {}) {
  const {
    dshHome,
    version = '1.7.0',
    platform = os.platform(),
    fsImpl = fs,
  } = options

  if (platform === 'win32') {
    return { executablePath: binaryPath, copied: false, healed: false }
  }

  if (isExecutable(binaryPath, fsImpl)) {
    return { executablePath: binaryPath, copied: false, healed: false }
  }

  try {
    fsImpl.chmodSync(binaryPath, 0o755)
    if (isExecutable(binaryPath, fsImpl)) {
      return { executablePath: binaryPath, copied: false, healed: true }
    }
  } catch (error) {
    if (!RETRYABLE_CHMOD_CODES.has(error?.code)) {
      throw error
    }
  }

  if (!dshHome) {
    throw new Error(`Binary ${binaryPath} lacks execute permission and no dshHome is available for copy fallback`)
  }

  const targetDir = path.join(dshHome, '.pet-cursor', 'bin', String(version))
  const targetPath = path.join(targetDir, path.basename(binaryPath))
  fsImpl.mkdirSync(targetDir, { recursive: true })

  if (fsImpl.existsSync(targetPath)) {
    const srcStat = fsImpl.statSync(binaryPath)
    const dstStat = fsImpl.statSync(targetPath)
    if (srcStat.size === dstStat.size && sha256File(binaryPath, fsImpl) === sha256File(targetPath, fsImpl)) {
      if (!isExecutable(targetPath, fsImpl)) {
        fsImpl.chmodSync(targetPath, 0o755)
      }
      if (isExecutable(targetPath, fsImpl)) {
        return { executablePath: targetPath, copied: true, healed: true }
      }
    }
  }

  const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`
  try {
    fsImpl.copyFileSync(binaryPath, tmpPath)
    fsImpl.chmodSync(tmpPath, 0o755)
    fsImpl.renameSync(tmpPath, targetPath)
  } catch (error) {
    try {
      if (fsImpl.existsSync(tmpPath)) fsImpl.unlinkSync(tmpPath)
    } catch {
      // Ignore temp file cleanup error.
    }
    throw error
  }

  fsImpl.accessSync(targetPath, fs.constants.X_OK)
  return { executablePath: targetPath, copied: true, healed: true }
}

function writeLine(proc, payload) {
  if (!proc?.stdin || proc.stdin.destroyed || proc.stdin.writableEnded) return false
  try {
    proc.stdin.write(`${JSON.stringify(payload)}\n`)
    return true
  } catch {
    return false
  }
}

export function createNativeCompanion(options = {}) {
  const {
    packageRoot,
    dshHome,
    version = '1.7.0',
    platform = os.platform(),
    arch = os.arch(),
    release = os.release(),
    extraArgs = [],
    fsImpl = fs,
    spawnImpl = nodeSpawn,
    stopTimeoutMs = DEFAULT_STOP_TIMEOUT_MS,
    killGraceMs = DEFAULT_KILL_GRACE_MS,
    backoffBaseMs = DEFAULT_BACKOFF_BASE_MS,
    backoffMaxMs = DEFAULT_BACKOFF_MAX_MS,
    maxRestarts = DEFAULT_MAX_RESTARTS,
    stableResetMs = DEFAULT_STABLE_RESET_MS,
    onReady,
    onConfigChanged,
    onAckAlert,
    onQuickAction,
    onStats,
    onAliveChange,
    onUnexpectedExit,
    onError,
  } = options

  const support = detectNativeSupport({ packageRoot, platform, arch, release, extraArgs, fsImpl })

  let child = null
  let alive = false
  let ready = false
  let disposed = false
  let intentionalStop = false
  let restartCount = 0
  let restartTimer = null
  let stableTimer = null
  let lastConfig = null
  let lastAgent = null
  let resolvedExecutable = null
  let stdoutBuffer = Buffer.alloc(0)
  let discardingOversizedLine = false
  let stopPromise = null
  let currentExitPromise = null

  function setAlive(next) {
    if (alive === next) return
    alive = next
    onAliveChange?.(alive)
  }

  function clearRestartTimer() {
    if (restartTimer !== null) {
      clearTimeout(restartTimer)
      restartTimer = null
    }
  }

  function clearStableTimer() {
    if (stableTimer !== null) {
      clearTimeout(stableTimer)
      stableTimer = null
    }
  }

  function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return
    switch (msg.type) {
      case 'ready':
        ready = true
        if (lastConfig) writeLine(child, { type: 'config', ...lastConfig })
        if (lastAgent) {
          writeLine(child, {
            type: 'agent',
            state: lastAgent.state,
            toolName: lastAgent.toolName ?? null,
            seq: lastAgent.seq ?? 0,
          })
        }
        onReady?.(msg)
        break
      case 'config_changed':
        if (msg.mode === 'work' || msg.mode === 'play' || msg.mode === 'paused') {
          lastConfig = lastConfig ? { ...lastConfig, mode: msg.mode } : { mode: msg.mode }
        }
        onConfigChanged?.(msg)
        break
      case 'ack_alert':
        onAckAlert?.(msg.seq)
        break
      case 'quick_action':
        if (msg.action === 'quick_feed' || msg.action === 'quick_care') {
          onQuickAction?.(msg.action)
        }
        break
      case 'stats':
        onStats?.(msg)
        break
      default:
        break
    }
  }

  function onStdoutChunk(chunk) {
    let data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8')
    while (data.length > 0) {
      if (discardingOversizedLine) {
        const nl = data.indexOf(0x0a)
        if (nl < 0) return
        discardingOversizedLine = false
        data = data.subarray(nl + 1)
        continue
      }
      const nl = data.indexOf(0x0a)
      if (nl < 0) {
        if (stdoutBuffer.length + data.length > MAX_STDOUT_LINE_BYTES) {
          stdoutBuffer = Buffer.alloc(0)
          discardingOversizedLine = true
        } else {
          stdoutBuffer = stdoutBuffer.length > 0 ? Buffer.concat([stdoutBuffer, data]) : Buffer.from(data)
        }
        return
      }
      const part = data.subarray(0, nl)
      data = data.subarray(nl + 1)
      const totalLen = stdoutBuffer.length + part.length
      if (totalLen > MAX_STDOUT_LINE_BYTES) {
        stdoutBuffer = Buffer.alloc(0)
        continue
      }
      const lineBuf = stdoutBuffer.length > 0 ? Buffer.concat([stdoutBuffer, part], totalLen) : part
      stdoutBuffer = Buffer.alloc(0)
      const line = lineBuf.toString('utf8').trim()
      if (line.length > 0) {
        try {
          handleMessage(JSON.parse(line))
        } catch {
          // Ignore malformed stdout lines from companion.
        }
      }
    }
  }

  function scheduleRestart() {
    if (disposed || intentionalStop || !support.nativeSupported) return
    if (restartCount >= maxRestarts) return
    clearRestartTimer()
    const delay = Math.min(backoffMaxMs, backoffBaseMs * (2 ** restartCount))
    restartCount += 1
    restartTimer = setTimeout(() => {
      restartTimer = null
      if (!disposed && !intentionalStop) {
        start()
      }
    }, delay)
    if (typeof restartTimer?.unref === 'function') restartTimer.unref()
  }

  function start() {
    if (disposed || !support.nativeSupported) return false
    if (child) return true
    intentionalStop = false
    clearRestartTimer()

    let healed
    try {
      healed = ensureExecutableBinary(support.binaryPath, { dshHome, version, platform, fsImpl })
    } catch (error) {
      onError?.(error)
      return false
    }
    resolvedExecutable = healed.executablePath

    const proc = spawnImpl(healed.executablePath, support.args, {
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    })
    child = proc
    ready = false
    stdoutBuffer = Buffer.alloc(0)
    discardingOversizedLine = false
    clearStableTimer()
    if (Number.isFinite(stableResetMs) && stableResetMs > 0) {
      stableTimer = setTimeout(() => {
        stableTimer = null
        if (child === proc && !disposed && !intentionalStop) {
          restartCount = 0
        }
      }, stableResetMs)
      if (typeof stableTimer?.unref === 'function') stableTimer.unref()
    }
    setAlive(true)

    let resolveExit
    currentExitPromise = new Promise((resolve) => {
      resolveExit = resolve
    })

    proc.stdout?.on('data', onStdoutChunk)
    proc.stdin?.on('error', () => {
      // Child may exit concurrently while writing NDJSON.
    })
    proc.on('error', (error) => {
      onError?.(error)
    })
    proc.on('exit', (code, signal) => {
      clearStableTimer()
      proc.stdout?.off('data', onStdoutChunk)
      if (child === proc) {
        child = null
        ready = false
        setAlive(false)
      }
      resolveExit()
      if (code === 2) {
        onError?.(Object.assign(
          new Error('Native companion exited with code 2 (single-instance lock held); stopping auto-restart'),
          { code: 'COMPANION_LOCKED', exitCode: 2 }
        ))
        return
      }
      if (!intentionalStop && !disposed) {
        const previousMode = lastConfig?.mode ?? null
        if (previousMode === 'play') {
          lastConfig = { ...lastConfig, mode: 'work' }
          if (platform === 'win32' && resolvedExecutable) {
            try {
              const restoreProc = spawnImpl(resolvedExecutable, ['--restore'], {
                stdio: 'ignore',
                windowsHide: true,
              })
              restoreProc?.on?.('error', () => {})
              restoreProc?.unref?.()
            } catch {
              // Ignore restore fallback errors so the host stays healthy.
            }
          }
        }
        onUnexpectedExit?.({ code, signal, previousMode })
        scheduleRestart()
      }
    })

    return true
  }

  function stop() {
    intentionalStop = true
    clearRestartTimer()
    clearStableTimer()
    if (stopPromise) return stopPromise
    const proc = child
    if (!proc) return Promise.resolve()

    const exitPromise = currentExitPromise ?? new Promise((resolve) => proc.once('exit', resolve))
    stopPromise = (async () => {
      writeLine(proc, { type: 'quit' })
      try {
        if (proc.stdin && !proc.stdin.destroyed && !proc.stdin.writableEnded) {
          proc.stdin.end()
        }
      } catch {
        // Ignore broken pipe during shutdown.
      }

      const waitWithTimeout = (ms) => new Promise((resolve) => {
        let settled = false
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true
            resolve(false)
          }
        }, ms)
        if (typeof timer?.unref === 'function') timer.unref()
        exitPromise.then(() => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            resolve(true)
          }
        })
      })

      const exitedGracefully = await waitWithTimeout(stopTimeoutMs)
      if (!exitedGracefully && proc.exitCode === null && proc.signalCode === null) {
        try {
          proc.kill('SIGTERM')
        } catch {
          // Process already exited.
        }
        const exitedAfterTerm = await waitWithTimeout(killGraceMs)
        if (!exitedAfterTerm && proc.exitCode === null && proc.signalCode === null) {
          try {
            proc.kill('SIGKILL')
          } catch {
            // Process already exited.
          }
          await waitWithTimeout(killGraceMs)
        }
      }

      if (child === proc) {
        child = null
        ready = false
        setAlive(false)
      }
    })().finally(() => {
      stopPromise = null
    })

    return stopPromise
  }

  return {
    get nativeSupported() { return support.nativeSupported },
    get fallbackReason() { return support.fallbackReason },
    get binaryPath() { return support.binaryPath },
    get executablePath() { return resolvedExecutable },
    get args() { return support.args },
    get alive() { return alive },
    get ready() { return ready },
    get pid() { return child?.pid ?? null },
    get restartCount() { return restartCount },
    start,
    stop,
    sendConfig(cfg) {
      if (!cfg) return false
      lastConfig = {
        mode: cfg.mode,
        coat: cfg.coat,
        ...(cfg.equipped ? { equipped: { ...cfg.equipped } } : {}),
        ...(cfg.care ? {
          care: {
            hunger: cfg.care.hunger,
            cleanliness: cfg.care.cleanliness,
            vibrant: Boolean(cfg.care.vibrant),
            hungry: Boolean(cfg.care.hungry),
            dirty: Boolean(cfg.care.dirty),
          },
        } : {}),
        ...(cfg.supplies ? {
          supplies: {
            foodCount: Number.isSafeInteger(cfg.supplies.foodCount) && cfg.supplies.foodCount > 0 ? cfg.supplies.foodCount : 0,
            careCount: Number.isSafeInteger(cfg.supplies.careCount) && cfg.supplies.careCount > 0 ? cfg.supplies.careCount : 0,
          },
        } : {}),
        scale: cfg.scale,
        lowPower: Boolean(cfg.lowPower),
        keepPointer: Boolean(cfg.keepPointer),
        soundBubble: cfg.soundBubble !== false,
      }
      if (!child) return false
      return writeLine(child, { type: 'config', ...lastConfig })
    },
    sendAction(action) {
      if (!child || (action?.name !== 'feed' && action?.name !== 'care')) return false
      return writeLine(child, { ...action, type: 'action' })
    },
    sendAgent(agentState) {
      if (!agentState) return false
      lastAgent = {
        state: agentState.state,
        toolName: agentState.toolName ?? null,
        seq: agentState.seq ?? 0,
      }
      if (!child) return false
      return writeLine(child, { type: 'agent', ...lastAgent })
    },
    sendRaw(payload) {
      if (!child || !payload || typeof payload !== 'object') return false
      return writeLine(child, payload)
    },
    async dispose() {
      disposed = true
      clearRestartTimer()
      clearStableTimer()
      await stop()
    },
  }
}
