import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAgentTracker } from './agent-tracker.mjs'
import { createNativeCompanion } from './native-companion.mjs'

export const name = 'dsh-plugin-pet-cursor'
export const inject = ['connection']

export const COATS = Object.freeze([
  'black',
  'orange',
  'dog',
  'pug',
  'dachshund',
  'hamster',
  'rabbit',
  'cola',
  'yuanbao',
])

export const MODES = Object.freeze(['work', 'play', 'paused'])
export const SCOPES = Object.freeze(['screen', 'window'])
export const SCALES = Object.freeze([0.55, 0.78, 1.16])
export const MAX_CONFIG_BODY_BYTES = 16384
export const ALLOWED_ASSETS = Object.freeze(['cat.js', 'yarn.js', 'roam.js', 'desktop.js'])
export const ALLOWED_CLIENT_MODULES = Object.freeze(['quick-popover.js', 'in-window-stage.js'])

const COAT_SET = new Set(COATS)
const MODE_SET = new Set(MODES)
const SCOPE_SET = new Set(SCOPES)
const ASSET_SET = new Set(ALLOWED_ASSETS)
const CLIENT_MODULE_SET = new Set(ALLOWED_CLIENT_MODULES)

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PACKAGE_VERSION = readPackageVersion()

export const DEFAULT_CONFIG = Object.freeze({
  mode: 'work',
  scope: 'screen',
  coat: 'black',
  scale: 0.78,
  lowPower: false,
  keepPointer: false,
  soundBubble: true,
})

function readPackageVersion() {
  try {
    const raw = fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')
    const parsed = JSON.parse(raw)
    return typeof parsed?.version === 'string' && parsed.version.trim() ? parsed.version.trim() : '1.3.1'
  } catch {
    return '1.3.1'
  }
}

export function resolveDshHome(env = process.env, explicitHome) {
  const chosen = typeof explicitHome === 'string' && explicitHome.trim()
    ? explicitHome.trim()
    : (typeof env?.DSH_HOME === 'string' && env.DSH_HOME.trim() ? env.DSH_HOME.trim() : path.join(os.homedir(), '.dsh'))
  if (chosen === '~') return os.homedir()
  if (chosen.startsWith('~/') || chosen.startsWith('~\\')) {
    return path.join(os.homedir(), chosen.slice(2))
  }
  return path.resolve(chosen)
}

export function snapScale(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  for (const candidate of SCALES) {
    if (Math.abs(value - candidate) < 1e-3) return candidate
  }
  return null
}

export function normalizeStoredConfig(raw, nativeSupported = true) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const mode = MODE_SET.has(input.mode) ? input.mode : DEFAULT_CONFIG.mode
  const rawScope = SCOPE_SET.has(input.scope) ? input.scope : DEFAULT_CONFIG.scope
  const scope = nativeSupported ? rawScope : 'window'
  const coat = COAT_SET.has(input.coat) ? input.coat : DEFAULT_CONFIG.coat
  const scale = snapScale(input.scale) ?? DEFAULT_CONFIG.scale
  const lowPower = typeof input.lowPower === 'boolean' ? input.lowPower : DEFAULT_CONFIG.lowPower
  const keepPointer = typeof input.keepPointer === 'boolean' ? input.keepPointer : DEFAULT_CONFIG.keepPointer
  const soundBubble = typeof input.soundBubble === 'boolean' ? input.soundBubble : DEFAULT_CONFIG.soundBubble
  return { mode, scope, coat, scale, lowPower, keepPointer, soundBubble }
}

export function validateConfigPatch(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Request body must be a JSON object.' }
  }
  const patch = {}
  if (Object.hasOwn(input, 'mode')) {
    if (!MODE_SET.has(input.mode)) {
      return { ok: false, error: `Invalid mode: ${JSON.stringify(input.mode)}.` }
    }
    patch.mode = input.mode
  }
  if (Object.hasOwn(input, 'scope')) {
    if (!SCOPE_SET.has(input.scope)) {
      return { ok: false, error: `Invalid scope: ${JSON.stringify(input.scope)}.` }
    }
    patch.scope = input.scope
  }
  if (Object.hasOwn(input, 'coat')) {
    if (!COAT_SET.has(input.coat)) {
      return { ok: false, error: `Invalid coat: ${JSON.stringify(input.coat)}.` }
    }
    patch.coat = input.coat
  }
  if (Object.hasOwn(input, 'scale')) {
    const snapped = snapScale(input.scale)
    if (snapped === null) {
      return { ok: false, error: `Invalid scale: ${JSON.stringify(input.scale)}.` }
    }
    patch.scale = snapped
  }
  for (const key of ['lowPower', 'keepPointer', 'soundBubble']) {
    if (Object.hasOwn(input, key)) {
      if (typeof input[key] !== 'boolean') {
        return { ok: false, error: `Invalid ${key}: expected boolean.` }
      }
      patch[key] = input[key]
    }
  }
  return { ok: true, patch }
}

