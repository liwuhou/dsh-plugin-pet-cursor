import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import {
  COATS,
  createCatCursorHost,
  handleAssetRequest,
} from '../src/host/index.mjs'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function createMockCtx() {
  const routes = new Map()
  const listeners = new Map()

  return {
    routes,
    connection: {
      fetch: {
        register(route) {
          assert.match(route.path, /^\/api\/[A-Za-z0-9_$.-]+(?:\/[A-Za-z0-9_$.-]+)*$/)
          assert.equal(routes.has(route.path), false, `duplicate route: ${route.path}`)
          routes.set(route.path, route)
          return async () => {
            routes.delete(route.path)
          }
        },
      },
    },
    on(event, handler, options) {
      let list = listeners.get(event)
      if (!list) {
        list = []
        listeners.set(event, list)
      }
      list.push({ handler, options })
      return () => {
        const idx = list.findIndex((item) => item.handler === handler)
        if (idx >= 0) list.splice(idx, 1)
      }
    },
    emit(event, ...args) {
      for (const item of [...(listeners.get(event) ?? [])]) {
        item.handler(...args)
      }
    },
    async waterfall(event, payload, next) {
      const list = listeners.get(event) ?? []
      const run = (i) => (i >= list.length ? next() : list[i].handler(payload, () => run(i + 1)))
      return run(0)
    },
  }
}

function createFakeCompanion(nativeSupported = true, fallbackReason = null) {
  const sentConfigs = []
  const sentAgents = []
  const handlers = { onConfigChanged: null, onAckAlert: null }
  let alive = false

  return {
    sentConfigs,
    sentAgents,
    handlers,
    get nativeSupported() { return nativeSupported },
    get fallbackReason() { return fallbackReason },
    get alive() { return alive },
    start() { alive = nativeSupported; return nativeSupported },
    async stop() { alive = false },
    sendConfig(cfg) { sentConfigs.push({ ...cfg }); return true },
    sendAgent(st) { sentAgents.push({ ...st }); return true },
    async dispose() { alive = false },
  }
}

async function readSseMessage(reader, decoder, state) {
  while (true) {
    const boundary = state.buffer.indexOf('\n\n')
    if (boundary >= 0) {
      const frame = state.buffer.slice(0, boundary)
      state.buffer = state.buffer.slice(boundary + 2)
      const dataLine = frame.split('\n').find((line) => line.startsWith('data:'))
      if (dataLine) return JSON.parse(dataLine.slice(5).trim())
      continue
    }
    const { value, done } = await reader.read()
    if (done) throw new Error('SSE stream ended unexpectedly')
    state.buffer += decoder.decode(value, { stream: true })
  }
}

test('config persistence, corrupted JSON normalization, and macOS < 14 window fallback', async () => {
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-host-'))
  try {
    const configPath = path.join(dshHome, 'pet-cursor.json')
    fs.writeFileSync(configPath, '{broken json', 'utf8')

    const ctx1 = createMockCtx()
    const comp1 = createFakeCompanion(true, null)
    const host1 = createCatCursorHost(ctx1, { packageRoot: PACKAGE_ROOT, dshHome, companion: comp1 })
    assert.deepEqual(host1.getConfig(), {
      mode: 'work',
      scope: 'screen',
      coat: 'black',
      scale: 0.78,
      lowPower: false,
      keepPointer: false,
      soundBubble: true,
      devMode: false,
    })

    const patchRes = await ctx1.routes.get('/api/pet-cursor/config').fetch(
      new Request('http://dsh.internal/api/pet-cursor/config', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ coat: 'dachshund', scale: 1.16, mode: 'play', lowPower: true }),
      })
    )
    assert.equal(patchRes.status, 200)
    await host1.dispose()

    // Reload from disk with valid config
    const ctx2 = createMockCtx()
    const comp2 = createFakeCompanion(true, null)
    const host2 = createCatCursorHost(ctx2, { packageRoot: PACKAGE_ROOT, dshHome, companion: comp2 })
    assert.equal(host2.getConfig().coat, 'dachshund')
    assert.equal(host2.getConfig().scale, 1.16)
    assert.equal(host2.getConfig().mode, 'play')
    assert.equal(host2.getConfig().lowPower, true)
    await host2.dispose()

    // Corrupted coat on disk normalizes to 'black'
    fs.writeFileSync(configPath, JSON.stringify({ coat: 'dragon', mode: 'bad', scope: 'screen' }), 'utf8')
    const ctx3 = createMockCtx()
    const host3 = createCatCursorHost(ctx3, {
      packageRoot: PACKAGE_ROOT,
      dshHome,
      platform: 'darwin',
      release: '22.6.0',
    })
    assert.equal(host3.nativeSupported, false)
    assert.equal(host3.fallbackReason, 'macos_below_14')
    assert.equal(host3.getConfig().coat, 'black')
    assert.equal(host3.getConfig().mode, 'work')
    assert.equal(host3.getConfig().scope, 'window')
    await host3.dispose()
  } finally {
    fs.rmSync(dshHome, { recursive: true, force: true })
  }
})

