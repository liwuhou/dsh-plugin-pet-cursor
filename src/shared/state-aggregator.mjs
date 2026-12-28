export const STATE_PRIORITY = Object.freeze([
  'waiting_approval',
  'error',
  'tool_running',
  'thinking',
  'streaming',
  'completed',
  'idle',
])

export const DEFAULT_HEARTBEAT_TIMEOUT_MS = 15000

const PRIORITY_INDEX = new Map(STATE_PRIORITY.map((state, idx) => [state, idx]))

export function normalizeAgentStateName(state) {
  return PRIORITY_INDEX.has(state) ? state : 'idle'
}

export function computeAggregatedState(hosts) {
  let bestState = 'idle'
  let bestRank = PRIORITY_INDEX.get('idle')
  let waitingToolName = null
  let fallbackWaitingToolName = null
  let hasUnackedAlert = false
  let toolRunningName = null
  let activeCount = 0
  let hasScreenHost = false

  for (const slot of hosts) {
    if (!slot || typeof slot !== 'object') continue
    if (slot.scope === 'screen') hasScreenHost = true
    const state = normalizeAgentStateName(slot.state)
    const rank = PRIORITY_INDEX.get(state)
    const count = Number.isFinite(slot.activeCount) && slot.activeCount >= 0
      ? Math.floor(slot.activeCount)
      : (state !== 'idle' && state !== 'completed' ? 1 : 0)
    activeCount += count

    if (state === 'waiting_approval') {
      if (!slot.alertAcked) {
        hasUnackedAlert = true
        if (waitingToolName === null && typeof slot.toolName === 'string' && slot.toolName) {
          waitingToolName = slot.toolName
        }
      }
      if (fallbackWaitingToolName === null && typeof slot.toolName === 'string' && slot.toolName) {
        fallbackWaitingToolName = slot.toolName
      }
    }

    if (state === 'tool_running' && toolRunningName === null && typeof slot.toolName === 'string' && slot.toolName) {
      toolRunningName = slot.toolName
    }

    if (rank < bestRank) {
      bestRank = rank
      bestState = state
    }
  }

  let toolName = null
  if (bestState === 'waiting_approval') {
    toolName = waitingToolName ?? fallbackWaitingToolName
  } else if (bestState === 'tool_running') {
    toolName = toolRunningName
  }

  return {
    state: bestState,
    toolName,
    hasUnackedAlert: bestState === 'waiting_approval' ? hasUnackedAlert : false,
    activeCount,
    hasScreenHost,
  }
}