function readJsonFile(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

function writeJsonAtomic(filePath, value) {
  const dir = path.dirname(filePath)
  fs.mkdirSync(dir, { recursive: true })
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    fs.renameSync(tmpPath, filePath)
  } catch (error) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
    } catch {
      // Ignore temp cleanup failure.
    }
    throw error
  }
}

function hasTraversal(raw) {
  if (typeof raw !== 'string' || raw.length === 0) return true
  if (raw.includes('\0') || raw.includes('/') || raw.includes('\\') || raw.includes('..')) return true
  return false
}

function serveWhitelistedFile(baseDir, allowSet, rawFileName) {
  if (rawFileName === undefined || rawFileName === null || rawFileName === '') {
    return new Response('Missing file name', { status: 400 })
  }
  let decoded
  try {
    decoded = decodeURIComponent(String(rawFileName))
  } catch {
    return new Response('Invalid file encoding', { status: 400 })
  }
  if (hasTraversal(decoded) || hasTraversal(String(rawFileName))) {
    return new Response('Invalid file path', { status: 400 })
  }
  if (!allowSet.has(decoded)) {
    return new Response('Asset not found', { status: 404 })
  }
  const resolvedBase = path.resolve(baseDir)
  const resolvedFile = path.resolve(resolvedBase, decoded)
  if (path.dirname(resolvedFile) !== resolvedBase || !resolvedFile.startsWith(`${resolvedBase}${path.sep}`)) {
    return new Response('Forbidden', { status: 403 })
  }
  let content
  try {
    content = fs.readFileSync(resolvedFile)
  } catch {
    return new Response('Asset not found', { status: 404 })
  }
  return new Response(content, {
    status: 200,
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
    },
  })
}

export function handleAssetRequest(request, options = {}) {
  const resourcesDir = options.resourcesDir ?? path.join(PACKAGE_ROOT, 'Resources')
  const url = new URL(request.url, 'http://dsh.internal')
  const queryFile = url.searchParams.get('file')
  let fileName = queryFile
  if (fileName === null) {
    const prefix = '/api/pet-cursor/assets/'
    if (url.pathname.startsWith(prefix)) {
      fileName = url.pathname.slice(prefix.length)
    }
  }
  return serveWhitelistedFile(resourcesDir, ASSET_SET, fileName)
}

function handleClientModuleRequest(request, clientDir) {
  const url = new URL(request.url, 'http://dsh.internal')
  const prefix = '/api/pet-cursor/client/'
  const fileName = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : url.searchParams.get('file')
  return serveWhitelistedFile(clientDir, CLIENT_MODULE_SET, fileName)
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function formatSseMessage(payload) {
  return `data: ${JSON.stringify(payload)}\n\n`
}

async function readBoundedText(request, maxBytes) {
  const rawLength = request.headers?.get?.('content-length')
  if (rawLength !== null && rawLength !== undefined) {
    const trimmed = String(rawLength).trim()
    if (/^\d+$/.test(trimmed) && Number.parseInt(trimmed, 10) > maxBytes) {
      return { ok: false, status: 413 }
    }
  }
  if (request.body && typeof request.body.getReader === 'function') {
    const reader = request.body.getReader()
    const chunks = []
    let total = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value)
      total += chunk.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        return { ok: false, status: 413 }
      }
      chunks.push(chunk)
    }
    return { ok: true, text: total > 0 ? Buffer.concat(chunks, total).toString('utf8') : '' }
  }
  const text = await request.text()
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    return { ok: false, status: 413 }
  }
  return { ok: true, text }
}