test('POST /api/pet-cursor/config accepts all 10 valid coats and rejects invalid values with HTTP 400', async () => {
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-coats-'))
  try {
    const ctx = createMockCtx()
    const companion = createFakeCompanion(true, null)
    const host = createCatCursorHost(ctx, { packageRoot: PACKAGE_ROOT, dshHome, companion })
    const route = ctx.routes.get('/api/pet-cursor/config')

    assert.equal(COATS.length, 10)
    assert.ok(COATS.includes('wubai'))
    for (const coat of COATS) {
      const res = await route.fetch(new Request('http://dsh.internal/api/pet-cursor/config', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ coat }),
      }))
      assert.equal(res.status, 200, `expected 200 for coat=${coat}`)
      const body = await res.json()
      assert.equal(body.config.coat, coat)
    }

    const invalidPayloads = [
      { coat: 'calico' },
      { coat: '' },
      { coat: 123 },
      { mode: 'sleep' },
      { scope: 'desktop' },
      { scale: 0.99 },
      { lowPower: 'yes' },
      [],
      'not-an-object',
    ]
    for (const payload of invalidPayloads) {
      const res = await route.fetch(new Request('http://dsh.internal/api/pet-cursor/config', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      }))
      assert.equal(res.status, 400, `expected 400 for payload=${JSON.stringify(payload)}`)
    }

    const badJson = await route.fetch(new Request('http://dsh.internal/api/pet-cursor/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{invalid',
    }))
    assert.equal(badJson.status, 400)
    // Last valid coat ('wubai') must remain untouched after rejected requests
    assert.equal(host.getConfig().coat, 'wubai')
    await host.dispose()
  } finally {
    fs.rmSync(dshHome, { recursive: true, force: true })
  }
})

test('SSE events send initial full snapshot, incremental updates, and clean up on abort', async () => {
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-sse-'))
  try {
    const ctx = createMockCtx()
    const companion = createFakeCompanion(true, null)
    const host = createCatCursorHost(ctx, { packageRoot: PACKAGE_ROOT, dshHome, companion, keepaliveMs: 0 })
    const abort = new AbortController()
    const eventsRoute = ctx.routes.get('/api/pet-cursor/events')
    const configRoute = ctx.routes.get('/api/pet-cursor/config')

    const res = await eventsRoute.fetch(new Request('http://dsh.internal/api/pet-cursor/events', {
      signal: abort.signal,
    }))
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'text/event-stream; charset=utf-8')

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    const sseState = { buffer: '' }

    const snap = await readSseMessage(reader, decoder, sseState)
    assert.equal(snap.type, 'snapshot')
    assert.equal(snap.config.coat, 'black')
    assert.equal(snap.agentState.state, 'idle')
    assert.equal(snap.nativeSupported, true)
    assert.equal(snap.companionAlive, true)

    await configRoute.fetch(new Request('http://dsh.internal/api/pet-cursor/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ coat: 'pug', mode: 'work' }),
    }))
    const update1 = await readSseMessage(reader, decoder, sseState)
    assert.equal(update1.type, 'update')
    assert.equal(update1.config.coat, 'pug')

    ctx.emit('session/event', { id: 's1' }, { type: 'approval/asked', data: { id: 'a1', toolName: 'shell' } })
    const update2 = await readSseMessage(reader, decoder, sseState)
    assert.equal(update2.agentState.state, 'waiting_approval')

    abort.abort()
    await reader.cancel().catch(() => {})
    await host.dispose()
  } finally {
    fs.rmSync(dshHome, { recursive: true, force: true })
  }
})

