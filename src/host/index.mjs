import { isClientEconomyAction } from '../shared/economy.mjs'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCompanionBroker } from '../shared/companion-broker.mjs'
import {
  COATS,
  DEFAULT_CONFIG,
  MODES,
  SCALES,
  SCOPES,
  loadSharedConfig,
  normalizeStoredConfig,
  resolveSharedConfigPath,
  snapScale,
  validateConfigPatch,
} from '../shared/shared-config.mjs'
import { createAgentTracker } from './agent-tracker.mjs'
import { createNativeCompanion, detectNativeSupport } from './native-companion.mjs'

export {
  COATS,
  DEFAULT_CONFIG,
  MODES,
  SCALES,
  SCOPES,
  normalizeStoredConfig,
  snapScale,
  validateConfigPatch,
}

export const name = 'dsh-plugin-pet-cursor'
export const inject = ['connection']

export const MAX_CONFIG_BODY_BYTES = 16384
export const ALLOWED_ASSETS = Object.freeze(['cat.js', 'yarn.js', 'roam.js', 'desktop.js'])
export const ALLOWED_CLIENT_MODULES = Object.freeze(['quick-popover.js', 'in-window-stage.js'])

const ASSET_SET = new Set(ALLOWED_ASSETS)
const CLIENT_MODULE_SET = new Set(ALLOWED_CLIENT_MODULES)

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PACKAGE_VERSION = readPackageVersion()

