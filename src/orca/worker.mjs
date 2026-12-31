import { isClientEconomyAction } from '../shared/economy.mjs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createNativeCompanion, detectNativeSupport } from '../host/native-companion.mjs'
import { createCompanionBroker } from '../shared/companion-broker.mjs'
import {
  COATS,
  MODES,
  loadSharedConfig,
  validateConfigPatch,
} from '../shared/shared-config.mjs'
import { createOrcaAgentTracker } from './orca-agent-tracker.mjs'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const STATUS_BAR_ITEM_ID = 'pet-status'

const COAT_LABELS = Object.freeze({
  black: '黑猫',
  orange: '橘猫',
  cola: '美短·可乐',
  yuanbao: '英短·元宝',
  wubai: '银渐层·五百',
  dog: '棕小狗',
  pug: '巴哥犬',
  dachshund: '腊肠犬',
  hamster: '金丝熊仓鼠',
  rabbit: '灰兔子',
})

const STATE_SHORT_LABELS = Object.freeze({
  waiting_approval: '等待你处理!',
  error: '遇到错误',
  tool_running: '调用工具中',
  thinking: '思考中',
  streaming: '回复中',
  completed: '刚完成',
  idle: '空闲漫游',
})

function formatStatusBarPayload(snapshot) {
  const cfg = snapshot.config ?? {}
  const coatName = COAT_LABELS[cfg.coat] ?? '萌宠'
  const state = snapshot.agentState?.state ?? 'idle'
  const mode = { work: '营业', play: '玩耍', paused: '暂停' }[cfg.mode]
  const text = `${coatName.split('·').pop()} · ${mode} · ${snapshot.economy?.current.coins ?? 0}币`
  let tone = 'neutral'
  if (cfg.mode === 'play') tone = 'success'
  if (cfg.mode === 'work') {
    if (state === 'waiting_approval') tone = 'warning'
    else if (state === 'error') tone = 'danger'
    else if (['tool_running', 'thinking', 'streaming'].includes(state)) tone = 'accent'
    else if (state === 'completed') tone = 'success'
  }

  const trimmedText = text.length > 64 ? text.slice(0, 64) : text
  const leader = snapshot.leaderHostKind ? `Leader: ${snapshot.leaderHostKind.toUpperCase()}` : '连接中'
  const hostCount = Array.isArray(snapshot.hosts) ? snapshot.hosts.length : 1
  const rawTooltip = `桌面萌宠 · ${STATE_SHORT_LABELS[state] ?? state}（${leader} · ${hostCount} 个宿主在线）：点击切换 营业模式 / 玩耍模式 / 暂停`
  const tooltip = rawTooltip.length > 256 ? rawTooltip.slice(0, 256) : rawTooltip

  return { id: STATUS_BAR_ITEM_ID, text: trimmedText, icon: 'bot', tone, tooltip }
}

function createCheckMockCompanion() {
  let alive = false
  return {
    get nativeSupported() { return true },
    get fallbackReason() { return null },
    get alive() { return alive },
    start() { alive = true; return true },
    async stop() { alive = false },
    sendConfig() { return true },
    sendAction() { return true },
    sendAgent() { return true },
    async dispose() { alive = false },
  }
}

let activeSession = null

