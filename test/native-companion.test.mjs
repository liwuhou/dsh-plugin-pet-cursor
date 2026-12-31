import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import {
  createNativeCompanion,
  detectNativeSupport,
  ensureExecutableBinary,
} from '../src/host/native-companion.mjs'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DARWIN_BIN = path.join(PACKAGE_ROOT, 'bin', 'darwin', 'catcursor')

function waitFor(predicate, timeoutMs = 4000, intervalMs = 20) {
  return new Promise((resolve, reject) => {
    const start = Date.now()
    const check = () => {
      if (predicate()) {
        resolve()
        return
      }
      if (Date.now() - start >= timeoutMs) {
        reject(new Error(`Timed out after ${timeoutMs}ms waiting for condition`))
        return
      }
      setTimeout(check, intervalMs)
    }
    check()
  })
}

function isProcessGone(pid) {
  try {
    process.kill(pid, 0)
    return false
  } catch (err) {
    return err?.code === 'ESRCH'
  }
}

test('detectNativeSupport disables native mode on macOS < 14 and enables on macOS 14+', () => {
  const below14 = detectNativeSupport({
    packageRoot: PACKAGE_ROOT,
    platform: 'darwin',
    arch: 'arm64',
    release: '22.6.0',
  })
  assert.equal(below14.nativeSupported, false)
  assert.equal(below14.fallbackReason, 'macos_below_14')
  assert.equal(below14.binaryPath, null)

  const mac14 = detectNativeSupport({
    packageRoot: PACKAGE_ROOT,
    platform: 'darwin',
    arch: 'arm64',
    release: '23.0.0',
    extraArgs: ['--headless'],
  })
  assert.equal(mac14.nativeSupported, true)
  assert.equal(mac14.fallbackReason, null)
  assert.equal(mac14.binaryPath, DARWIN_BIN)
  assert.deepEqual(mac14.args, [
    '--companion-stdio',
    '--resources',
    path.join(PACKAGE_ROOT, 'Resources'),
    '--headless',
  ])
})

test('real headless darwin companion: ready handshake, bidirectional NDJSON, crash restart, and clean stop with zero orphan', { skip: process.platform !== 'darwin' }, async () => {
  const readyEvents = []
  const configChanged = []
  const ackAlerts = []
  const quickActions = []
  const statsEvents = []

  const companion = createNativeCompanion({
    packageRoot: PACKAGE_ROOT,
    dshHome: fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-nc-')),
    extraArgs: ['--headless'],
    backoffBaseMs: 60,
    backoffMaxMs: 200,
    maxRestarts: 3,
    onReady: (msg) => readyEvents.push(msg),
    onConfigChanged: (msg) => configChanged.push(msg),
    onAckAlert: (seq) => ackAlerts.push(seq),
    onQuickAction: (act) => quickActions.push(act),
    onStats: (msg) => statsEvents.push(msg),
  })

  try {
    assert.equal(companion.nativeSupported, true)
    assert.equal(companion.start(), true)
    await waitFor(() => readyEvents.length === 1)
    assert.equal(readyEvents[0].type, 'ready')
    assert.equal(readyEvents[0].platform, 'darwin')
    const firstPid = companion.pid
    assert.ok(firstPid && firstPid > 0)

    assert.equal(companion.sendConfig({
      mode: 'work',
      coat: 'rabbit',
      scale: 0.78,
      lowPower: false,
      keepPointer: false,
    }), true)
    assert.equal(companion.sendAgent({
      state: 'waiting_approval',
      toolName: 'bash',
      seq: 77,
    }), true)

    assert.equal(companion.sendRaw({
      type: '_test_ui_config',
      mode: 'play',
      coat: 'hamster',
      scale: 1.16,
      lowPower: true,
    }), true)
    await waitFor(() => configChanged.length === 1)
    assert.equal(configChanged[0].coat, 'hamster')
    assert.equal(configChanged[0].mode, 'play')

    assert.equal(companion.sendConfig({
      mode: 'work',
      coat: 'rabbit',
      scale: 0.78,
      lowPower: false,
      keepPointer: false,
    }), true)
    assert.equal(companion.sendAgent({
      state: 'waiting_approval',
      toolName: null,
      seq: 77,
    }), true)
    assert.equal(companion.sendRaw({ type: '_test_pet' }), true)
    await waitFor(() => ackAlerts.length === 1)
    assert.equal(ackAlerts[0], 77)

    assert.equal(companion.sendRaw({ type: '_test_quick_action', action: 'quick_feed' }), true)
    assert.equal(companion.sendRaw({ type: '_test_quick_action', action: 'quick_care' }), true)
    await waitFor(() => quickActions.length === 2)
    assert.deepEqual(quickActions, ['quick_feed', 'quick_care'])

    assert.equal(companion.sendRaw({ type: '_test_stats', fps: 59.5, worstMs: 16.8 }), true)
    await waitFor(() => statsEvents.some(s => s.fps === 59.5))
    assert.equal(statsEvents[0].type, 'stats')

    // Unexpected crash triggers bounded auto-restart
    process.kill(firstPid, 'SIGKILL')
    await waitFor(() => readyEvents.length === 2 && companion.pid !== null && companion.pid !== firstPid, 5000)
    const secondPid = companion.pid
    assert.notEqual(secondPid, firstPid)

    await companion.dispose()
    await waitFor(() => isProcessGone(secondPid), 2000)
    assert.equal(companion.alive, false)
    assert.equal(companion.pid, null)
  } finally {
    await companion.dispose()
  }
})