export function createStateAggregator(options = {}) {
  const heartbeatTimeoutMs = Number.isFinite(options.heartbeatTimeoutMs) && options.heartbeatTimeoutMs > 0
    ? options.heartbeatTimeoutMs
    : DEFAULT_HEARTBEAT_TIMEOUT_MS
  const now = typeof options.now === 'function' ? options.now : () => Date.now()

  const hosts = new Map()
  let seq = 0
  let snapshot = Object.freeze({
    state: 'idle',
    toolName: null,
    seq: 0,
    alertAcked: false,
  })

  function recompute(newAlert = false) {
    const agg = computeAggregatedState(hosts.values())
    const prevState = snapshot.state
    const enteringState = agg.state !== prevState
    const toolChanged = agg.toolName !== snapshot.toolName
    const stayingInWaiting = prevState === 'waiting_approval' && agg.state === 'waiting_approval'

    if (stayingInWaiting) {
      const alertAcked = newAlert ? false : !agg.hasUnackedAlert
      if (!newAlert && !toolChanged && alertAcked === snapshot.alertAcked) {
        return { changed: false, snapshot }
      }
      if (newAlert) {
        seq += 1
      }
      snapshot = Object.freeze({
        state: agg.state,
        toolName: agg.toolName,
        seq,
        alertAcked,
      })
      return { changed: true, snapshot }
    }

    if (!enteringState && !toolChanged) {
      return { changed: false, snapshot }
    }

    seq += 1
    snapshot = Object.freeze({
      state: agg.state,
      toolName: agg.toolName,
      seq,
      alertAcked: agg.state === 'waiting_approval' ? !agg.hasUnackedAlert : false,
    })
    return { changed: true, snapshot }
  }

  function upsertHost(hostId, data = {}, timestamp = now()) {
    if (typeof hostId !== 'string' || !hostId) {
      return { changed: false, snapshot }
    }
    const prev = hosts.get(hostId)
    const nextState = normalizeAgentStateName(data.state)
    const nextSeq = Number.isFinite(data.seq) ? data.seq : (prev?.seq ?? 0)
    const nextAlertAcked = typeof data.alertAcked === 'boolean' ? data.alertAcked : false
    const nextActiveCount = Number.isFinite(data.activeCount) && data.activeCount >= 0
      ? Math.floor(data.activeCount)
      : (nextState !== 'idle' && nextState !== 'completed' ? 1 : 0)

    const slot = {
      hostId,
      hostKind: typeof data.hostKind === 'string' && data.hostKind ? data.hostKind : (prev?.hostKind ?? 'unknown'),
      scope: data.scope === 'window' ? 'window' : (data.scope === 'screen' ? 'screen' : (prev?.scope ?? 'screen')),
      state: nextState,
      toolName: typeof data.toolName === 'string' && data.toolName ? data.toolName : null,
      seq: nextSeq,
      alertAcked: nextState === 'waiting_approval' ? nextAlertAcked : false,
      activeCount: nextActiveCount,
      local: typeof data.local === 'boolean' ? data.local : Boolean(prev?.local),
      updatedAt: Number.isFinite(timestamp) ? timestamp : now(),
    }

    const becameWaiting = nextState === 'waiting_approval'
      && !slot.alertAcked
      && (!prev || prev.state !== 'waiting_approval' || prev.alertAcked || nextSeq > prev.seq)

    hosts.set(hostId, slot)
    return recompute(becameWaiting)
  }

  function touchHost(hostId, timestamp = now()) {
    const slot = hosts.get(hostId)
    if (!slot) return false
    slot.updatedAt = Number.isFinite(timestamp) ? timestamp : now()
    return true
  }

  function removeHost(hostId) {
    const removed = hosts.delete(hostId)
    if (!removed) return { removed: false, changed: false, snapshot }
    const res = recompute(false)
    return { removed: true, ...res }
  }

  function pruneStale(timestamp = now()) {
    const prunedIds = []
    for (const [hostId, slot] of hosts.entries()) {
      if (slot.local) continue
      if (timestamp - slot.updatedAt > heartbeatTimeoutMs) {
        hosts.delete(hostId)
        prunedIds.push(hostId)
      }
    }
    if (prunedIds.length === 0) {
      return { prunedIds, changed: false, snapshot }
    }
    const res = recompute(false)
    return { prunedIds, ...res }
  }

  function ackAlert(targetSeq) {
    if (snapshot.state !== 'waiting_approval') {
      return { acked: false, snapshot, hostAcks: [] }
    }
    const numeric = targetSeq === undefined || targetSeq === null ? snapshot.seq : Number(targetSeq)
    if (!Number.isFinite(numeric) || numeric < snapshot.seq) {
      return { acked: false, snapshot, hostAcks: [] }
    }

    const hostAcks = []
    for (const slot of hosts.values()) {
      if (slot.state === 'waiting_approval') {
        slot.alertAcked = true
        hostAcks.push({ hostId: slot.hostId, seq: slot.seq })
      }
    }

    if (snapshot.alertAcked && hostAcks.length === 0) {
      return { acked: false, snapshot, hostAcks }
    }

    const changed = !snapshot.alertAcked
    if (changed) {
      snapshot = Object.freeze({ ...snapshot, alertAcked: true })
    }
    return { acked: changed || hostAcks.length > 0, snapshot, hostAcks }
  }

  function hasScreenHost() {
    for (const slot of hosts.values()) {
      if (slot.scope === 'screen') return true
    }
    return false
  }

  function getHosts() {
    return [...hosts.values()].map((slot) => ({
      hostId: slot.hostId,
      hostKind: slot.hostKind,
      scope: slot.scope,
      state: slot.state,
      toolName: slot.toolName,
      seq: slot.seq,
      alertAcked: slot.alertAcked,
      activeCount: slot.activeCount,
      local: slot.local,
      updatedAt: slot.updatedAt,
    }))
  }

  return {
    upsertHost,
    touchHost,
    removeHost,
    pruneStale,
    ackAlert,
    hasScreenHost,
    getHosts,
    getSnapshot: () => snapshot,
  }
}