export default function activate(orca) {
  if (activeSession) {
    void activeSession.dispose()
    activeSession = null
  }

  let disposed = false
  let tracker = null
  let broker = null
  let unsubTracker = null
  let lastStatusKey = ''
  let lastPanelKey = ''
  let checkMode = false
  let extraSimulatedHosts = []
  const disposables = []

  function buildEnrichedSnapshot() {
    if (!broker) {
      return {
        role: 'connecting',
        leaderHostId: null,
        leaderHostKind: null,
        config: {
          mode: 'work',
          scope: 'screen',
          coat: 'black',
          scale: 0.78,
          lowPower: false,
          keepPointer: false,
          soundBubble: true,
          devMode: false,
        },
        agentState: { state: 'idle', toolName: null, seq: 0, alertAcked: false },
        hosts: [],
        companionAlive: false,
        nativeSupported: true,
        fallbackReason: null,
      }
    }
    const snap = broker.getSnapshot()
    if (checkMode && extraSimulatedHosts.length > 0) {
      const mergedHosts = [
        ...snap.hosts,
        ...extraSimulatedHosts.filter((item) => item && !snap.hosts.some((h) => h.hostId === item.hostId)),
      ]
      return { ...snap, hosts: mergedHosts }
    }
    return snap
  }

  function pushStatusBar(snapshot) {
    if (disposed || typeof orca?.host?.call !== 'function') return
    const payload = formatStatusBarPayload(snapshot)
    const key = `${payload.text}|${payload.tone}|${payload.tooltip}`
    if (key === lastStatusKey) return
    lastStatusKey = key
    void orca.host.call('statusBar.update', payload).catch(() => {})
  }

  function pushPanelUpdate(snapshot) {
    if (disposed || typeof orca?.panels?.post !== 'function') return
    const key = JSON.stringify({
      role: snapshot.role,
      leaderHostId: snapshot.leaderHostId,
      config: snapshot.config,
      economy: snapshot.economy,
      stamina: snapshot.stamina,
      agentState: snapshot.agentState,
      hosts: snapshot.hosts,
      companionAlive: snapshot.companionAlive,
      nativeSupported: snapshot.nativeSupported,
      fallbackReason: snapshot.fallbackReason,
    })
    if (key === lastPanelKey) return
    lastPanelKey = key
    try {
      orca.panels.post('pet.stateChanged', snapshot)
    } catch {
      // No open panel listener.
    }
  }

  function emitAll() {
    if (disposed) return
    const snap = buildEnrichedSnapshot()
    pushStatusBar(snap)
    pushPanelUpdate(snap)
  }

  function registerDisposable(item) {
    if (item && typeof item.dispose === 'function') {
      disposables.push(item)
    }
  }

  tracker = createOrcaAgentTracker(orca, {
    autoStart: false,
    onEconomy: action => broker?.economyAction(action),
    getConfig: () => broker?.getConfig(),
    onError: (err) => {
      orca?.log?.(`pet-cursor tracker error: ${err?.message ?? String(err)}`)
    },
  })

  // Register hooks strictly synchronously (no async/await, always return undefined).
  if (typeof orca?.hooks?.on === 'function') {
    registerDisposable(orca.hooks.on('agent.tool.before', function onToolBeforeHook(event) {
      tracker?.onToolBefore(event)
      return undefined
    }))
    registerDisposable(orca.hooks.on('agent.tool.after', function onToolAfterHook(event) {
      tracker?.onToolAfter(event)
      return undefined
    }))
  }

  if (typeof orca?.events?.on === 'function') {
    registerDisposable(orca.events.on('agent.status.changed', (payload) => {
      tracker?.handleAgentStatusChanged(payload)
    }))
    registerDisposable(orca.events.on('workspace.changed', (payload) => {
      tracker?.handleWorkspaceChanged(payload)
    }))
  }

  async function readStorageValue(key) {
    try {
      if (typeof orca?.storage?.get === 'function') {
        return await orca.storage.get(key)
      }
    } catch {
      // Ignore absent or denied storage reads.
    }
    return null
  }

  async function init() {
    const rawCheckMode = await readStorageValue('_checkMode')
    if (disposed) return
    checkMode = rawCheckMode === true

    const [rawCheckHosts, rawTestConfigPath, rawTestSocketPath, rawTestTransport, rawLegacyConfig] = await Promise.all([
      checkMode ? readStorageValue('_checkHosts') : Promise.resolve(null),
      readStorageValue('_testConfigPath'),
      readStorageValue('_testSocketPath'),
      readStorageValue('_testBrokerTransport'),
      readStorageValue('config'),
    ])
    if (disposed) return

    if (checkMode && Array.isArray(rawCheckHosts)) {
      extraSimulatedHosts = rawCheckHosts
    }

    const support = checkMode
      ? { nativeSupported: true, fallbackReason: null }
      : detectNativeSupport({ packageRoot: PACKAGE_ROOT })

    const explicitConfigPath = typeof rawTestConfigPath === 'string' && rawTestConfigPath.trim()
      ? rawTestConfigPath.trim()
      : undefined
    const explicitSocketPath = typeof rawTestSocketPath === 'string' && rawTestSocketPath.trim()
      ? rawTestSocketPath.trim()
      : undefined
    const transport = (checkMode || rawTestTransport === 'memory')
      ? 'memory'
      : 'ipc'

    const loaded = checkMode
      ? {
        config: rawLegacyConfig && typeof rawLegacyConfig === 'object'
          ? {
            mode: 'work',
            scope: 'screen',
            coat: 'black',
            scale: 0.78,
            lowPower: false,
            keepPointer: false,
            soundBubble: true,
            devMode: false,
            ...rawLegacyConfig,
          }
          : {
            mode: 'work',
            scope: 'screen',
            coat: 'black',
            scale: 0.78,
            lowPower: false,
            keepPointer: false,
            soundBubble: true,
            devMode: false,
          },
        path: null,
      }
      : loadSharedConfig({
        configPath: explicitConfigPath,
        legacyPath: explicitConfigPath ? null : undefined,
        legacyConfig: rawLegacyConfig,
        nativeSupported: support.nativeSupported,
        persistMigrated: true,
      })

    let previous = loaded.config
    const mockComp = checkMode ? createCheckMockCompanion() : null

    broker = createCompanionBroker({
      hostKind: 'orca',
      transport,
      socketPath: explicitSocketPath,
      configPath: explicitConfigPath,
      persistConfig: !checkMode,
      persistEconomy: !checkMode,
      initialConfig: loaded.config,
      initialAgentState: tracker.getState(),
      initialActiveCount: tracker.getActiveCount(),
      nativeSupported: support.nativeSupported,
      fallbackReason: support.fallbackReason,
      companion: mockComp,
      companionFactory: checkMode ? null : (callbacks) => createNativeCompanion({
        packageRoot: PACKAGE_ROOT,
        dshHome: path.join(os.homedir(), '.pet-cursor'),
        onConfigChanged: callbacks.onConfigChanged,
        onAckAlert: callbacks.onAckAlert,
        onQuickAction: callbacks.onQuickAction,
        onStats: callbacks.onStats,
        onAliveChange: callbacks.onAliveChange,
        onUnexpectedExit: callbacks.onUnexpectedExit,
        onError: callbacks.onError,
      }),
      onConfigChange: next => {
        if (next.coat !== previous.coat || next.mode !== previous.mode) tracker?.resetUsageWindow()
        previous = next
      },
      onSnapshot: () => emitAll(),
      onAckAlert: (seq) => tracker?.ackAlert(seq),
      onError: (err) => {
        orca?.log?.(`pet-cursor broker error: ${err?.message ?? String(err)}`)
      },
    })

    unsubTracker = tracker.subscribe((agentState, activeCount) => {
      if (disposed || !broker) return
      broker.setAgentState(agentState, activeCount)
      emitAll()
    })

    await broker.start()
    if (disposed) return
    tracker.startUsage()
    await tracker.reconcile()
    if (disposed) return
    emitAll()
  }

  const readyPromise = init()

  async function applyPatch(patch) {
    await readyPromise
    if (disposed || !broker) return buildEnrichedSnapshot()
    const checked = validateConfigPatch(patch)
    if (!checked.ok) {
      throw Object.assign(new Error(checked.error), { code: 'invalid_params' })
    }
    broker.updateConfig(checked.patch)
    const snap = buildEnrichedSnapshot()
    pushStatusBar(snap)
    pushPanelUpdate(snap)
    return snap
  }

  if (typeof orca?.commands?.register === 'function') {
    registerDisposable(orca.commands.register('cycle-mode', async () => {
      await readyPromise
      const cur = broker?.getConfig()?.mode ?? 'work'
      const idx = MODES.indexOf(cur)
      const nextMode = MODES[(idx + 1) % MODES.length]
      await applyPatch({ mode: nextMode })
      const label = nextMode === 'work' ? '营业模式' : (nextMode === 'play' ? '玩耍模式' : '已暂停')
      return `桌面萌宠已切换至：${label}`
    }))
    registerDisposable(orca.commands.register('next-coat', async () => {
      await readyPromise
      const cur = broker?.getConfig()?.coat ?? 'black'
      const idx = COATS.indexOf(cur)
      const nextCoat = COATS[(idx + 1) % COATS.length]
      await applyPatch({ coat: nextCoat })
      return `桌面萌宠已切换至：${COAT_LABELS[nextCoat] ?? nextCoat}`
    }))
  }

  if (typeof orca?.panels?.handle === 'function') {
    registerDisposable(orca.panels.handle('pet.getState', async () => {
      await readyPromise
      return buildEnrichedSnapshot()
    }))
    registerDisposable(orca.panels.handle('pet.economyAction', async input => {
      await readyPromise
      if (!isClientEconomyAction(input) || !broker) throw new Error('invalid_action')
      const result = await broker.economyAction(input)
      if (!result.ok) throw new Error(result.error)
      return buildEnrichedSnapshot()
    }))
    registerDisposable(orca.panels.handle('pet.updateConfig', async (input) => {
      return applyPatch(input)
    }))
  }

  const session = {
    async dispose() {
      if (disposed) return
      disposed = true
      if (unsubTracker) {
        unsubTracker()
        unsubTracker = null
      }
      for (const item of disposables.splice(0)) {
        try {
          item.dispose()
        } catch {
          // Ignore teardown failures during worker unload.
        }
      }
      if (tracker) {
        tracker.dispose()
        tracker = null
      }
      if (broker) {
        const b = broker
        broker = null
        await b.dispose()
      }
    },
  }

  activeSession = session
}

export async function deactivate() {
  if (!activeSession) return
  const session = activeSession
  activeSession = null
  await session.dispose()
}