test('0o755 strip self-heal: writable dir chmod recovery spawns headless companion', { skip: process.platform !== 'darwin' }, async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-chmod-'))
  const dshHome = path.join(tempRoot, 'dsh-home')
  const pkgRoot = path.join(tempRoot, 'pkg')
  const binDir = path.join(pkgRoot, 'bin', 'darwin')
  const resLink = path.join(pkgRoot, 'Resources')

  try {
    fs.mkdirSync(binDir, { recursive: true })
    fs.cpSync(path.join(PACKAGE_ROOT, 'Resources'), resLink, { recursive: true })
    const copiedBin = path.join(binDir, 'catcursor')
    fs.copyFileSync(DARWIN_BIN, copiedBin)
    fs.chmodSync(copiedBin, 0o644)

    assert.throws(() => fs.accessSync(copiedBin, fs.constants.X_OK))

    const ready = []
    const companion = createNativeCompanion({
      packageRoot: pkgRoot,
      dshHome,
      version: '1.3.1',
      extraArgs: ['--headless'],
      onReady: (msg) => ready.push(msg),
    })

    try {
      assert.equal(companion.start(), true)
      await waitFor(() => ready.length === 1)
      assert.equal(companion.executablePath, copiedBin)
      fs.accessSync(copiedBin, fs.constants.X_OK)
    } finally {
      await companion.dispose()
    }
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
})