export function createCatCursorHost(ctx, options = {}) {
  const packageRoot = options.packageRoot ?? PACKAGE_ROOT
  const resourcesDir = options.resourcesDir ?? path.join(packageRoot, 'Resources')
  const clientDir = options.clientDir ?? path.join(packageRoot, 'src', 'client')
  const dshHome = resolveDshHome(options.env ?? process.env, options.dshHome)
  const configPath = path.join(dshHome, 'pet-cursor.json')
  const keepaliveMs = options.keepaliveMs ?? 25000
  const encoder = new TextEncoder()

  const routeDisposers = []
  const sseClients = new Set()
  let disposed = false

  const tracker = options.tracker ?? createAgentTracker(ctx, options.trackerOptions)

  const companion = options.companion ?? createNativeCompanion({
    packageRoot,
    dshHome,
    version: options.version ?? PACKAGE_VERSION,
    platform: options.platform,
    arch: options.arch,
    release: options.release,
    extraArgs: options.extraArgs,
    fsImpl: options.fsImpl,
    spawnImpl: options.spawnImpl,
    stopTimeoutMs: options.stopTimeoutMs,
    killGraceMs: options.killGraceMs,
    backoffBaseMs: options.backoffBaseMs,
    backoffMaxMs: options.backoffMaxMs,
    maxRestarts: options.maxRestarts,
    onConfigChanged: (msg) => {
      if (disposed) return
      const candidate = {}
      for (const key of ['mode', 'coat', 'scale', 'lowPower', 'keepPointer', 'soundBubble']) {
        if (Object.hasOwn(msg, key)) candidate[key] = msg[key]
      }
      const checked = validateConfigPatch(candidate)
      if (!checked.ok) return
      applyConfigPatch(checked.patch, { fromNative: true })
    },
    onAckAlert: (seq) => {
      if (disposed) return
      tracker.ackAlert(seq)
    },
    onAliveChange: () => {
      if (!disposed) broadcast('update')
    },
    onUnexpectedExit: ({ previousMode }) => {
      if (disposed) return
      if (previousMode === 'play' && config.mode === 'play') {
        config = { ...config, mode: 'work' }
        writeJsonAtomic(configPath, config)
        companion.sendConfig(config)
        broadcast('update')
      }
    },
    onError: (err) => {
      ctx?.logger?.warn?.('dsh-plugin-pet-cursor: native companion error', err)
    },
  })

  const nativeSupported = Boolean(companion.nativeSupported)
  const fallbackReason = companion.fallbackReason ?? null

  let config = normalizeStoredConfig(readJsonFile(configPath), nativeSupported)

  function getSnapshot() {
    return {
      config: { ...config },
      agentState: tracker.getState(),
      companionAlive: Boolean(companion.alive),
      nativeSupported,
      fallbackReason,
    }
  }

  function broadcast(type = 'update') {
    if (disposed || sseClients.size === 0) return
    const chunk = encoder.encode(formatSseMessage({ type, ...getSnapshot() }))
    for (const client of [...sseClients]) {
      client.send(chunk)
    }
  }

  function syncCompanion(fromNative = false) {
    if (disposed) return
    if (config.scope === 'screen' && config.mode !== 'paused' && nativeSupported) {
      if (!companion.alive) {
        companion.start()
      }
      if (!fromNative) {
        companion.sendConfig(config)
      }
      companion.sendAgent(tracker.getState())
    } else if (companion.alive) {
      void companion.stop()
    }
  }

  function applyConfigPatch(patch, { fromNative = false } = {}) {
    const merged = { ...config, ...patch }
    if (!nativeSupported) merged.scope = 'window'
    const next = normalizeStoredConfig(merged, nativeSupported)
    config = next
    writeJsonAtomic(configPath, config)
    syncCompanion(fromNative)
    broadcast('update')
    return getSnapshot()
  }

  const unsubTracker = tracker.subscribe((agentState) => {
    if (disposed) return
    if (companion.alive && config.scope === 'screen' && config.mode !== 'paused') {
      companion.sendAgent(agentState)
    }
    broadcast('update')
  })

  function handleEventsRequest(request) {
    let closed = false
    let keepaliveTimer = null
    let streamController = null

    const client = {
      send(chunk) {
        if (closed || !streamController) return
        try {
          streamController.enqueue(chunk)
        } catch {
          cleanup()
        }
      },
      close() {
        if (closed) return
        cleanup(true)
      },
    }

    const onAbort = () => cleanup()

    function cleanup(closeController = false) {
      if (closed) return
      closed = true
      if (keepaliveTimer !== null) {
        clearInterval(keepaliveTimer)
        keepaliveTimer = null
      }
      sseClients.delete(client)
      request.signal?.removeEventListener?.('abort', onAbort)
      if (closeController && streamController) {
        try {
          streamController.close()
        } catch {
          // Stream may already be closed by consumer.
        }
      }
    }

    const stream = new ReadableStream({
      start(controller) {
        streamController = controller
        sseClients.add(client)
        request.signal?.addEventListener?.('abort', onAbort, { once: true })
        client.send(encoder.encode(formatSseMessage({ type: 'snapshot', ...getSnapshot() })))
        if (keepaliveMs > 0) {
          keepaliveTimer = setInterval(() => {
            client.send(encoder.encode(': keepalive\n\n'))
          }, keepaliveMs)
          if (typeof keepaliveTimer?.unref === 'function') keepaliveTimer.unref()
        }
        if (request.signal?.aborted) {
          cleanup(true)
        }
      },
      cancel() {
        cleanup()
      },
    })

    return new Response(stream, {
      status: 200,
      headers: {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store, no-transform',
        'x-content-type-options': 'nosniff',
      },
    })
  }

  async function handleConfigPost(request) {
    let body
    try {
      const read = await readBoundedText(request, MAX_CONFIG_BODY_BYTES)
      if (!read.ok) {
        return jsonResponse({ error: 'Request body exceeds 16 KiB limit.' }, 413)
      }
      body = read.text ? JSON.parse(read.text) : null
    } catch {
      return jsonResponse({ error: 'Invalid JSON body.' }, 400)
    }
    const checked = validateConfigPatch(body)
    if (!checked.ok) {
      return jsonResponse({ error: checked.error }, 400)
    }
    const snapshot = applyConfigPatch(checked.patch)
    return jsonResponse(snapshot, 200)
  }

  async function handleAckPost(request) {
    let body = {}
    try {
      const text = await request.text()
      body = text ? JSON.parse(text) : {}
    } catch {
      return jsonResponse({ error: 'Invalid JSON body.' }, 400)
    }
    const seq = body && typeof body === 'object' ? body.seq : undefined
    tracker.ackAlert(seq)
    return jsonResponse(getSnapshot(), 200)
  }

  function registerRoute(route) {
    if (!ctx?.connection?.fetch?.register) return
    const unregister = ctx.connection.fetch.register(route)
    if (typeof unregister === 'function') routeDisposers.push(unregister)
  }

  // dsh-client-connection only accepts exact path segments matching /^[A-Za-z0-9_$.-]+$/.
  registerRoute({
    path: '/api/pet-cursor/events',
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async (request) => handleEventsRequest(request),
  })
  registerRoute({
    path: '/api/pet-cursor/config',
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: handleConfigPost,
  })
  registerRoute({
    path: '/api/pet-cursor/ack',
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: handleAckPost,
  })
  registerRoute({
    path: '/api/pet-cursor/assets',
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async (request) => handleAssetRequest(request, { resourcesDir }),
  })
  for (const fileName of ALLOWED_ASSETS) {
    registerRoute({
      path: `/api/pet-cursor/assets/${fileName}`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => handleAssetRequest(request, { resourcesDir }),
    })
  }
  for (const fileName of ALLOWED_CLIENT_MODULES) {
    registerRoute({
      path: `/api/pet-cursor/client/${fileName}`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => handleClientModuleRequest(request, clientDir),
    })
  }

  if (options.autoStartCompanion !== false) {
    syncCompanion(false)
  }

  async function dispose() {
    if (disposed) return
    disposed = true
    unsubTracker()
    for (const client of [...sseClients]) {
      client.close()
    }
    sseClients.clear()
    for (const unregister of routeDisposers.splice(0)) {
      try {
        await unregister()
      } catch {
        // Ignore teardown failures during host shutdown.
      }
    }
    tracker.dispose()
    await companion.dispose()
  }

  return {
    configPath,
    nativeSupported,
    fallbackReason,
    tracker,
    companion,
    getConfig: () => ({ ...config }),
    getSnapshot,
    updateConfig: (patch) => applyConfigPatch(patch),
    handleEventsRequest,
    handleConfigPost,
    handleAckPost,
    handleAssetRequest: (request) => handleAssetRequest(request, { resourcesDir }),
    dispose,
  }
}

export function apply(ctx, options = {}) {
  const host = createCatCursorHost(ctx, options)
  if (typeof ctx?.on === 'function') {
    ctx.on('dispose', () => host.dispose())
  }
  return host
}