function readPackageVersion() {
  try {
    const raw = fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')
    const parsed = JSON.parse(raw)
    return typeof parsed?.version === 'string' && parsed.version.trim() ? parsed.version.trim() : '1.7.0'
  } catch {
    return '1.7.0'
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
  const env = options.env ?? process.env
  const dshHome = resolveDshHome(env, options.dshHome)
  const legacyConfigPath = path.join(dshHome, 'pet-cursor.json')
  const keepaliveMs = options.keepaliveMs ?? 25000
  const encoder = new TextEncoder()

  const hasExplicitSharedConfig = Boolean(options.sharedConfigPath || env?.PET_CURSOR_CONFIG_PATH || options.useGlobalSharedConfig === true)
  const isolatedTestHome = Boolean(options.dshHome) && !hasExplicitSharedConfig
  const configPath = isolatedTestHome
    ? legacyConfigPath
    : resolveSharedConfigPath({ configPath: options.sharedConfigPath, env })
  const mirrorConfigPath = isolatedTestHome ? null : legacyConfigPath

  const routeDisposers = []
  const sseClients = new Set()
  let disposed = false
  let broker = null

  const tracker = options.tracker ?? createAgentTracker(ctx, {
    ...options.trackerOptions,
    onUsage(action) {
      if (!disposed) void broker?.economyAction(action)
      options.trackerOptions?.onUsage?.(action)
    },
  })

  const injectedCompanion = options.companion ?? null
  const support = injectedCompanion
    ? {
      nativeSupported: Boolean(injectedCompanion.nativeSupported),
      fallbackReason: injectedCompanion.fallbackReason ?? null,
    }
    : detectNativeSupport({
      packageRoot,
      platform: options.platform,
      arch: options.arch,
      release: options.release,
      extraArgs: options.extraArgs,
      fsImpl: options.fsImpl,
    })

  const nativeSupported = Boolean(support.nativeSupported)
  const fallbackReason = support.fallbackReason ?? null

  const loaded = loadSharedConfig({
    configPath,
    legacyPath: isolatedTestHome ? null : legacyConfigPath,
    dshHome,
    env,
    nativeSupported,
    persistMigrated: !isolatedTestHome,
  })
  const initialConfig = loaded.config

  const hasExplicitSocket = Boolean(options.socketPath || env?.PET_CURSOR_IPC_PATH || options.ipcEnabled === true)
  const transport = hasExplicitSocket
    ? 'ipc'
    : ((injectedCompanion || options.spawnImpl || options.ipcEnabled === false) ? 'memory' : 'ipc')
  const socketPath = transport === 'ipc'
    ? (options.socketPath ?? env?.PET_CURSOR_IPC_PATH ?? (isolatedTestHome
      ? path.join(os.tmpdir(), `pc-${createHash('sha256').update(dshHome).digest('hex').slice(0, 12)}.sock`)
      : undefined))
    : undefined

  function getSnapshot() {
    if (!broker) {
      return {
        config: { ...initialConfig },
        agentState: tracker.getState(),
        companionAlive: false,
        nativeSupported,
        fallbackReason,
        role: 'idle',
        leaderHostId: null,
        leaderHostKind: null,
        hosts: [],
      }
    }
    const snap = broker.getSnapshot()
    return {
      config: snap.config,
      economy: snap.economy,
      stamina: snap.stamina,
      agentState: snap.agentState,
      companionAlive: snap.companionAlive,
      nativeSupported: snap.nativeSupported,
      fallbackReason: snap.fallbackReason,
      role: snap.role,
      leaderHostId: snap.leaderHostId,
      leaderHostKind: snap.leaderHostKind,
      hosts: snap.hosts,
    }
  }

  function broadcast(type = 'update', action) {
    if (disposed || sseClients.size === 0) return
    const chunk = encoder.encode(formatSseMessage({ type, action, ...getSnapshot() }))
    for (const client of [...sseClients]) {
      client.send(chunk)
    }
  }

  function buildCompanion(callbacks) {
    return createNativeCompanion({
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
      onConfigChanged: callbacks.onConfigChanged,
      onAckAlert: callbacks.onAckAlert,
      onQuickAction: callbacks.onQuickAction,
      onStats: callbacks.onStats,
      onAliveChange: callbacks.onAliveChange,
      onUnexpectedExit: callbacks.onUnexpectedExit,
      onError: (err) => {
        callbacks.onError?.(err)
      },
    })
  }

  broker = createCompanionBroker({
    hostId: options.hostId,
    hostKind: 'dsh',
    transport,
    socketPath,
    env,
    ipcPlatform: options.ipcPlatform,
    configPath,
    mirrorConfigPath,
    persistConfig: true,
    economyPath: options.economyPath ?? env.PET_CURSOR_ECONOMY_PATH
      ?? (isolatedTestHome ? path.join(dshHome, 'economy.json') : undefined),
    onPetAction: action => broadcast('pet_action', action),
    initialConfig,
    initialAgentState: tracker.getState(),
    nativeSupported,
    fallbackReason,
    companion: injectedCompanion,
    companionFactory: injectedCompanion ? null : buildCompanion,
    heartbeatIntervalMs: options.heartbeatIntervalMs,
    heartbeatTimeoutMs: options.heartbeatTimeoutMs,
    probeTimeoutMs: options.probeTimeoutMs,
    failoverMinMs: options.failoverMinMs,
    failoverMaxMs: options.failoverMaxMs,
    onSnapshot: () => {
      if (!disposed) broadcast('update')
    },
    onAckAlert: (seq) => {
      if (!disposed) tracker.ackAlert(seq)
    },
    onError: (err) => {
      ctx?.logger?.warn?.('dsh-plugin-pet-cursor: companion broker error', err)
    },
  })

  function applyConfigPatch(patch) {
    const snap = broker.updateConfig(patch)
    return {
      config: snap.config,
      economy: snap.economy,
      stamina: snap.stamina,
      agentState: snap.agentState,
      companionAlive: snap.companionAlive,
      nativeSupported: snap.nativeSupported,
      fallbackReason: snap.fallbackReason,
      role: snap.role,
      leaderHostId: snap.leaderHostId,
      leaderHostKind: snap.leaderHostKind,
      hosts: snap.hosts,
    }
  }

  const unsubTracker = tracker.subscribe((agentState) => {
    if (disposed) return
    broker.setAgentState(agentState)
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

  async function handleConfigPost(request, shop = false) {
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
    if (shop) {
      if (!isClientEconomyAction(body)) return jsonResponse({ error: 'invalid_action' }, 400)
      const result = await broker.economyAction(body)
      return result.ok ? jsonResponse(getSnapshot(), 200) : jsonResponse(result, 409)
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
    broker.ackAlert(seq)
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
    fetch: request => handleConfigPost(request),
  })
  registerRoute({
    path: '/api/pet-cursor/economy',
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleConfigPost(request, true),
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
    void broker.start()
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
    await broker.dispose()
  }

  return {
    configPath,
    nativeSupported,
    fallbackReason,
    tracker,
    broker,
    get companion() { return broker.getCompanion() },
    getConfig: () => broker.getConfig(),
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