test('0o755 strip self-heal: read-only dir copies binary to $DSH_HOME/.pet-cursor/bin/<version>/ and spawns copy', { skip: process.platform !== 'darwin' }, async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-ro-'))
  const dshHome = path.join(tempRoot, 'dsh-home')
  const pkgRoot = path.join(tempRoot, 'pkg')
  const binDir = path.join(pkgRoot, 'bin', 'darwin')
  const resDir = path.join(pkgRoot, 'Resources')

  try {
    fs.mkdirSync(binDir, { recursive: true })
    fs.cpSync(path.join(PACKAGE_ROOT, 'Resources'), resDir, { recursive: true })
    const roBin = path.join(binDir, 'catcursor')
    fs.copyFileSync(DARWIN_BIN, roBin)
    fs.chmodSync(roBin, 0o644)

    const roFs = {
      ...fs,
      chmodSync(targetPath, mode) {
        if (targetPath === roBin) {
          const err = new Error('Read-only file system')
          err.code = 'EROFS'
          throw err
        }
        return fs.chmodSync(targetPath, mode)
      },
    }

    const expectedFallback = path.join(dshHome, '.pet-cursor', 'bin', '1.3.1', 'catcursor')
    const healResult = ensureExecutableBinary(roBin, {
      dshHome,
      version: '1.3.1',
      fsImpl: roFs,
    })
    assert.equal(healResult.copied, true)
    assert.equal(healResult.healed, true)
    assert.equal(healResult.executablePath, expectedFallback)
    fs.accessSync(expectedFallback, fs.constants.X_OK)

    // Verify end-to-end spawn via createNativeCompanion from copied fallback binary
    const ready = []
    const companion = createNativeCompanion({
      packageRoot: pkgRoot,
      dshHome,
      version: '1.3.1',
      extraArgs: ['--headless'],
      fsImpl: roFs,
      onReady: (msg) => ready.push(msg),
    })

    try {
      assert.equal(companion.start(), true)
      await waitFor(() => ready.length === 1)
      assert.equal(companion.executablePath, expectedFallback)
    } finally {
      await companion.dispose()
    }
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
})

test('B1: sendConfig includes soundBubble boolean in NDJSON (default true, explicit false)', async () => {
  const written = []
  let activeProc = null

  const companion = createNativeCompanion({
    packageRoot: PACKAGE_ROOT,
    platform: 'darwin',
    release: '23.0.0',
    spawnImpl: () => {
      const proc = new EventEmitter()
      proc.pid = 42424
      proc.stdin = new PassThrough()
      proc.stdout = new PassThrough()
      proc.exitCode = null
      proc.signalCode = null
      proc.stdin.on('data', (chunk) => {
        for (const line of chunk.toString('utf8').split('\n')) {
          if (line.trim()) written.push(JSON.parse(line))
        }
      })
      proc.kill = () => {
        proc.exitCode = 0
        proc.emit('exit', 0, null)
      }
      activeProc = proc
      return proc
    },
  })

  try {
    assert.equal(companion.start(), true)
    assert.equal(companion.sendConfig({
      mode: 'work',
      coat: 'black',
      scale: 0.78,
      lowPower: false,
      keepPointer: false,
      soundBubble: false,
      care: { hunger: 25, cleanliness: 80, vibrant: false, hungry: true, dirty: false },
      supplies: { foodCount: 3, careCount: -2 },
    }), true)
    assert.equal(companion.sendAction({ name: 'care', coat: 'black', itemId: 'groomBrush', cleanlinessGain: 40, staminaGain: 0 }), true)
    assert.equal(companion.sendConfig({
      mode: 'work',
      coat: 'black',
      scale: 0.78,
      lowPower: false,
      keepPointer: false,
    }), true)
    await waitFor(() => written.length >= 3)
    assert.equal(written[0].type, 'config')
    assert.equal(written[0].soundBubble, false)
    assert.deepEqual(written[0].care, { hunger: 25, cleanliness: 80, vibrant: false, hungry: true, dirty: false })
    assert.deepEqual(written[0].supplies, { foodCount: 3, careCount: 0 })
    assert.equal(written[1].type, 'action')
    assert.equal(written[1].name, 'care')
    assert.equal(written[1].itemId, 'groomBrush')
    assert.equal(written[2].type, 'config')
    assert.equal(written[2].soundBubble, true)
  } finally {
    if (activeProc && activeProc.exitCode === null) {
      activeProc.exitCode = 0
      activeProc.emit('exit', 0, null)
    }
    await companion.dispose()
  }
})