test('asset routes serve strict whitelist and reject traversal and unlisted files', async () => {
  const resourcesDir = path.join(PACKAGE_ROOT, 'Resources')
  for (const name of ['cat.js', 'yarn.js', 'roam.js', 'desktop.js']) {
    const res = handleAssetRequest(new Request(`http://dsh.internal/api/pet-cursor/assets/${name}`), { resourcesDir })
    assert.equal(res.status, 200, `expected 200 for ${name}`)
    assert.equal(res.headers.get('content-type'), 'application/javascript; charset=utf-8')
    const text = await res.text()
    assert.ok(text.length > 100)
  }

  for (const url of [
    'http://dsh.internal/api/pet-cursor/assets/../package.json',
    'http://dsh.internal/api/pet-cursor/assets/..%2Fpackage.json',
    'http://dsh.internal/api/pet-cursor/assets?file=../package.json',
    'http://dsh.internal/api/pet-cursor/assets?file=..%5Cpackage.json',
  ]) {
    const res = handleAssetRequest(new Request(url), { resourcesDir })
    assert.equal(res.status, 400, `expected 400 for traversal ${url}`)
  }

  for (const name of ['index.html', 'secret.js']) {
    const res = handleAssetRequest(new Request(`http://dsh.internal/api/pet-cursor/assets/${name}`), { resourcesDir })
    assert.equal(res.status, 404, `expected 404 for unlisted ${name}`)
  }
})

test('bidirectional native config_changed (with scale snap) and ack_alert sync cleanly', async () => {
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-bidir-'))
  try {
    let capturedCallbacks = null
    // Test via real native-companion callback wiring with a mock spawn
    const { EventEmitter } = await import('node:events')
    const { PassThrough } = await import('node:stream')
    const ctx2 = createMockCtx()
    const host2 = createCatCursorHost(ctx2, {
      packageRoot: PACKAGE_ROOT,
      dshHome,
      platform: 'darwin',
      release: '23.0.0',
      keepaliveMs: 0,
      spawnImpl: () => {
        const proc = new EventEmitter()
        proc.pid = 99999
        proc.stdin = new PassThrough()
        proc.stdout = new PassThrough()
        proc.exitCode = null
        proc.signalCode = null
        proc.kill = () => {
          proc.exitCode = 0
          proc.emit('exit', 0, null)
        }
        proc.stdin.on('data', (buf) => {
          const line = buf.toString('utf8')
          if (line.includes('"quit"')) {
            proc.exitCode = 0
            setImmediate(() => proc.emit('exit', 0, null))
          }
        })
        capturedCallbacks = proc
        setImmediate(() => {
          proc.stdout.write('{"type":"ready","platform":"darwin","arch":"arm64"}\n')
        })
        return proc
      },
    })

    await new Promise((resolve) => setTimeout(resolve, 25))
    ctx2.emit('session/event', { id: 's1' }, { type: 'approval/asked', data: { id: 'ap-1', toolName: 'bash' } })
    const seq = host2.tracker.getState().seq
    assert.equal(host2.tracker.getState().state, 'waiting_approval')

    capturedCallbacks.stdout.write(`${JSON.stringify({
      type: 'config_changed',
      mode: 'play',
      coat: 'orange',
      scale: 1.1599999999999999,
      lowPower: true,
    })}\n`)
    capturedCallbacks.stdout.write(`${JSON.stringify({ type: 'ack_alert', seq })}\n`)
    await new Promise((resolve) => setTimeout(resolve, 25))

    assert.equal(host2.getConfig().mode, 'play')
    assert.equal(host2.getConfig().coat, 'orange')
    assert.equal(host2.getConfig().scale, 1.16)
    assert.equal(host2.getConfig().lowPower, true)
    assert.equal(host2.tracker.getState().alertAcked, true)

    const saved = JSON.parse(fs.readFileSync(path.join(dshHome, 'pet-cursor.json'), 'utf8'))
    assert.equal(saved.coat, 'orange')
    assert.equal(saved.scale, 1.16)

    await host2.dispose()
  } finally {
    fs.rmSync(dshHome, { recursive: true, force: true })
  }
})

