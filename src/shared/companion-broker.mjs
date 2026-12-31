import { applyEconomyAction, computeCareState, computeSuppliesSummary, createEconomy, economySnapshot, isClientEconomyAction, isDevAction, isShopAction, resolveDevBackupPath, resolveSharedEconomyPath } from './economy.mjs'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import {
  readJsonFile, writeJsonAtomic,
  DEFAULT_CONFIG,
  isEnvDevMode,
  normalizeStoredConfig,
  pickSyncedConfig,
  saveSharedConfig,
  validateConfigPatch,
} from './shared-config.mjs'
import {
  DEFAULT_HEARTBEAT_TIMEOUT_MS,
  createStateAggregator,
} from './state-aggregator.mjs'

export const MAX_IPC_LINE_BYTES = 65536
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 5000
export const DEFAULT_PROBE_TIMEOUT_MS = 400
export const DEFAULT_FAILOVER_MIN_MS = 120
export const DEFAULT_FAILOVER_MAX_MS = 220
export { DEFAULT_HEARTBEAT_TIMEOUT_MS }

const SLOT_CHANGE = new Set(['equip_accessory', 'unequip_slot', 'unequip_all', 'dev_reset_pet'])
const MAX_EADDRINUSE_RETRIES = 6

function sanitizePipeSegment(value) {
  const cleaned = String(value || 'user').replace(/[^A-Za-z0-9._-]/g, '_')
  return cleaned || 'user'
}

export function resolveBrokerEndpoint(options = {}) {
  const {
    socketPath,
    env = process.env,
    platform = process.platform,
    tmpDir = os.tmpdir(),
    uid,
    username,
  } = options

  if (typeof socketPath === 'string' && socketPath.trim()) {
    return socketPath.trim()
  }
  if (typeof env?.PET_CURSOR_IPC_PATH === 'string' && env.PET_CURSOR_IPC_PATH.trim()) {
    return env.PET_CURSOR_IPC_PATH.trim()
  }
  if (platform === 'win32') {
    let resolvedUser = username
    if (!resolvedUser) {
      try {
        resolvedUser = os.userInfo().username
      } catch {
        resolvedUser = env?.USERNAME || 'user'
      }
    }
    return `\\\\.\\pipe\\pet-cursor-${sanitizePipeSegment(resolvedUser)}-v1`
  }
  const resolvedUid = typeof uid === 'number'
    ? uid
    : (typeof process.getuid === 'function' ? process.getuid() : 0)
  return path.join(tmpDir, `pet-cursor-${resolvedUid}.sock`)
}

export function probeEndpoint(endpoint, timeoutMs = DEFAULT_PROBE_TIMEOUT_MS, netImpl = net) {
  return new Promise((resolve) => {
    let settled = false
    let socket = null
    const timer = setTimeout(() => {
      finish({ alive: false, code: 'ETIMEDOUT' })
    }, timeoutMs)
    if (typeof timer?.unref === 'function') timer.unref()

    function finish(result) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        socket?.destroy?.()
      } catch {
        // Ignore socket teardown errors during probe.
      }
      resolve(result)
    }

    try {
      socket = netImpl.connect(endpoint)
      socket.once('connect', () => finish({ alive: true }))
      socket.once('error', (error) => finish({ alive: false, code: error?.code || 'ECONNREFUSED' }))
    } catch (error) {
      finish({ alive: false, code: error?.code || 'ECONNREFUSED' })
    }
  })
}

export function safeRemoveDeadUnixSocket(sockPath, options = {}) {
  const fsImpl = options.fsImpl ?? fs
  const expectedUid = Object.hasOwn(options, 'expectedUid')
    ? options.expectedUid
    : (typeof process.getuid === 'function' ? process.getuid() : undefined)
  const hasExpectedIno = Object.hasOwn(options, 'expectedIno')
    && options.expectedIno !== undefined
    && options.expectedIno !== null
  const expectedIno = hasExpectedIno ? options.expectedIno : undefined

  let stat
  try {
    stat = fsImpl.lstatSync(sockPath)
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return { removed: false, reason: 'missing' }
    }
    throw error
  }

  // Strictly reject symlinks, non-sockets, and foreign-owned paths before unlinking.
  if (stat.isSymbolicLink()) {
    throw Object.assign(new Error(`Refusing to unlink symlink at socket path: ${sockPath}`), {
      code: 'EBADSOCKET_SYMLINK',
    })
  }
  if (!stat.isSocket()) {
    throw Object.assign(new Error(`Refusing to unlink non-socket at socket path: ${sockPath}`), {
      code: 'EBADSOCKET_NOT_SOCKET',
    })
  }
  if (typeof expectedUid === 'number' && stat.uid !== expectedUid) {
    throw Object.assign(new Error(`Refusing to unlink socket owned by uid ${stat.uid}: ${sockPath}`), {
      code: 'EBADSOCKET_UID_MISMATCH',
    })
  }
  if (hasExpectedIno && stat.ino !== expectedIno) {
    return { removed: false, reason: 'inode_changed' }
  }

  fsImpl.unlinkSync(sockPath)
  return { removed: true }
}

export function createNdjsonLineReader(onMessage, maxBytes = MAX_IPC_LINE_BYTES) {
  let buffer = Buffer.alloc(0)
  let discarding = false

  return function push(chunk) {
    let data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8')
    while (data.length > 0) {
      if (discarding) {
        const nl = data.indexOf(0x0a)
        if (nl < 0) return
        discarding = false
        data = data.subarray(nl + 1)
        continue
      }
      const nl = data.indexOf(0x0a)
      if (nl < 0) {
        if (buffer.length + data.length > maxBytes) {
          buffer = Buffer.alloc(0)
          discarding = true
        } else {
          buffer = buffer.length > 0 ? Buffer.concat([buffer, data]) : Buffer.from(data)
        }
        return
      }
      const part = data.subarray(0, nl)
      data = data.subarray(nl + 1)
      const totalLen = buffer.length + part.length
      if (totalLen > maxBytes) {
        buffer = Buffer.alloc(0)
        continue
      }
      const lineBuf = buffer.length > 0 ? Buffer.concat([buffer, part], totalLen) : part
      buffer = Buffer.alloc(0)
      const line = lineBuf.toString('utf8').trim()
      if (line.length === 0) continue
      let parsed
      try {
        parsed = JSON.parse(line)
      } catch {
        continue
      }
      onMessage(parsed)
    }
  }
}