test('Arch-S3: exit code 2 stops auto-restart and reports COMPANION_LOCKED', async () => {
  let spawnCount = 0
  const errors = []

  const companion = createNativeCompanion({
    packageRoot: PACKAGE_ROOT,
    platform: 'darwin',
    release: '23.0.0',
    backoffBaseMs: 20,
    backoffMaxMs: 40,
    maxRestarts: 5,
    onError: (err) => errors.push(err),
    spawnImpl: () => {
      spawnCount += 1
      const proc = new EventEmitter()
      proc.pid = 50000 + spawnCount
      proc.stdin = new PassThrough()
      proc.stdout = new PassThrough()
      proc.exitCode = null
      proc.signalCode = null
      proc.kill = () => {}
      setImmediate(() => {
        proc.exitCode = 2
        proc.emit('exit', 2, null)
      })
      return proc
    },
  })

  try {
    assert.equal(companion.start(), true)
    await waitFor(() => errors.length >= 1)
    await new Promise((resolve) => setTimeout(resolve, 150))
    assert.equal(spawnCount, 1)
    assert.equal(companion.restartCount, 0)
    assert.equal(errors[0].code, 'COMPANION_LOCKED')
    assert.equal(errors[0].exitCode, 2)
  } finally {
    await companion.dispose()
  }
})

test('QA-S4: stdout line buffer caps at 64 KiB, drops oversized line, and recovers on next newline', async () => {
  const stats = []
  let activeProc = null

  const companion = createNativeCompanion({
    packageRoot: PACKAGE_ROOT,
    platform: 'darwin',
    release: '23.0.0',
    spawnImpl: () => {
      const proc = new EventEmitter()
      proc.pid = 51001
      proc.stdin = new PassThrough()
      proc.stdout = new PassThrough()
      proc.exitCode = null
      proc.signalCode = null
      proc.kill = () => {
        proc.exitCode = 0
        proc.emit('exit', 0, null)
      }
      activeProc = proc
      return proc
    },
    onStats: (msg) => stats.push(msg),
  })

  try {
    assert.equal(companion.start(), true)
    activeProc.stdout.write(Buffer.alloc(40000, 0x61))
    activeProc.stdout.write(Buffer.alloc(40000, 0x62))
    activeProc.stdout.write('overflow-tail\n{"type":"stats","fps":60,"worstMs":16.2}\n')
    await waitFor(() => stats.length === 1)
    assert.equal(stats[0].fps, 60)
    assert.equal(stats[0].worstMs, 16.2)
  } finally {
    if (activeProc && activeProc.exitCode === null) {
      activeProc.exitCode = 0
      activeProc.emit('exit', 0, null)
    }
    await companion.dispose()
  }
})

test('QA-S4: ready followed by quick crash does not reset restartCount and stops at maxRestarts; stable run resets it', async () => {
  let spawnCount = 0
  let readyCount = 0
  const maxRestarts = 3

  const crashCompanion = createNativeCompanion({
    packageRoot: PACKAGE_ROOT,
    platform: 'darwin',
    release: '23.0.0',
    backoffBaseMs: 15,
    backoffMaxMs: 30,
    maxRestarts,
    stableResetMs: 500,
    onReady: () => { readyCount += 1 },
    spawnImpl: () => {
      spawnCount += 1
      const proc = new EventEmitter()
      proc.pid = 52000 + spawnCount
      proc.stdin = new PassThrough()
      proc.stdout = new PassThrough()
      proc.exitCode = null
      proc.signalCode = null
      proc.kill = () => {}
      setImmediate(() => {
        proc.stdout.write('{"type":"ready","platform":"darwin","arch":"arm64"}\n')
        setTimeout(() => {
          proc.exitCode = 1
          proc.emit('exit', 1, null)
        }, 10)
      })
      return proc
    },
  })

  try {
    assert.equal(crashCompanion.start(), true)
    await waitFor(() => spawnCount === maxRestarts + 1, 2000)
    await new Promise((resolve) => setTimeout(resolve, 160))
    assert.equal(spawnCount, maxRestarts + 1)
    assert.equal(readyCount, maxRestarts + 1)
    assert.equal(crashCompanion.restartCount, maxRestarts)
  } finally {
    await crashCompanion.dispose()
  }

  let stableSpawn = 0
  let stableProc = null
  const stableCompanion = createNativeCompanion({
    packageRoot: PACKAGE_ROOT,
    platform: 'darwin',
    release: '23.0.0',
    backoffBaseMs: 15,
    backoffMaxMs: 30,
    maxRestarts: 3,
    stableResetMs: 80,
    spawnImpl: () => {
      stableSpawn += 1
      const proc = new EventEmitter()
      proc.pid = 53000 + stableSpawn
      proc.stdin = new PassThrough()
      proc.stdout = new PassThrough()
      proc.exitCode = null
      proc.signalCode = null
      proc.kill = () => {
        proc.exitCode = 0
        proc.emit('exit', 0, null)
      }
      stableProc = proc
      if (stableSpawn === 1) {
        setTimeout(() => {
          proc.exitCode = 1
          proc.emit('exit', 1, null)
        }, 10)
      }
      return proc
    },
  })

  try {
    assert.equal(stableCompanion.start(), true)
    await waitFor(() => stableSpawn === 2, 1000)
    assert.equal(stableCompanion.restartCount, 1)
    await waitFor(() => stableCompanion.restartCount === 0, 1000)
    assert.equal(stableCompanion.restartCount, 0)
  } finally {
    if (stableProc && stableProc.exitCode === null) {
      stableProc.exitCode = 0
      stableProc.emit('exit', 0, null)
    }
    await stableCompanion.dispose()
  }
})