test('QA-S3: POST /api/pet-cursor/config rejects bodies > 16 KiB with HTTP 413 and accepts exact 16 KiB', async () => {
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-limit-'))
  try {
    const ctx = createMockCtx()
    const companion = createFakeCompanion(true, null)
    const host = createCatCursorHost(ctx, { packageRoot: PACKAGE_ROOT, dshHome, companion })
    const route = ctx.routes.get('/api/pet-cursor/config')

    // Case 1: oversized Content-Length header
    const headerOver = await route.fetch(new Request('http://dsh.internal/api/pet-cursor/config', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-length': '20000',
      },
      body: JSON.stringify({ coat: 'orange' }),
    }))
    assert.equal(headerOver.status, 413)

    // Case 2: actual body > 16384 bytes without Content-Length header (streaming body)
    const overPayload = `{"coat":"orange","pad":"${'x'.repeat(16400)}"}`
    assert.ok(Buffer.byteLength(overPayload, 'utf8') > 16384)
    const streamOver = await route.fetch(new Request('http://dsh.internal/api/pet-cursor/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(Buffer.from(overPayload, 'utf8'))
          controller.close()
        },
      }),
      duplex: 'half',
    }))
    assert.equal(streamOver.status, 413)

    // Case 3: exact 16384 bytes valid JSON returns 200
    const prefix = '{"coat":"pug","pad":"'
    const suffix = '"}'
    const exactPayload = `${prefix}${'a'.repeat(16384 - Buffer.byteLength(prefix + suffix, 'utf8'))}${suffix}`
    assert.equal(Buffer.byteLength(exactPayload, 'utf8'), 16384)
    const exactRes = await route.fetch(new Request('http://dsh.internal/api/pet-cursor/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: exactPayload,
    }))
    assert.equal(exactRes.status, 200)
    assert.equal(host.getConfig().coat, 'pug')

    await host.dispose()
  } finally {
    fs.rmSync(dshHome, { recursive: true, force: true })
  }
})

test('WinCursor-2: host downgrades play -> work on unexpected companion exit, persists to disk, broadcasts SSE, triggers win32 --restore, and restarts in work mode', async () => {
  const { EventEmitter } = await import('node:events')
  const { PassThrough } = await import('node:stream')
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-wc2-host-'))
  const mockFs = { ...fs, existsSync: () => true, accessSync: () => {} }
  const calls = []
  const companionProcs = []

  function makeMockProc(pid) {
    const proc = new EventEmitter()
    proc.pid = pid
    proc.stdin = new PassThrough()
    proc.stdout = new PassThrough()
    proc.exitCode = null
    proc.signalCode = null
    proc.written = []
    proc.unref = () => {}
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

  try {
    const ctx = createMockCtx()
    const host = createCatCursorHost(ctx, {
      packageRoot: PACKAGE_ROOT,
      dshHome,
      platform: 'win32',
      arch: 'x64',
      fsImpl: mockFs,
      backoffBaseMs: 40,
      backoffMaxMs: 80,
      keepaliveMs: 0,
      spawnImpl: (cmd, args, opts) => {
        const proc = makeMockProc(71000 + calls.length)
        calls.push({ cmd, args, opts, proc })
        if (args[0] === '--companion-stdio') companionProcs.push(proc)
        return proc
      },
    })

    const abort = new AbortController()
    const sseRes = await ctx.routes.get('/api/pet-cursor/events').fetch(
      new Request('http://dsh.internal/api/pet-cursor/events', { signal: abort.signal })
    )
    const reader = sseRes.body.getReader()
    const decoder = new TextDecoder()
    const sseState = { buffer: '' }

    const snap = await readSseMessage(reader, decoder, sseState)
    assert.equal(snap.type, 'snapshot')
    assert.equal(snap.config.mode, 'work')

    const cfgRes = await ctx.routes.get('/api/pet-cursor/config').fetch(
      new Request('http://dsh.internal/api/pet-cursor/config', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mode: 'play', coat: 'orange' }),
      })
    )
    assert.equal(cfgRes.status, 200)
    const playUpdate = await readSseMessage(reader, decoder, sseState)
    assert.equal(playUpdate.config.mode, 'play')
    const savedPlay = JSON.parse(fs.readFileSync(path.join(dshHome, 'pet-cursor.json'), 'utf8'))
    assert.equal(savedPlay.mode, 'play')

    // Unexpected crash of spawn #1
    companionProcs[0].exitCode = 1
    companionProcs[0].emit('exit', 1, null)

    // Immediately verify downgrade, disk persistence, and --restore before restart timer
    assert.equal(host.getConfig().mode, 'work')
    const savedAfterCrash = JSON.parse(fs.readFileSync(path.join(dshHome, 'pet-cursor.json'), 'utf8'))
    assert.equal(savedAfterCrash.mode, 'work')
    assert.equal(savedAfterCrash.coat, 'orange')
    const restoreCall = calls.find((c) => c.args[0] === '--restore')
    assert.ok(restoreCall, 'expected --restore spawn on win32 play-mode unexpected exit')
    assert.deepEqual(restoreCall.opts, { stdio: 'ignore', windowsHide: true })

    let sawWorkSse = false
    for (let i = 0; i < 4; ++i) {
      const msg = await readSseMessage(reader, decoder, sseState)
      if (msg.type === 'update' && msg.config.mode === 'work') {
        sawWorkSse = true
        break
      }
    }
    assert.equal(sawWorkSse, true)

    // Wait for companion auto-restart and verify it receives mode: 'work'
    const deadline = Date.now() + 1000
    while (companionProcs.length < 2 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 15))
    }
    assert.equal(companionProcs.length, 2)
    companionProcs[1].stdout.write('{"type":"ready","platform":"win32","arch":"x64","cursorMode":"system"}\n')
    await new Promise((resolve) => setTimeout(resolve, 25))
    const replayed = companionProcs[1].written.find((m) => m.type === 'config')
    assert.ok(replayed)
    assert.equal(replayed.mode, 'work')
    assert.equal(replayed.coat, 'orange')
    assert.equal(companionProcs[1].written.some((m) => m.type === 'config' && m.mode === 'play'), false)
    assert.equal(host.getConfig().mode, 'work')

    abort.abort()
    await reader.cancel().catch(() => {})
    await host.dispose()
  } finally {
    fs.rmSync(dshHome, { recursive: true, force: true })
  }
})