function writeJsonLine(socket, payload) {
  if (!socket || socket.destroyed || socket.writableEnded) return false
  try {
    socket.write(`${JSON.stringify(payload)}\n`)
    return true
  } catch {
    return false
  }
}

function extractSyncedPatch(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const candidate = {}
  for (const key of ['mode', 'coat', 'scale', 'lowPower', 'keepPointer', 'soundBubble', 'devMode']) {
    if (Object.hasOwn(raw, key)) candidate[key] = raw[key]
  }
  const checked = validateConfigPatch(candidate)
  return checked.ok ? checked.patch : {}
}

function normalizeAgentSnapshot(raw) {
  const input = raw && typeof raw === 'object' ? raw : {}
  return {
    state: typeof input.state === 'string' ? input.state : 'idle',
    toolName: typeof input.toolName === 'string' && input.toolName ? input.toolName : null,
    seq: Number.isFinite(input.seq) ? input.seq : 0,
    alertAcked: Boolean(input.alertAcked),
  }
}

function waitMs(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    if (typeof timer?.unref === 'function') timer.unref()
  })
}

export function createCompanionBroker(options = {}) {
  const hostKind = typeof options.hostKind === 'string' && options.hostKind ? options.hostKind : 'dsh'
  const hostId = typeof options.hostId === 'string' && options.hostId
    ? options.hostId
    : `${hostKind}:${process.pid}:${randomBytes(2).toString('hex')}`
  const transport = options.transport === 'memory' ? 'memory' : 'ipc'
  const ipcPlatform = options.ipcPlatform ?? process.platform
  const isPosixIpc = transport === 'ipc' && ipcPlatform !== 'win32'
  const fsImpl = options.fsImpl ?? fs
  const netImpl = options.netImpl ?? net
  const uid = Object.hasOwn(options, 'uid')
    ? options.uid
    : (typeof process.getuid === 'function' ? process.getuid() : undefined)
  const endpoint = transport === 'ipc'
    ? resolveBrokerEndpoint({
      socketPath: options.socketPath,
      env: options.env ?? process.env,
      platform: ipcPlatform,
      tmpDir: options.tmpDir,
      uid,
      username: options.username,
    })
    : null

  const configPath = options.configPath
  const mirrorConfigPath = options.mirrorConfigPath
  const persistConfig = options.persistConfig !== false
  const env = options.env ?? process.env
  const homeDir = options.homeDir
  const nativeSupported = options.nativeSupported !== false
  const fallbackReason = options.fallbackReason ?? null
  const companionFactory = typeof options.companionFactory === 'function' ? options.companionFactory : null
  const heartbeatIntervalMs = Number.isFinite(options.heartbeatIntervalMs) && options.heartbeatIntervalMs > 0
    ? options.heartbeatIntervalMs
    : DEFAULT_HEARTBEAT_INTERVAL_MS
  const heartbeatTimeoutMs = Number.isFinite(options.heartbeatTimeoutMs) && options.heartbeatTimeoutMs > 0
    ? options.heartbeatTimeoutMs
    : DEFAULT_HEARTBEAT_TIMEOUT_MS
  const probeTimeoutMs = Number.isFinite(options.probeTimeoutMs) && options.probeTimeoutMs > 0
    ? options.probeTimeoutMs
    : DEFAULT_PROBE_TIMEOUT_MS
  const failoverMinMs = Number.isFinite(options.failoverMinMs) && options.failoverMinMs >= 0
    ? options.failoverMinMs
    : DEFAULT_FAILOVER_MIN_MS
  const failoverMaxMs = Number.isFinite(options.failoverMaxMs) && options.failoverMaxMs >= failoverMinMs
    ? options.failoverMaxMs
    : Math.max(failoverMinMs, DEFAULT_FAILOVER_MAX_MS)
  const random = typeof options.random === 'function' ? options.random : Math.random
  const now = typeof options.now === 'function' ? options.now : () => Date.now()

  const onSnapshot = options.onSnapshot
  const onConfigChange = options.onConfigChange
  const onAckAlert = options.onAckAlert
  const onRoleChange = options.onRoleChange
  const onError = options.onError

  const aggregator = createStateAggregator({ heartbeatTimeoutMs, now })

  let role = 'idle'
  let disposed = false
  let started = false
  let readyPromise = null
  let resolveReady = null
  let readyResolved = false
  let server = null
  let serverSocketIno = undefined
  let clientSocket = null
  let heartbeatTimer = null
  let reaperTimer = null
  let failoverTimer = null
  let leaderHostId = null
  let leaderHostKind = null

  const clientEntries = new Map() // socket -> { socket, hostId }
  const hostSockets = new Map() // hostId -> socket

  let config = normalizeStoredConfig(
    isEnvDevMode(env) ? { ...(options.initialConfig ?? DEFAULT_CONFIG), devMode: true } : (options.initialConfig ?? DEFAULT_CONFIG),
    nativeSupported
  )
  let localScope = config.scope
  let localAgentState = normalizeAgentSnapshot(options.initialAgentState)
  let localActiveCount = Number.isFinite(options.initialActiveCount) ? Math.max(0, Math.floor(options.initialActiveCount)) : 0
  let remoteSnapshot = {
    agentState: { ...localAgentState },
    hosts: [],
    companionAlive: false,
    nativeSupported,
    fallbackReason,
  }

  let companion = options.companion ?? null
  let companionOwned = Boolean(options.companion)

  const economyPath = resolveSharedEconomyPath({
    env, homeDir,
    economyPath: options.economyPath ?? env.PET_CURSOR_ECONOMY_PATH
      ?? (configPath ? path.join(path.dirname(configPath), 'economy.json') : undefined),
  })
  const backupPath = resolveDevBackupPath(economyPath)
  let memoryDevBackup = null
  const persistEconomy = options.persistEconomy ?? (persistConfig || Boolean(options.economyPath))
  let ledger = createEconomy(null, now())
  let economy = economySnapshot(ledger, config.coat)
  let dirty = false
  let loadError = false
  let flushTimer, wageTimer, lastTick, careAccSec = 0
  let stamina = 100
  const pending = new Map()

  function companionConfigPayload() {
    return {
      ...config,
      equipped: economy.current.equipped,
      care: economy.current.care,
      supplies: computeSuppliesSummary(economy.current.inventory),
    }
  }

  function hasDevBackup() {
    return persistEconomy ? fsImpl.existsSync(backupPath) : Boolean(memoryDevBackup)
  }

  function ensureDevBackup() {
    if (loadError) return
    if (persistEconomy) {
      if (fsImpl.existsSync(backupPath)) return
      try {
        writeJsonAtomic(backupPath, ledger, fsImpl)
      } catch (error) {
        onError?.(error)
      }
      return
    }
    if (!memoryDevBackup) memoryDevBackup = structuredClone(ledger)
  }

  function flush() {
    clearTimeout(flushTimer)
    flushTimer = null
    if (!dirty) return
    try {
      writeJsonAtomic(economyPath, ledger, fsImpl)
      dirty = false
    } catch (error) {
      onError?.(error)
      if (!disposed) scheduleFlush()
    }
  }

  function scheduleFlush() {
    if (!persistEconomy) return
    dirty = true
    if (!flushTimer) {
      flushTimer = setTimeout(flush, 2800)
      flushTimer.unref?.()
    }
  }

  function publishEconomy() {
    economy = economySnapshot(ledger, config.coat, { hasDevBackup: hasDevBackup() })
    const msg = { type: 'economy_snapshot', economy, stamina }
    if (Buffer.byteLength(JSON.stringify(msg)) >= 16384) throw Error('Oversized economy snapshot')
    broadcastToFollowers(msg)
  }

  function updateStamina(value) {
    if (disposed || role !== 'leader' || !Number.isFinite(value)) return
    const n = Math.round(Math.max(0, Math.min(100, value)))
    if (n === stamina) return
    stamina = n
    publishEconomy()
    emitSnapshot()
  }

  function exitDevMode(restore) {
    if (!config.devMode) return { ok: false, error: 'dev_mode_disabled' }
    if (restore) {
      if (persistEconomy && fsImpl.existsSync(backupPath)) {
        const raw = readJsonFile(backupPath, fsImpl)
        if (raw?.version !== 1 || !raw.pets || typeof raw.pets !== 'object' || Array.isArray(raw.pets)) {
          return { ok: false, error: 'restore_failed' }
        }
        const restored = createEconomy(raw, now())
        try {
          writeJsonAtomic(economyPath, restored, fsImpl)
          clearTimeout(flushTimer)
          flushTimer = null
          dirty = false
        } catch (error) {
          onError?.(error)
          return { ok: false, error: 'save_failed' }
        }
        ledger = restored
        try { fsImpl.unlinkSync(backupPath) } catch {}
      } else if (!persistEconomy && memoryDevBackup) {
        ledger = createEconomy(memoryDevBackup, now())
      }
      memoryDevBackup = null
    } else {
      if (persistEconomy) {
        try {
          writeJsonAtomic(economyPath, ledger, fsImpl)
          clearTimeout(flushTimer)
          flushTimer = null
          dirty = false
        } catch (error) {
          onError?.(error)
          return { ok: false, error: 'save_failed' }
        }
        try { if (fsImpl.existsSync(backupPath)) fsImpl.unlinkSync(backupPath) } catch {}
      }
      memoryDevBackup = null
    }
    config = normalizeStoredConfig({ ...config, devMode: false, scope: localScope }, nativeSupported)
    persistCurrentConfig()
    publishEconomy()
    companion?.sendConfig?.(companionConfigPayload())
    onConfigChange?.({ ...config, scope: localScope }, { fromNative: false, sourceHostId: null })
    notifyAndBroadcast()
    return { ok: true }
  }

  function transact(action) {
    if (loadError) return { ok: false, error: 'load_failed' }
    if (action?.type === 'dev_exit_restore') return exitDevMode(true)
    if (action?.type === 'dev_exit_keep') return exitDevMode(false)
    const result = applyEconomyAction(ledger, action, config, now())
    if (!result.ok) return result
    const immediate = isShopAction(action) || isDevAction(action)
    if (immediate && persistEconomy) {
      try {
        writeJsonAtomic(economyPath, result.state, fsImpl)
        dirty = false
      } catch (error) {
        onError?.(error)
        return { ok: false, error: 'save_failed' }
      }
    } else if (!immediate) scheduleFlush()
    const before = ledger.pets[config.coat]
    const beforeCare = computeCareState(before.care)
    const beforeSupplies = computeSuppliesSummary(before.inventory)
    ledger = result.state
    const after = ledger.pets[config.coat]
    const afterCare = computeCareState(after.care)
    const afterSupplies = computeSuppliesSummary(after.inventory)
    const suppliesChanged = beforeSupplies.foodCount !== afterSupplies.foodCount
      || beforeSupplies.careCount !== afterSupplies.careCount
    const careVisualChanged = beforeCare.hungry !== afterCare.hungry
      || beforeCare.dirty !== afterCare.dirty
      || beforeCare.vibrant !== afterCare.vibrant
    const careDisplayChanged = careVisualChanged
      || Math.round(beforeCare.hunger) !== Math.round(afterCare.hunger)
      || Math.round(beforeCare.cleanliness) !== Math.round(afterCare.cleanliness)
    if (immediate || before.coins !== after.coins || careDisplayChanged || suppliesChanged) {
      if (result.petAction?.staminaGain > 0) stamina = Math.min(100, stamina + result.petAction.staminaGain)
      publishEconomy()
      if (SLOT_CHANGE.has(action.type) || careVisualChanged || suppliesChanged) companion?.sendConfig?.(companionConfigPayload())
      emitSnapshot()
      if (result.petAction) {
        const action = result.petAction
        companion?.sendAction?.(action)
        broadcastToFollowers({ type: 'pet_action', action })
        options.onPetAction?.(action)
      }
    }
    return { ok: true }
  }

  function tick(forceCare = false) {
    const t = now()
    const dt = (t - lastTick) / 1000
    lastTick = t
    if (role !== 'leader') return
    if (dt > 0) {
      if (config.mode === 'work') transact({ type: 'work_tick', dt })
      careAccSec += dt
      if (forceCare || careAccSec >= 60 || dt > 120) {
        const careDt = careAccSec
        careAccSec = 0
        if (careDt > 0) transact({ type: 'care_tick', dt: careDt })
      }
    } else if (forceCare && careAccSec > 0) {
      const careDt = careAccSec
      careAccSec = 0
      transact({ type: 'care_tick', dt: careDt })
    }
  }

  function startLedger() {
    if (persistEconomy && fsImpl.existsSync(economyPath)) {
      const raw = readJsonFile(economyPath, fsImpl)
      // Never overwrite unreadable or newer ledgers with a fresh balance.
      if (raw?.version !== 1 || !raw.pets || typeof raw.pets !== 'object' || Array.isArray(raw.pets)) {
        loadError = true
        onError?.(new Error('Unreadable or unsupported pet economy ledger'))
      } else {
        const t = now()
        ledger = createEconomy(raw, t)
        if (t > ledger.pets[config.coat].care.updatedAt) {
          const catchup = applyEconomyAction(ledger, { type: 'care_tick' }, config, t)
          if (catchup.ok) {
            ledger = catchup.state
            scheduleFlush()
          }
        }
      }
    }
    if (config.devMode) ensureDevBackup()
    economy = economySnapshot(ledger, config.coat, { hasDevBackup: hasDevBackup() })
    lastTick = now()
    careAccSec = 0
    wageTimer = setInterval(tick, 1000)
    wageTimer.unref?.()
  }

  // Only the elected leader owns the clock, ledger and disk. Do not replay
  // timed-out shop requests: a purchase may already have reached disk.
  async function economyAction(input) {
    if (role === 'connecting') await readyPromise
    if (disposed || (!isClientEconomyAction(input) && !['earn_dsh_usage', 'earn_orca_tokens', 'earn_orca_activity'].includes(input?.type))) {
      return { ok: false, error: 'invalid_action' }
    }
    const action = { ...input, coat: input.coat ?? config.coat }
    if (action.type === 'earn_orca_tokens' && config.mode !== 'work') action.eligible = false
    if (role === 'leader') return transact(action)
    if (role !== 'follower' || !clientSocket) return { ok: false, error: 'offline' }
    return new Promise(resolve => {
      const requestId = randomBytes(12).toString('hex')
      function done(result) {
        clearTimeout(timer)
        pending.delete(requestId)
        resolve(result)
      }
      const timer = setTimeout(() => done({ ok: false, error: 'timeout' }), 4000)
      pending.set(requestId, done)
      if (!writeJsonLine(clientSocket, { type: 'economy_action', requestId, action })) done({ ok: false, error: 'offline' })
    })
  }

  function finishReady() {
    if (!readyResolved && resolveReady) {
      readyResolved = true
      resolveReady()
    }
  }

  function setRole(nextRole) {
    if (role === nextRole) return
    role = nextRole
    if (role === 'leader') {
      leaderHostId = hostId
      leaderHostKind = hostKind
    }
    onRoleChange?.(role)
  }

  function clearHeartbeatTimer() {
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  }

  function clearReaperTimer() {
    if (reaperTimer !== null) {
      clearInterval(reaperTimer)
      reaperTimer = null
    }
  }

  function clearFailoverTimer() {
    if (failoverTimer !== null) {
      clearTimeout(failoverTimer)
      failoverTimer = null
    }
  }

  function persistCurrentConfig() {
    if (!persistConfig) return
    try {
      saveSharedConfig(config, {
        configPath,
        mirrorPath: mirrorConfigPath,
        env,
        homeDir,
        nativeSupported,
        fsImpl,
      })
    } catch (error) {
      onError?.(error)
    }
  }

  function buildSnapshot() {
    if (role === 'leader') {
      return {
        role,
        leaderHostId: hostId,
        leaderHostKind: hostKind,
        config: { ...config, scope: localScope },
        economy,
        stamina,
        agentState: aggregator.getSnapshot(),
        hosts: aggregator.getHosts().map((slot) => ({
          hostId: slot.hostId,
          hostKind: slot.hostKind,
          scope: slot.scope,
          state: slot.state,
          activeCount: slot.activeCount,
          isLeader: slot.hostId === hostId,
        })),
        companionAlive: Boolean(companion?.alive),
        nativeSupported,
        fallbackReason,
      }
    }
    return {
      role,
      leaderHostId,
      leaderHostKind,
      config: { ...config, scope: localScope },
      economy,
      stamina,
      agentState: remoteSnapshot.agentState,
      hosts: remoteSnapshot.hosts.map((slot) => ({ ...slot })),
      companionAlive: remoteSnapshot.companionAlive,
      nativeSupported: remoteSnapshot.nativeSupported,
      fallbackReason: remoteSnapshot.fallbackReason,
    }
  }

  function buildWireSnapshot() {
    return {
      type: 'state_snapshot',
      leaderHostId: hostId,
      leaderHostKind: hostKind,
      config: pickSyncedConfig(config),
      agentState: aggregator.getSnapshot(),
      hosts: aggregator.getHosts().map((slot) => ({
        hostId: slot.hostId,
        hostKind: slot.hostKind,
        scope: slot.scope,
        state: slot.state,
        activeCount: slot.activeCount,
        isLeader: slot.hostId === hostId,
      })),
      companionAlive: Boolean(companion?.alive),
      nativeSupported,
      fallbackReason,
    }
  }

  function emitSnapshot() {
    if (disposed) return
    onSnapshot?.(buildSnapshot())
  }

  function broadcastToFollowers(payload) {
    if (role !== 'leader') return
    for (const entry of clientEntries.values()) {
      writeJsonLine(entry.socket, payload)
    }
  }

  function notifyAndBroadcast() {
    if (disposed) return
    if (role === 'leader') {
      broadcastToFollowers(buildWireSnapshot())
    }
    emitSnapshot()
  }

  function ensureCompanionInstance() {
    if (companion) return companion
    if (!companionFactory) return null
    companion = companionFactory({
      onStats: msg => {
        if (!msg.coat || msg.coat === config.coat) updateStamina(msg.stamina)
      },
      onConfigChanged: (msg) => {
        if (disposed || role !== 'leader') return
        const patch = extractSyncedPatch(msg)
        if (Object.keys(patch).length === 0) return
        applyLeaderConfigPatch(patch, { fromNative: true })
      },
      onAckAlert: (seq) => {
        if (disposed || role !== 'leader') return
        performLeaderAck(seq)
      },
      onQuickAction: (actionName) => {
        if (disposed || role !== 'leader') return
        if (actionName === 'quick_feed' || actionName === 'quick_care') {
          transact({ type: actionName, coat: config.coat })
        }
      },
      onAliveChange: () => {
        if (disposed || role !== 'leader') return
        notifyAndBroadcast()
      },
      onUnexpectedExit: ({ previousMode }) => {
        if (disposed || role !== 'leader') return
        if (previousMode === 'play' && config.mode === 'play') {
          config = normalizeStoredConfig({ ...config, mode: 'work', scope: localScope }, nativeSupported)
          persistCurrentConfig()
          companion?.sendConfig?.(companionConfigPayload())
          onConfigChange?.({ ...config, scope: localScope }, { fromNative: true, reason: 'unexpected_exit' })
          notifyAndBroadcast()
        }
      },
      onError: (error) => {
        if (!disposed) onError?.(error)
      },
    })
    companionOwned = Boolean(companion)
    return companion
  }

  function syncCompanion({ fromNative = false, includeConfig = true } = {}) {
    if (disposed || role !== 'leader') return
    const needsCompanion = config.mode !== 'paused' && nativeSupported && aggregator.hasScreenHost()
    if (needsCompanion) {
      const comp = ensureCompanionInstance()
      if (!comp || comp.nativeSupported === false) return
      const wasAlive = Boolean(comp.alive)
      if (!wasAlive) {
        comp.start()
      }
      if (!fromNative && (includeConfig || !wasAlive)) {
        comp.sendConfig(companionConfigPayload())
      }
      comp.sendAgent(aggregator.getSnapshot())
    } else if (companion?.alive) {
      void companion.stop()
    }
  }

  function applyLeaderConfigPatch(patch, { fromNative = false, sourceHostId = null } = {}) {
    const syncedPatch = extractSyncedPatch(patch)
    const hasScope = Object.hasOwn(patch, 'scope') && (patch.scope === 'screen' || patch.scope === 'window')
    if (hasScope && sourceHostId === null) {
      localScope = nativeSupported ? patch.scope : 'window'
    }
    const nextConfig = normalizeStoredConfig(
      { ...config, ...syncedPatch, scope: localScope },
      nativeSupported
    )
    const switched = config.coat !== nextConfig.coat
    const modeChanged = config.mode !== nextConfig.mode
    const enteringDev = !config.devMode && nextConfig.devMode
    if (switched || modeChanged) tick(true)
    config = nextConfig
    if (switched && !loadError && ledger.pets[config.coat]?.care) {
      // Newly activated pet stays frozen at its stored vitals while resting.
      ledger = {
        ...ledger,
        pets: {
          ...ledger.pets,
          [config.coat]: {
            ...ledger.pets[config.coat],
            care: { ...ledger.pets[config.coat].care, updatedAt: now() },
          },
        },
      }
      scheduleFlush()
    }
    if (enteringDev) ensureDevBackup()
    if (switched || modeChanged) {
      stamina = 100
      publishEconomy()
      if (switched) fromNative = false
    } else if (enteringDev) {
      publishEconomy()
    }
    persistCurrentConfig()
    if (hasScope && sourceHostId === null) {
      aggregator.upsertHost(hostId, {
        hostKind,
        scope: localScope,
        state: localAgentState.state,
        toolName: localAgentState.toolName,
        seq: localAgentState.seq,
        alertAcked: localAgentState.alertAcked,
        activeCount: localActiveCount,
        local: true,
      }, now())
    }
    syncCompanion({ fromNative })
    onConfigChange?.({ ...config, scope: localScope }, { fromNative, sourceHostId })
    notifyAndBroadcast()
    return buildSnapshot()
  }

  function performLeaderAck(seq) {
    const res = aggregator.ackAlert(seq)
    if (!res.acked && res.hostAcks.length === 0) return res
    const localAck = res.hostAcks.find((item) => item.hostId === hostId)
    if (localAck) {
      localAgentState = { ...localAgentState, alertAcked: true }
      onAckAlert?.(localAck.seq)
    }
    for (const item of res.hostAcks) {
      if (item.hostId === hostId) continue
      const targetSocket = hostSockets.get(item.hostId)
      if (targetSocket) {
        writeJsonLine(targetSocket, { type: 'ack_alert', seq: item.seq })
      }
    }
    notifyAndBroadcast()
    return res
  }

  function registerLocalSlotAsLeader() {
    aggregator.upsertHost(hostId, {
      hostKind,
      scope: localScope,
      state: localAgentState.state,
      toolName: localAgentState.toolName,
      seq: localAgentState.seq,
      alertAcked: localAgentState.alertAcked,
      activeCount: localActiveCount,
      local: true,
    }, now())
  }

  function startReaper() {
    clearReaperTimer()
    const interval = Math.min(5000, Math.max(50, Math.floor(heartbeatTimeoutMs / 3)))
    reaperTimer = setInterval(() => {
      if (disposed || role !== 'leader') return
      const res = aggregator.pruneStale(now())
      if (res.prunedIds.length > 0) {
        for (const prunedId of res.prunedIds) {
          const sock = hostSockets.get(prunedId)
          if (sock) {
            hostSockets.delete(prunedId)
            try { sock.destroy() } catch {}
          }
        }
        syncCompanion({ includeConfig: false })
        notifyAndBroadcast()
      }
    }, interval)
    if (typeof reaperTimer?.unref === 'function') reaperTimer.unref()
  }

  function detachClientEntry(entry) {
    if (!clientEntries.has(entry.socket)) return
    clientEntries.delete(entry.socket)
    if (entry.hostId && hostSockets.get(entry.hostId) === entry.socket) {
      hostSockets.delete(entry.hostId)
      const res = aggregator.removeHost(entry.hostId)
      if (res.removed && !disposed && role === 'leader') {
        syncCompanion({ includeConfig: false })
        notifyAndBroadcast()
      }
    }
  }

  function handleLeaderMessage(entry, msg) {
    if (disposed || role !== 'leader' || !msg || typeof msg !== 'object') return
    const type = msg.type
    if (type === 'hello') {
      const remoteId = typeof msg.hostId === 'string' && msg.hostId.trim() ? msg.hostId.trim() : null
      if (!remoteId) return
      if (entry.hostId && entry.hostId !== remoteId && hostSockets.get(entry.hostId) === entry.socket) {
        hostSockets.delete(entry.hostId)
        aggregator.removeHost(entry.hostId)
      }
      entry.hostId = remoteId
      hostSockets.set(remoteId, entry.socket)
      writeJsonLine(entry.socket, { type: 'economy_snapshot', economy, stamina })
      const remoteAgent = normalizeAgentSnapshot(msg.agentState)
      aggregator.upsertHost(remoteId, {
        hostKind: typeof msg.hostKind === 'string' && msg.hostKind ? msg.hostKind : 'unknown',
        scope: msg.scope === 'window' ? 'window' : 'screen',
        state: remoteAgent.state,
        toolName: remoteAgent.toolName,
        seq: remoteAgent.seq,
        alertAcked: remoteAgent.alertAcked,
        activeCount: Number.isFinite(msg.activeCount) ? msg.activeCount : undefined,
        local: false,
      }, now())
      syncCompanion({ includeConfig: false })
      notifyAndBroadcast()
      return
    }
    if (type === 'heartbeat') {
      const remoteId = entry.hostId ?? (typeof msg.hostId === 'string' ? msg.hostId : null)
      if (remoteId) aggregator.touchHost(remoteId, now())
      return
    }
    if (type === 'agent_state') {
      const remoteId = entry.hostId ?? (typeof msg.hostId === 'string' ? msg.hostId : null)
      if (!remoteId) return
      const remoteAgent = normalizeAgentSnapshot(msg.agentState)
      aggregator.upsertHost(remoteId, {
        hostKind: typeof msg.hostKind === 'string' && msg.hostKind ? msg.hostKind : undefined,
        scope: msg.scope === 'window' ? 'window' : (msg.scope === 'screen' ? 'screen' : undefined),
        state: remoteAgent.state,
        toolName: remoteAgent.toolName,
        seq: remoteAgent.seq,
        alertAcked: remoteAgent.alertAcked,
        activeCount: Number.isFinite(msg.activeCount) ? msg.activeCount : undefined,
        local: false,
      }, now())
      syncCompanion({ includeConfig: false })
      notifyAndBroadcast()
      return
    }
    if (type === 'economy_action' && entry.hostId && typeof msg.requestId === 'string') {
      const { action, requestId } = msg
      const result = (action?.type === 'work_tick' || action?.type === 'care_tick')
        ? { ok: false, error: 'invalid_action' }
        : transact(action)
      writeJsonLine(entry.socket, { type: 'economy_result', requestId, result })
      return
    }
    if (type === 'config_patch') {
      const remoteId = entry.hostId ?? (typeof msg.hostId === 'string' ? msg.hostId : 'remote')
      const patch = msg.patch && typeof msg.patch === 'object' ? msg.patch : {}
      applyLeaderConfigPatch(patch, { fromNative: false, sourceHostId: remoteId })
      return
    }
    if (type === 'ack_alert') {
      performLeaderAck(msg.seq)
      return
    }
    if (type === 'goodbye') {
      detachClientEntry(entry)
      try { entry.socket.end() } catch {}
    }
  }

  function handleIncomingSocket(socket) {
    const entry = { socket, hostId: null }
    clientEntries.set(socket, entry)
    const feed = createNdjsonLineReader((msg) => handleLeaderMessage(entry, msg), MAX_IPC_LINE_BYTES)
    socket.on('data', feed)
    socket.on('close', () => detachClientEntry(entry))
    socket.on('error', () => detachClientEntry(entry))
  }

  function handleFollowerMessage(msg) {
    if (disposed || role !== 'follower' || !msg || typeof msg !== 'object') return
    if (msg.type === 'economy_result') {
      pending.get(msg.requestId)?.(msg.result)
      return
    }
    if (msg.type === 'economy_snapshot' && msg.economy?.current) {
      economy = msg.economy
      stamina = msg.stamina
      if (economy.coat === config.coat) emitSnapshot()
      return
    }
    if (msg.type === 'pet_action') {
      options.onPetAction?.(msg.action)
      return
    }
    if (msg.type === 'state_snapshot') {
      leaderHostId = typeof msg.leaderHostId === 'string' ? msg.leaderHostId : leaderHostId
      leaderHostKind = typeof msg.leaderHostKind === 'string' ? msg.leaderHostKind : leaderHostKind
      const synced = extractSyncedPatch(msg.config)
      if (Object.keys(synced).length > 0) {
        config = normalizeStoredConfig({ ...config, ...synced, scope: localScope }, nativeSupported)
        onConfigChange?.({ ...config, scope: localScope }, { fromLeader: true })
      }
      remoteSnapshot = {
        agentState: normalizeAgentSnapshot(msg.agentState),
        hosts: Array.isArray(msg.hosts) ? msg.hosts : [],
        companionAlive: Boolean(msg.companionAlive),
        nativeSupported: typeof msg.nativeSupported === 'boolean' ? msg.nativeSupported : nativeSupported,
        fallbackReason: msg.fallbackReason ?? fallbackReason,
      }
      emitSnapshot()
      return
    }
    if (msg.type === 'ack_alert') {
      localAgentState = { ...localAgentState, alertAcked: true }
      onAckAlert?.(msg.seq)
      emitSnapshot()
    }
  }

  function scheduleFailover() {
    if (disposed || transport !== 'ipc') return
    clearHeartbeatTimer()
    clearFailoverTimer()
    const span = Math.max(0, failoverMaxMs - failoverMinMs)
    const delay = failoverMinMs + Math.floor(random() * (span + 1))
    setRole('connecting')
    emitSnapshot()
    failoverTimer = setTimeout(() => {
      failoverTimer = null
      if (!disposed) {
        void elect(0)
      }
    }, delay)
    if (typeof failoverTimer?.unref === 'function') failoverTimer.unref()
  }

  function connectAsFollower() {
    return new Promise((resolve) => {
      if (disposed) {
        resolve({ ok: false, reason: 'disposed' })
        return
      }
      let settled = false
      let connected = false
      let socket = null

      const timer = setTimeout(() => {
        if (!connected) {
          finish({ ok: false, code: 'ETIMEDOUT' })
        }
      }, probeTimeoutMs)
      if (typeof timer?.unref === 'function') timer.unref()

      function finish(result) {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (!result.ok) {
          try { socket?.destroy?.() } catch {}
        }
        resolve(result)
      }

      try {
        socket = netImpl.connect(endpoint)
      } catch (error) {
        finish({ ok: false, code: error?.code || 'ECONNREFUSED' })
        return
      }

      const feed = createNdjsonLineReader((msg) => handleFollowerMessage(msg), MAX_IPC_LINE_BYTES)
      socket.on('data', feed)

      socket.once('connect', () => {
        if (disposed) {
          finish({ ok: false, reason: 'disposed' })
          return
        }
        connected = true
        clientSocket = socket
        setRole('follower')
        writeJsonLine(socket, {
          type: 'hello',
          hostId,
          hostKind,
          scope: localScope,
          config: pickSyncedConfig(config),
          agentState: localAgentState,
          activeCount: localActiveCount,
        })
        clearHeartbeatTimer()
        heartbeatTimer = setInterval(() => {
          if (disposed || role !== 'follower' || clientSocket !== socket) return
          writeJsonLine(socket, { type: 'heartbeat', hostId, ts: now() })
        }, heartbeatIntervalMs)
        if (typeof heartbeatTimer?.unref === 'function') heartbeatTimer.unref()
        emitSnapshot()
        finish({ ok: true })
      })

      socket.on('error', (error) => {
        if (!connected) {
          finish({ ok: false, code: error?.code || 'ECONNREFUSED' })
        }
      })

      socket.on('close', () => {
        if (clientSocket === socket) {
          clientSocket = null
          clearHeartbeatTimer()
          if (!disposed && connected) {
            scheduleFailover()
          }
        }
        if (!connected) {
          finish({ ok: false, code: 'ECONNREFUSED' })
        }
      })
    })
  }

  async function tryPromoteToLeader() {
    if (disposed) return { ok: false, reason: 'disposed' }
    if (isPosixIpc) {
      let initialStat = null
      try {
        initialStat = fsImpl.lstatSync(endpoint)
      } catch (error) {
        if (error?.code !== 'ENOENT') {
          onError?.(error)
          return { ok: false, code: error?.code || 'EIO', fatal: true }
        }
      }
      if (initialStat) {
        const probe = await probeEndpoint(endpoint, probeTimeoutMs, netImpl)
        if (disposed) {
          return { ok: false, reason: 'disposed' }
        }
        if (probe.alive) {
          return { ok: false, code: 'EADDRINUSE' }
        }
        let removal
        try {
          removal = safeRemoveDeadUnixSocket(endpoint, {
            fsImpl,
            expectedUid: uid,
            expectedIno: initialStat.ino,
          })
        } catch (error) {
          onError?.(error)
          return { ok: false, code: error?.code || 'EBADSOCKET', fatal: true }
        }
        if (!removal.removed) {
          return { ok: false, code: 'EADDRINUSE' }
        }
      }
    }

    return new Promise((resolve) => {
      if (disposed) {
        resolve({ ok: false, reason: 'disposed' })
        return
      }
      const srv = netImpl.createServer(handleIncomingSocket)
      let settled = false

      function finish(result) {
        if (settled) return
        settled = true
        resolve(result)
      }

      srv.once('error', (error) => {
        try { srv.close() } catch {}
        if (error?.code === 'EADDRINUSE') {
          finish({ ok: false, code: 'EADDRINUSE' })
          return
        }
        onError?.(error)
        finish({ ok: false, code: error?.code || 'EIO', fatal: true })
      })

      srv.listen(endpoint, () => {
        if (disposed) {
          try { srv.close() } catch {}
          finish({ ok: false, reason: 'disposed' })
          return
        }
        if (isPosixIpc) {
          try {
            fsImpl.chmodSync(endpoint, 0o600)
          } catch (error) {
            try { srv.close() } catch {}
            onError?.(error)
            finish({ ok: false, code: error?.code || 'EPERM', fatal: true })
            return
          }
          try {
            serverSocketIno = fsImpl.lstatSync(endpoint).ino
          } catch {
            serverSocketIno = undefined
          }
        }
        server = srv
        startLedger()
        setRole('leader')
        registerLocalSlotAsLeader()
        startReaper()
        syncCompanion({ includeConfig: true })
        emitSnapshot()
        finish({ ok: true })
      })
    })
  }

  async function elect(attempt = 0) {
    if (disposed) {
      finishReady()
      return
    }
    const followerRes = await connectAsFollower()
    if (followerRes.ok || disposed) {
      finishReady()
      return
    }
    const leaderRes = await tryPromoteToLeader()
    if (leaderRes.ok || disposed || leaderRes.fatal) {
      finishReady()
      return
    }
    if (leaderRes.code === 'EADDRINUSE' && attempt < MAX_EADDRINUSE_RETRIES) {
      const jitter = 20 + Math.floor(random() * 31)
      await waitMs(jitter)
      if (!disposed) {
        await elect(attempt + 1)
      }
      return
    }
    finishReady()
  }

  function start() {
    if (disposed) return readyPromise ?? Promise.resolve()
    if (started) return readyPromise
    started = true
    if (transport === 'memory') {
      startLedger()
      setRole('leader')
      registerLocalSlotAsLeader()
      syncCompanion({ includeConfig: true })
      emitSnapshot()
      readyResolved = true
      readyPromise = Promise.resolve()
      return readyPromise
    }
    setRole('connecting')
    readyPromise = new Promise((resolve) => {
      resolveReady = resolve
    })
    void elect(0)
    return readyPromise
  }

  function setAgentState(agentState, activeCount) {
    if (disposed) return
    localAgentState = normalizeAgentSnapshot(agentState)
    if (Number.isFinite(activeCount) && activeCount >= 0) {
      localActiveCount = Math.floor(activeCount)
    } else {
      localActiveCount = localAgentState.state !== 'idle' && localAgentState.state !== 'completed' ? 1 : 0
    }
    if (role === 'leader') {
      aggregator.upsertHost(hostId, {
        hostKind,
        scope: localScope,
        state: localAgentState.state,
        toolName: localAgentState.toolName,
        seq: localAgentState.seq,
        alertAcked: localAgentState.alertAcked,
        activeCount: localActiveCount,
        local: true,
      }, now())
      syncCompanion({ includeConfig: false })
      notifyAndBroadcast()
      return
    }
    if (role === 'follower' && clientSocket) {
      writeJsonLine(clientSocket, {
        type: 'agent_state',
        hostId,
        hostKind,
        scope: localScope,
        agentState: localAgentState,
        activeCount: localActiveCount,
      })
    }
  }

  function updateConfig(patch) {
    if (disposed) return buildSnapshot()
    const checked = validateConfigPatch(patch)
    if (!checked.ok) {
      return buildSnapshot()
    }
    const validPatch = checked.patch
    if (Object.hasOwn(validPatch, 'scope')) {
      localScope = nativeSupported ? validPatch.scope : 'window'
    }
    if (role === 'leader' || transport === 'memory') {
      return applyLeaderConfigPatch(validPatch, { fromNative: false, sourceHostId: null })
    }
    const syncedPatch = extractSyncedPatch(validPatch)
    config = normalizeStoredConfig({ ...config, ...syncedPatch, scope: localScope }, nativeSupported)
    if (role === 'follower' && clientSocket) {
      if (Object.keys(syncedPatch).length > 0) {
        writeJsonLine(clientSocket, { type: 'config_patch', hostId, patch: syncedPatch })
      }
      if (Object.hasOwn(validPatch, 'scope')) {
        writeJsonLine(clientSocket, {
          type: 'agent_state',
          hostId,
          hostKind,
          scope: localScope,
          agentState: localAgentState,
          activeCount: localActiveCount,
        })
      }
    }
    onConfigChange?.({ ...config, scope: localScope }, { fromLocal: true })
    emitSnapshot()
    return buildSnapshot()
  }

  function ackAlert(seq) {
    if (disposed) return
    if (role === 'leader') {
      performLeaderAck(seq)
      return
    }
    if (role === 'follower' && clientSocket) {
      writeJsonLine(clientSocket, { type: 'ack_alert', hostId, seq })
    }
  }

  async function dispose() {
    if (disposed) return
    if (role === 'leader') tick(true)
    disposed = true
    clearInterval(wageTimer)
    flush()
    for (const done of pending.values()) done({ ok: false, error: 'offline' })
    clearHeartbeatTimer()
    clearReaperTimer()
    clearFailoverTimer()
    finishReady()

    if (clientSocket) {
      const sock = clientSocket
      clientSocket = null
      try {
        writeJsonLine(sock, { type: 'goodbye', hostId })
        sock.end()
        sock.destroy()
      } catch {
        // Ignore teardown errors on client socket.
      }
    }

    // Stop native companion BEFORE dropping the IPC server so a promoting
    // follower never collides with an exiting companion's single-instance lock.
    if (companion && companionOwned) {
      try {
        if (typeof companion.dispose === 'function') {
          await companion.dispose()
        } else if (typeof companion.stop === 'function') {
          await companion.stop()
        }
      } catch {
        // Ignore companion shutdown error.
      }
    }

    for (const entry of [...clientEntries.values()]) {
      clientEntries.delete(entry.socket)
      try { entry.socket.destroy() } catch {}
    }
    hostSockets.clear()

    if (server) {
      const srv = server
      server = null
      await new Promise((resolve) => {
        try {
          srv.close(() => resolve())
        } catch {
          resolve()
        }
      })
      if (isPosixIpc && endpoint) {
        const ownedIno = serverSocketIno
        serverSocketIno = undefined
        try {
          safeRemoveDeadUnixSocket(endpoint, {
            fsImpl,
            expectedUid: uid,
            ...(ownedIno !== undefined ? { expectedIno: ownedIno } : {}),
          })
        } catch {
          // Ignore cleanup errors if another process replaced or removed the path.
        }
      }
    }
    setRole('disposed')
  }

  return {
    hostId,
    hostKind,
    transport,
    endpoint,
    start,
    whenReady: () => readyPromise ?? Promise.resolve(),
    getRole: () => role,
    getConfig: () => ({ ...config, scope: localScope }),
    getSnapshot: buildSnapshot,
    getCompanion: () => companion,
    getAggregator: () => aggregator,
    setAgentState,
    updateConfig,
    economyAction,
    ackAlert,
    dispose,
  }
}