test('WinCursor-2: unexpected exit in play mode downgrades lastConfig to work and notifies onUnexpectedExit before restart', async () => {
  function makeMockProc(pid) {
    const proc = new EventEmitter()
    proc.pid = pid
    proc.stdin = new PassThrough()
    proc.stdout = new PassThrough()
    proc.exitCode = null
    proc.signalCode = null
    proc.written = []
    proc.stdin.on('data', (chunk) => {
      for (const line of chunk.toString('utf8').split('\n')) {
        if (line.trim()) proc.written.push(JSON.parse(line))
      }
    })
    proc.kill = () => {
      proc.exitCode = 0
      proc.emit('exit', 0, null)
    }
    return proc
  }

  // Case 1: with onUnexpectedExit callback
  {
    const procs = []
    const events = []
    const companion = createNativeCompanion({
      packageRoot: PACKAGE_ROOT,
      platform: 'darwin',
      release: '23.0.0',
      backoffBaseMs: 30,
      backoffMaxMs: 60,
      onUnexpectedExit: (info) => {
        events.push({ ...info, spawnsAtCallback: procs.length })
      },
      spawnImpl: () => {
        const proc = makeMockProc(61000 + procs.length)
        procs.push(proc)
        return proc
      },
    })

    try {
      assert.equal(companion.start(), true)
      procs[0].stdout.write('{"type":"ready","platform":"darwin","arch":"arm64"}\n')
      await waitFor(() => companion.ready)
      assert.equal(companion.sendConfig({
        mode: 'play',
        coat: 'orange',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      }), true)
      await waitFor(() => procs[0].written.some((m) => m.type === 'config' && m.mode === 'play'))

      procs[0].exitCode = 1
      procs[0].emit('exit', 1, null)

      assert.equal(events.length, 1)
      assert.deepEqual(events[0], { code: 1, signal: null, previousMode: 'play', spawnsAtCallback: 1 })

      await waitFor(() => procs.length === 2, 1000)
      procs[1].stdout.write('{"type":"ready","platform":"darwin","arch":"arm64"}\n')
      await waitFor(() => procs[1].written.some((m) => m.type === 'config'))
      const replayed = procs[1].written.find((m) => m.type === 'config')
      assert.equal(replayed.mode, 'work')
      assert.equal(replayed.coat, 'orange')
      assert.equal(procs[1].written.some((m) => m.type === 'config' && m.mode === 'play'), false)
    } finally {
      await companion.dispose()
    }
  }

  // Case 2: standalone without onUnexpectedExit
  {
    const procs = []
    const companion = createNativeCompanion({
      packageRoot: PACKAGE_ROOT,
      platform: 'darwin',
      release: '23.0.0',
      backoffBaseMs: 30,
      backoffMaxMs: 60,
      spawnImpl: () => {
        const proc = makeMockProc(62000 + procs.length)
        procs.push(proc)
        return proc
      },
    })

    try {
      assert.equal(companion.start(), true)
      procs[0].stdout.write('{"type":"ready","platform":"darwin","arch":"arm64"}\n')
      await waitFor(() => companion.ready)
      companion.sendConfig({
        mode: 'play',
        coat: 'orange',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      })
      await waitFor(() => procs[0].written.some((m) => m.type === 'config' && m.mode === 'play'))

      procs[0].exitCode = 1
      procs[0].emit('exit', 1, null)

      await waitFor(() => procs.length === 2, 1000)
      procs[1].stdout.write('{"type":"ready","platform":"darwin","arch":"arm64"}\n')
      await waitFor(() => procs[1].written.some((m) => m.type === 'config'))
      const replayed = procs[1].written.find((m) => m.type === 'config')
      assert.equal(replayed.mode, 'work')
      assert.equal(procs[1].written.some((m) => m.type === 'config' && m.mode === 'play'), false)
    } finally {
      await companion.dispose()
    }
  }

  // Case 3: config_changed tray-menu transition to play
  {
    const procs = []
    const events = []
    const cfgSeen = []
    const companion = createNativeCompanion({
      packageRoot: PACKAGE_ROOT,
      platform: 'darwin',
      release: '23.0.0',
      backoffBaseMs: 30,
      backoffMaxMs: 60,
      onConfigChanged: (msg) => cfgSeen.push(msg),
      onUnexpectedExit: (info) => events.push(info),
      spawnImpl: () => {
        const proc = makeMockProc(63000 + procs.length)
        procs.push(proc)
        return proc
      },
    })

    try {
      assert.equal(companion.start(), true)
      procs[0].stdout.write('{"type":"ready","platform":"darwin","arch":"arm64"}\n')
      await waitFor(() => companion.ready)
      companion.sendConfig({
        mode: 'work',
        coat: 'orange',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      })
      await waitFor(() => procs[0].written.some((m) => m.type === 'config' && m.mode === 'work'))

      procs[0].stdout.write('{"type":"config_changed","mode":"play","coat":"orange","scale":0.78,"lowPower":false,"soundBubble":true}\n')
      await waitFor(() => cfgSeen.length === 1)

      procs[0].exitCode = 1
      procs[0].emit('exit', 1, null)

      assert.equal(events.length, 1)
      assert.equal(events[0].previousMode, 'play')

      await waitFor(() => procs.length === 2, 1000)
      procs[1].stdout.write('{"type":"ready","platform":"darwin","arch":"arm64"}\n')
      await waitFor(() => procs[1].written.some((m) => m.type === 'config'))
      const replayed = procs[1].written.find((m) => m.type === 'config')
      assert.equal(replayed.mode, 'work')
    } finally {
      await companion.dispose()
    }
  }
})