test('WinCursor-2 non-regression: host work-mode crash stays work without --restore, and host dispose in play mode preserves persisted play config', async () => {
  const { EventEmitter } = await import('node:events')
  const { PassThrough } = await import('node:stream')
  const mockFs = { ...fs, existsSync: () => true, accessSync: () => {} }

  function makeMockProc(pid) {
    const proc = new EventEmitter()
    proc.pid = pid
    proc.stdin = new PassThrough()
    proc.stdout = new PassThrough()
    proc.exitCode = null
    proc.signalCode = null
    proc.written = []
    proc.unref = () => {}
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

  // Case A: work-mode crash stays work without --restore
  {
    const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-wc2-work-'))
    const calls = []
    const companionProcs = []
    try {
      const ctx = createMockCtx()
      const host = createCatCursorHost(ctx, {
        packageRoot: PACKAGE_ROOT,
        dshHome,
        platform: 'win32',
        arch: 'x64',
        fsImpl: mockFs,
        backoffBaseMs: 30,
        backoffMaxMs: 60,
        keepaliveMs: 0,
        spawnImpl: (cmd, args, opts) => {
          const proc = makeMockProc(72000 + calls.length)
          calls.push({ cmd, args, opts })
          if (args[0] === '--companion-stdio') companionProcs.push(proc)
          return proc
        },
      })

      companionProcs[0].stdout.write('{"type":"ready","platform":"win32","arch":"x64"}\n')
      await new Promise((resolve) => setTimeout(resolve, 15))
      companionProcs[0].exitCode = 1
      companionProcs[0].emit('exit', 1, null)

      const deadline = Date.now() + 1000
      while (companionProcs.length < 2 && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 15))
      }
      assert.equal(companionProcs.length, 2)
      companionProcs[1].stdout.write('{"type":"ready","platform":"win32","arch":"x64"}\n')
      await new Promise((resolve) => setTimeout(resolve, 20))
      assert.equal(host.getConfig().mode, 'work')
      assert.equal(companionProcs[1].written.find((m) => m.type === 'config')?.mode, 'work')
      assert.equal(calls.some((c) => c.args[0] === '--restore'), false)
      await host.dispose()
    } finally {
      fs.rmSync(dshHome, { recursive: true, force: true })
    }
  }

  // Case B: host dispose in play mode preserves persisted play config and skips --restore
  {
    const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-wc2-disp-'))
    const calls = []
    try {
      const ctx = createMockCtx()
      const host = createCatCursorHost(ctx, {
        packageRoot: PACKAGE_ROOT,
        dshHome,
        platform: 'win32',
        arch: 'x64',
        fsImpl: mockFs,
        backoffBaseMs: 30,
        backoffMaxMs: 60,
        keepaliveMs: 0,
        spawnImpl: (cmd, args, opts) => {
          const proc = makeMockProc(73000 + calls.length)
          calls.push({ cmd, args, opts })
          return proc
        },
      })

      const res = await ctx.routes.get('/api/pet-cursor/config').fetch(
        new Request('http://dsh.internal/api/pet-cursor/config', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ mode: 'play', coat: 'pug' }),
        })
      )
      assert.equal(res.status, 200)
      await host.dispose()

      assert.equal(host.getConfig().mode, 'play')
      const saved = JSON.parse(fs.readFileSync(path.join(dshHome, 'pet-cursor.json'), 'utf8'))
      assert.equal(saved.mode, 'play')
      assert.equal(saved.coat, 'pug')
      assert.equal(calls.some((c) => c.args[0] === '--restore'), false)
    } finally {
      fs.rmSync(dshHome, { recursive: true, force: true })
    }
  }
})