test('WinCursor-2: win32 unexpected exit in play mode spawns --restore before restart timer and survives restore errors', async () => {
  const mockFs = { ...fs, existsSync: () => true, accessSync: () => {} }

  function makeMockProc(pid) {
    const proc = new EventEmitter()
    proc.pid = pid
    proc.stdin = new PassThrough()
    proc.stdout = new PassThrough()
    proc.exitCode = null
    proc.signalCode = null
    proc.written = []
    proc.unrefCalled = false
    proc.unref = () => { proc.unrefCalled = true }
    proc.stdin.on('data', (chunk) => {
      for (const line of chunk.toString('utf8').split('\n')) {
        if (line.trim()) proc.written.push(JSON.parse(line))
      }
    })
    proc.kill = () => {
      proc.exitCode = 0
      proc.emit('exit', 0, null)
    }
    return proc
  }

  // Sub-case A: --restore runs synchronously before restart timer and async error is handled safely
  {
    const calls = []
    const companion = createNativeCompanion({
      packageRoot: PACKAGE_ROOT,
      platform: 'win32',
      arch: 'x64',
      fsImpl: mockFs,
      backoffBaseMs: 80,
      backoffMaxMs: 120,
      spawnImpl: (cmd, args, opts) => {
        const proc = makeMockProc(64000 + calls.length)
        calls.push({ cmd, args, opts, proc })
        return proc
      },
    })

    try {
      assert.equal(companion.start(), true)
      assert.equal(calls.length, 1)
      const firstProc = calls[0].proc
      firstProc.stdout.write('{"type":"ready","platform":"win32","arch":"x64","cursorMode":"system"}\n')
      await waitFor(() => companion.ready)
      companion.sendConfig({
        mode: 'play',
        coat: 'black',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      })
      await waitFor(() => firstProc.written.some((m) => m.type === 'config' && m.mode === 'play'))

      firstProc.exitCode = 1
      firstProc.emit('exit', 1, null)

      assert.equal(calls.length, 2)
      assert.equal(calls[1].cmd, companion.executablePath)
      assert.deepEqual(calls[1].args, ['--restore'])
      assert.deepEqual(calls[1].opts, { stdio: 'ignore', windowsHide: true })
      assert.equal(calls[1].proc.unrefCalled, true)

      assert.doesNotThrow(() => {
        calls[1].proc.emit('error', new Error('mock restore err'))
      })

      await waitFor(() => calls.length === 3, 1000)
      assert.deepEqual(calls[2].args, ['--companion-stdio'])
      calls[2].proc.stdout.write('{"type":"ready","platform":"win32","arch":"x64","cursorMode":"system"}\n')
      await waitFor(() => calls[2].proc.written.some((m) => m.type === 'config'))
      assert.equal(calls[2].proc.written.find((m) => m.type === 'config').mode, 'work')
    } finally {
      await companion.dispose()
    }
  }

  // Sub-case B: synchronous throw from --restore spawn does not block onUnexpectedExit or restart
  {
    const calls = []
    const events = []
    const procs = []
    const companion = createNativeCompanion({
      packageRoot: PACKAGE_ROOT,
      platform: 'win32',
      arch: 'x64',
      fsImpl: mockFs,
      backoffBaseMs: 40,
      backoffMaxMs: 80,
      onUnexpectedExit: (info) => events.push(info),
      spawnImpl: (cmd, args, opts) => {
        calls.push({ cmd, args, opts })
        if (args[0] === '--restore') {
          throw new Error('ENOENT mock restore')
        }
        const proc = makeMockProc(65100 + procs.length)
        procs.push(proc)
        return proc
      },
    })

    try {
      assert.equal(companion.start(), true)
      procs[0].stdout.write('{"type":"ready","platform":"win32","arch":"x64"}\n')
      await waitFor(() => companion.ready)
      companion.sendConfig({
        mode: 'play',
        coat: 'orange',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      })
      await waitFor(() => procs[0].written.some((m) => m.type === 'config' && m.mode === 'play'))

      assert.doesNotThrow(() => {
        procs[0].exitCode = 1
        procs[0].emit('exit', 1, null)
      })
      assert.equal(events.length, 1)
      assert.equal(events[0].previousMode, 'play')
      assert.equal(calls.filter((c) => c.args[0] === '--restore').length, 1)

      await waitFor(() => procs.length === 2, 1000)
      procs[1].stdout.write('{"type":"ready","platform":"win32","arch":"x64"}\n')
      await waitFor(() => procs[1].written.some((m) => m.type === 'config'))
      assert.equal(procs[1].written.find((m) => m.type === 'config').mode, 'work')
    } finally {
      await companion.dispose()
    }
  }
})

test('WinCursor-2 non-regression: work-mode crash skips --restore; intentional stop/dispose in play mode preserves play and skips --restore', async () => {
  const mockFs = { ...fs, existsSync: () => true, accessSync: () => {} }

  function makeMockProc(pid) {
    const proc = new EventEmitter()
    proc.pid = pid
    proc.stdin = new PassThrough()
    proc.stdout = new PassThrough()
    proc.exitCode = null
    proc.signalCode = null
    proc.written = []
    proc.stdin.on('data', (chunk) => {
      for (const line of chunk.toString('utf8').split('\n')) {
        if (line.trim()) {
          const msg = JSON.parse(line)
          proc.written.push(msg)
          if (msg.type === 'quit' && proc.exitCode === null) {
            proc.exitCode = 0
            setImmediate(() => proc.emit('exit', 0, null))
          }
        }
      }
    })
    proc.kill = () => {
      if (proc.exitCode === null) {
        proc.exitCode = 0
        proc.emit('exit', 0, null)
      }
    }
    return proc
  }

  // Sub-case A: work-mode crash skips --restore
  {
    const calls = []
    const events = []
    const procs = []
    const companion = createNativeCompanion({
      packageRoot: PACKAGE_ROOT,
      platform: 'win32',
      arch: 'x64',
      fsImpl: mockFs,
      backoffBaseMs: 30,
      backoffMaxMs: 60,
      onUnexpectedExit: (info) => events.push(info),
      spawnImpl: (cmd, args, opts) => {
        calls.push({ cmd, args, opts })
        const proc = makeMockProc(66000 + procs.length)
        procs.push(proc)
        return proc
      },
    })

    try {
      assert.equal(companion.start(), true)
      procs[0].stdout.write('{"type":"ready","platform":"win32","arch":"x64"}\n')
      await waitFor(() => companion.ready)
      companion.sendConfig({
        mode: 'work',
        coat: 'black',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      })
      await waitFor(() => procs[0].written.some((m) => m.type === 'config' && m.mode === 'work'))

      procs[0].exitCode = 1
      procs[0].emit('exit', 1, null)

      assert.equal(calls.some((c) => c.args[0] === '--restore'), false)
      assert.deepEqual(events, [{ code: 1, signal: null, previousMode: 'work' }])

      await waitFor(() => procs.length === 2, 1000)
      procs[1].stdout.write('{"type":"ready","platform":"win32","arch":"x64"}\n')
      await waitFor(() => procs[1].written.some((m) => m.type === 'config'))
      assert.equal(procs[1].written.find((m) => m.type === 'config').mode, 'work')
    } finally {
      await companion.dispose()
    }
  }

  // Sub-case B: intentional stop/dispose in play mode preserves play and skips --restore
  {
    const calls = []
    const events = []
    const procs = []
    const companion = createNativeCompanion({
      packageRoot: PACKAGE_ROOT,
      platform: 'win32',
      arch: 'x64',
      fsImpl: mockFs,
      backoffBaseMs: 30,
      backoffMaxMs: 60,
      onUnexpectedExit: (info) => events.push(info),
      spawnImpl: (cmd, args, opts) => {
        calls.push({ cmd, args, opts })
        const proc = makeMockProc(67000 + procs.length)
        procs.push(proc)
        return proc
      },
    })

    try {
      assert.equal(companion.start(), true)
      procs[0].stdout.write('{"type":"ready","platform":"win32","arch":"x64"}\n')
      await waitFor(() => companion.ready)
      companion.sendConfig({
        mode: 'play',
        coat: 'pug',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      })
      await waitFor(() => procs[0].written.some((m) => m.type === 'config' && m.mode === 'play'))

      await companion.stop()
      assert.equal(calls.some((c) => c.args[0] === '--restore'), false)
      assert.equal(events.length, 0)

      assert.equal(companion.start(), true)
      procs[1].stdout.write('{"type":"ready","platform":"win32","arch":"x64"}\n')
      await waitFor(() => procs[1].written.some((m) => m.type === 'config'))
      assert.equal(procs[1].written.find((m) => m.type === 'config').mode, 'play')

      await companion.dispose()
      assert.equal(calls.some((c) => c.args[0] === '--restore'), false)
      assert.equal(events.length, 0)
    } finally {
      await companion.dispose()
    }
  }
})
