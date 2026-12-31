export const DEFAULT_ORCA_TIMINGS = Object.freeze({
  errorDurationMs: 3600,
  completedDurationMs: 2600,
  toolTimeoutMs: 45000,
  reconcileIntervalMs: 30000,
})

function isLocalWorkspace(ws) {
  if (!ws || typeof ws !== 'object') return false
  return ws.hostId === 'local' || ws.hostId === null || ws.hostId === undefined
}

function normalizeStatusToSlotState(statusState) {
  if (statusState === 'permission' || statusState === 'blocked' || statusState === 'waiting') {
    return 'waiting_approval'
  }
  if (statusState === 'working') {
    return 'thinking'
  }
  return null
}

function fallbackKeyForWorkspace(workspaceId) {
  return `ws:${workspaceId}`
}

function toolKeyFromEvent(event) {
  if (typeof event?.callId === 'string' && event.callId) return event.callId
  const scope = event?.terminalId || event?.workspaceId || 'global'
  const tool = typeof event?.tool === 'string' && event.tool ? event.tool : 'tool'
  return `${scope}:${tool}`
}

export function createOrcaAgentTracker(orca, options = {}) {
  const timings = { ...DEFAULT_ORCA_TIMINGS, ...options.timings }
  const setTimer = options.setTimeout ?? setTimeout
  const clearTimer = options.clearTimeout ?? clearTimeout
  const onError = typeof options.onError === 'function' ? options.onError : null

  const sessions = new Map() // sessionKey -> { key, workspaceId, terminalId, state, toolName, isFallback, mutationSeq }
  const activeTools = new Map() // callKey -> { key, workspaceId, terminalId, toolName, timer, mutationSeq }
  const knownWorkspaceIds = new Set()
  const recentDoneKeys = new Map() // sessionKey -> mutationSeq
  const recentDoneTerminals = new Map() // terminalId -> mutationSeq
  const recentDoneWorkspaces = new Map() // workspaceId -> mutationSeq
  const listeners = new Set()

  let disposed = false
  let errorActive = false
  let errorTimer = null
  let completedActive = false
  let completedTimer = null
  let reconcileTimer = null
  let reconcileInFlight = null
  let reconcileActive = false
  let mutationSeq = 0
  let seq = 0

  let snapshot = Object.freeze({
    state: 'idle',
    toolName: null,
    seq: 0,
    alertAcked: false,
  })

  function clearErrorTimer() {
    if (errorTimer !== null) {
      clearTimer(errorTimer)
      errorTimer = null
    }
  }

  function clearCompletedTimer() {
    if (completedTimer !== null) {
      clearTimer(completedTimer)
      completedTimer = null
    }
  }

  function clearToolEntry(entry) {
    if (entry?.timer !== null && entry?.timer !== undefined) {
      clearTimer(entry.timer)
      entry.timer = null
    }
  }

  function triggerError() {
    clearErrorTimer()
    errorActive = true
    errorTimer = setTimer(() => {
      errorTimer = null
      errorActive = false
      if (!disposed) recompute()
    }, timings.errorDurationMs)
    if (typeof errorTimer?.unref === 'function') errorTimer.unref()
  }

  function triggerCompleted() {
    clearCompletedTimer()
    completedActive = true
    completedTimer = setTimer(() => {
      completedTimer = null
      completedActive = false
      if (!disposed) recompute()
    }, timings.completedDurationMs)
    if (typeof completedTimer?.unref === 'function') completedTimer.unref()
  }

  function computeActiveCount() {
    let count = 0
    const coveredTerminals = new Set()
    const coveredWorkspaces = new Set()
    for (const entry of sessions.values()) {
      if (entry.state === 'idle' || entry.state === 'completed') continue
      count += 1
      if (entry.terminalId) coveredTerminals.add(entry.terminalId)
      if (entry.workspaceId) coveredWorkspaces.add(entry.workspaceId)
    }
    for (const tool of activeTools.values()) {
      if (tool.terminalId && coveredTerminals.has(tool.terminalId)) continue
      if (!tool.terminalId && tool.workspaceId && coveredWorkspaces.has(tool.workspaceId)) continue
      count += 1
    }
    return count
  }

  function aggregate() {
    let hasWaiting = false
    let waitingToolName = null
    let hasThinking = false
    let hasTool = activeTools.size > 0
    let activeToolName = null

    if (hasTool) {
      activeToolName = activeTools.values().next().value?.toolName ?? null
    }

    for (const entry of sessions.values()) {
      if (entry.state === 'waiting_approval') {
        hasWaiting = true
        if (waitingToolName === null && entry.toolName) waitingToolName = entry.toolName
      } else if (entry.state === 'thinking') {
        hasThinking = true
      }
    }

    if (hasWaiting) return { state: 'waiting_approval', toolName: waitingToolName }
    if (errorActive) return { state: 'error', toolName: null }
    if (hasTool) return { state: 'tool_running', toolName: activeToolName }
    if (hasThinking) return { state: 'thinking', toolName: null }
    if (completedActive) return { state: 'completed', toolName: null }
    return { state: 'idle', toolName: null }
  }

  function emit() {
    const activeCount = computeActiveCount()
    for (const listener of [...listeners]) {
      listener(snapshot, activeCount)
    }
  }

  function recompute(opts = {}) {
    if (disposed) return
    const forceBump = opts === true || Boolean(opts?.forceBump)
    const newAlert = Boolean(opts?.newAlert)
    const next = aggregate()

    const prevState = snapshot.state
    const enteringState = next.state !== prevState
    const toolChanged = next.toolName !== snapshot.toolName
    const stayingInWaiting = prevState === 'waiting_approval' && next.state === 'waiting_approval'

    if (stayingInWaiting) {
      if (!newAlert && !toolChanged) return
      const nextSeq = newAlert ? (seq += 1) : seq
      const nextAlertAcked = newAlert ? false : snapshot.alertAcked
      snapshot = Object.freeze({
        state: next.state,
        toolName: next.toolName,
        seq: nextSeq,
        alertAcked: nextAlertAcked,
      })
      emit()
      return
    }

    if (!enteringState && !toolChanged && !forceBump) return

    seq += 1
    snapshot = Object.freeze({
      state: next.state,
      toolName: next.toolName,
      seq,
      alertAcked: false,
    })
    emit()
  }

  function removeWorkspaceSessions(workspaceId, maxMutationSeq = Infinity) {
    let removedAny = false
    for (const [key, entry] of sessions.entries()) {
      if (entry.workspaceId === workspaceId && (entry.mutationSeq ?? 0) <= maxMutationSeq) {
        sessions.delete(key)
        removedAny = true
      }
    }
    return removedAny
  }

  function removeToolsForTerminal(terminalId) {
    if (!terminalId) return false
    let removedAny = false
    for (const [key, tool] of activeTools.entries()) {
      if (tool.terminalId === terminalId) {
        clearToolEntry(tool)
        activeTools.delete(key)
        removedAny = true
      }
    }
    return removedAny
  }

  function removeToolsForWorkspace(workspaceId, maxMutationSeq = Infinity) {
    if (!workspaceId) return false
    let removedAny = false
    for (const [key, tool] of activeTools.entries()) {
      if (tool.workspaceId === workspaceId && (tool.mutationSeq ?? 0) <= maxMutationSeq) {
        clearToolEntry(tool)
        activeTools.delete(key)
        removedAny = true
      }
    }
    return removedAny
  }

  async function callWorkspaceList() {
    if (typeof orca?.host?.call !== 'function') return null
    try {
      return await orca.host.call('workspace.list', { includeStatus: true })
    } catch (error) {
      if (error?.code === 'invalid_params') {
        try {
          return await orca.host.call('workspace.list', {})
        } catch (fallbackErr) {
          onError?.(fallbackErr)
          return null
        }
      }
      onError?.(error)
      return null
    }
  }

  async function runReconcile() {
    if (disposed) return
    const startSeq = mutationSeq
    reconcileActive = true
    try {
      const result = await callWorkspaceList()
      if (disposed || !result || !Array.isArray(result.workspaces)) return

      const localWorkspaces = result.workspaces.filter(isLocalWorkspace)
      const presentIds = new Set()
      const activeWorkspaces = []
      let newAlert = false
      let changed = false

      for (const ws of localWorkspaces) {
        if (!ws?.id) continue
        presentIds.add(ws.id)
        knownWorkspaceIds.add(ws.id)
        const statusState = ws.status?.state
        const mapped = normalizeStatusToSlotState(statusState)
        if (mapped) {
          activeWorkspaces.push({ ws, mapped })
        } else if (statusState === 'done' || statusState === 'inactive' || statusState === 'active') {
          if (removeWorkspaceSessions(ws.id, startSeq)) changed = true
          if (statusState !== 'active' && removeToolsForWorkspace(ws.id, startSeq)) changed = true
        }
      }

      for (const oldId of [...knownWorkspaceIds]) {
        if (!presentIds.has(oldId)) {
          if (removeWorkspaceSessions(oldId, startSeq)) changed = true
          if (removeToolsForWorkspace(oldId, startSeq)) changed = true
          const stillHasEntries = [...sessions.values()].some((entry) => entry.workspaceId === oldId)
            || [...activeTools.values()].some((tool) => tool.workspaceId === oldId)
          if (!stillHasEntries) {
            knownWorkspaceIds.delete(oldId)
          }
        }
      }

      if (activeWorkspaces.length > 0 && typeof orca?.host?.call === 'function') {
        const settled = await Promise.allSettled(
          activeWorkspaces.map(({ ws }) => orca.host.call('agents.list', { workspaceId: ws.id }))
        )
        if (disposed) return

        for (let i = 0; i < activeWorkspaces.length; i += 1) {
          const { ws, mapped } = activeWorkspaces[i]
          const outcome = settled[i]
          const agents = outcome.status === 'fulfilled' && Array.isArray(outcome.value?.agents)
            ? outcome.value.agents
            : []
          const liveAgents = agents.filter((agent) => normalizeStatusToSlotState(agent?.state) !== null)

          if (liveAgents.length > 0) {
            const fbKey = fallbackKeyForWorkspace(ws.id)
            const existingFb = sessions.get(fbKey)
            if (existingFb && (existingFb.mutationSeq ?? 0) <= startSeq) {
              sessions.delete(fbKey)
              changed = true
            }
            const seenKeys = new Set()
            for (let j = 0; j < liveAgents.length; j += 1) {
              const agent = liveAgents[j]
              const agentState = normalizeStatusToSlotState(agent.state)
              const key = agent.terminalId || agent.sessionId || `${ws.id}:${j}`
              seenKeys.add(key)
              if ((recentDoneKeys.get(key) ?? 0) > startSeq) {
                continue
              }
              if (agent.terminalId && (recentDoneTerminals.get(agent.terminalId) ?? 0) > startSeq) {
                continue
              }
              const existing = sessions.get(key)
              if (existing && (existing.mutationSeq ?? 0) > startSeq) {
                continue
              }
              if (existing?.state === 'waiting_approval' && agentState === 'waiting_approval') {
                continue
              }
              // Keep an existing paneKey-indexed live session if it already tracks this terminalId.
              let matchedByTerminal = false
              if (agent.terminalId) {
                for (const slot of sessions.values()) {
                  if (slot.terminalId === agent.terminalId && slot.key !== key) {
                    seenKeys.add(slot.key)
                    if ((slot.mutationSeq ?? 0) <= startSeq && slot.state !== agentState) {
                      slot.state = agentState
                      changed = true
                      if (agentState === 'waiting_approval') newAlert = true
                    }
                    matchedByTerminal = true
                    break
                  }
                }
              }
              if (matchedByTerminal) continue
              if (!existing || existing.state !== agentState) {
                sessions.set(key, {
                  key,
                  workspaceId: ws.id,
                  terminalId: agent.terminalId ?? null,
                  state: agentState,
                  toolName: null,
                  isFallback: false,
                  mutationSeq: 0,
                })
                changed = true
                if (agentState === 'waiting_approval') newAlert = true
              }
            }
            for (const [key, entry] of sessions.entries()) {
              if (entry.workspaceId === ws.id && !entry.isFallback && !seenKeys.has(key) && (entry.mutationSeq ?? 0) <= startSeq) {
                sessions.delete(key)
                changed = true
              }
            }
          } else {
            const hasRealSession = [...sessions.values()].some(
              (entry) => entry.workspaceId === ws.id && !entry.isFallback
            )
            if (!hasRealSession && (recentDoneWorkspaces.get(ws.id) ?? 0) <= startSeq) {
              const fbKey = fallbackKeyForWorkspace(ws.id)
              const existingFb = sessions.get(fbKey)
              if (existingFb && (existingFb.mutationSeq ?? 0) > startSeq) {
                continue
              }
              if (!existingFb || existingFb.state !== mapped) {
                sessions.set(fbKey, {
                  key: fbKey,
                  workspaceId: ws.id,
                  terminalId: null,
                  state: mapped,
                  toolName: null,
                  isFallback: true,
                  mutationSeq: 0,
                })
                changed = true
                if (mapped === 'waiting_approval') newAlert = true
              }
            }
          }
        }
      }

      if (changed || newAlert) {
        recompute({ newAlert })
      }
    } finally {
      reconcileActive = false
      recentDoneKeys.clear()
      recentDoneTerminals.clear()
      recentDoneWorkspaces.clear()
    }
  }

  function reconcile() {
    if (disposed) return Promise.resolve()
    if (reconcileInFlight) return reconcileInFlight
    reconcileInFlight = runReconcile().finally(() => {
      reconcileInFlight = null
    })
    return reconcileInFlight
  }

  let poll = null
  let pollTimer = null
  let generation = 0
  let baselinePending = false
  // A poll interval spanning two pets or modes cannot be fairly apportioned.
  // Take a fresh baseline at that boundary, including when DSH made the change.
  function resetUsageWindow() {
    generation++
    baselinePending = true
    if (pollTimer && !poll) void pollUsage()
  }

  function pollUsage() {
    if (disposed || !options.onEconomy) return Promise.resolve()
    if (poll) return poll
    const ticket = generation
    const before = options.getConfig?.()
    poll = (async () => {
      try {
        if (orca.host.has && !orca.host.has('agent.listSessions')) return
        const result = await orca.host.call('agent.listSessions', { limit: 50 })
        if (disposed || !Array.isArray(result?.sessions)) return
        const sessions = result.sessions.slice(0, 50).map(({ sessionId, totalTokens, workspaceId }) =>
          ({ sessionId, totalTokens, workspaceId }))
        const current = options.getConfig?.()
        const eligible = !baselinePending && ticket === generation
          && (!before || (before.coat === current?.coat && before.mode === 'work'))
        const settlement = await options.onEconomy({ type: 'earn_orca_tokens', sessions, eligible })
        if (ticket === generation && settlement?.ok !== false) baselinePending = false
      } catch {
        // Older hosts and denied history access still report tool activity.
      }
    })().finally(() => {
      poll = null
      if (ticket !== generation && !disposed) void pollUsage()
    })
    return poll
  }

  function startUsage() {
    if (disposed || pollTimer || !options.onEconomy) return
    pollTimer = setInterval(pollUsage, 15000)
    pollTimer.unref?.()
    void pollUsage()
  }

  function reportActivity(workspaceId) {
    if (!options.onEconomy) return
    const before = options.getConfig?.()
    void Promise.resolve(poll).then(() => {
      if (!disposed && (!before || (before.mode === 'work' && before.coat === options.getConfig?.()?.coat))) {
        return options.onEconomy({ type: 'earn_orca_activity', workspaceId })
      }
    }).catch(() => {})
  }

  function handleAgentStatusChanged(payload) {
    if (disposed || !payload || typeof payload !== 'object') return
    if (payload.state === 'done' || payload.state === 'idle') void pollUsage()
    const workspaceId = payload.workspaceListId ?? payload.workspaceId ?? null
    const terminalId = typeof payload.terminalId === 'string' && payload.terminalId ? payload.terminalId : null
    const sessionKey = payload.paneKey || payload.sessionId || terminalId
      || (workspaceId ? fallbackKeyForWorkspace(workspaceId) : '__default__')

    let wasWorking = sessions.get(sessionKey)?.state === 'thinking'
      || Boolean(workspaceId && sessions.get(fallbackKeyForWorkspace(workspaceId))?.state === 'thinking')
    if (!wasWorking && terminalId) {
      for (const entry of sessions.values()) {
        if (entry.terminalId === terminalId && entry.state === 'thinking') {
          wasWorking = true
          break
        }
      }
    }

    if (workspaceId) {
      sessions.delete(fallbackKeyForWorkspace(workspaceId))
      knownWorkspaceIds.add(workspaceId)
    }
    if (terminalId) {
      for (const [key, entry] of sessions.entries()) {
        if (key !== sessionKey && entry.terminalId === terminalId) {
          sessions.delete(key)
        }
      }
    }

    const mapped = normalizeStatusToSlotState(payload.state)
    if (mapped === 'waiting_approval') {
      const prev = sessions.get(sessionKey)
      const isNew = !prev || prev.state !== 'waiting_approval'
      const nextMutationSeq = ++mutationSeq
      recentDoneKeys.delete(sessionKey)
      if (terminalId) recentDoneTerminals.delete(terminalId)
      if (workspaceId) recentDoneWorkspaces.delete(workspaceId)
      sessions.set(sessionKey, {
        key: sessionKey,
        workspaceId,
        terminalId,
        state: 'waiting_approval',
        toolName: null,
        isFallback: false,
        mutationSeq: nextMutationSeq,
      })
      recompute({ newAlert: isNew })
      return
    }

    if (mapped === 'thinking') {
      clearCompletedTimer()
      completedActive = false
      const nextMutationSeq = ++mutationSeq
      recentDoneKeys.delete(sessionKey)
      if (terminalId) recentDoneTerminals.delete(terminalId)
      if (workspaceId) recentDoneWorkspaces.delete(workspaceId)
      sessions.set(sessionKey, {
        key: sessionKey,
        workspaceId,
        terminalId,
        state: 'thinking',
        toolName: null,
        isFallback: false,
        mutationSeq: nextMutationSeq,
      })
      recompute()
      return
    }

    if (payload.state === 'done') {
      const nextMutationSeq = ++mutationSeq
      if (reconcileActive) {
        recentDoneKeys.set(sessionKey, nextMutationSeq)
        if (terminalId) recentDoneTerminals.set(terminalId, nextMutationSeq)
        if (workspaceId) recentDoneWorkspaces.set(workspaceId, nextMutationSeq)
      }
      const hadSession = sessions.delete(sessionKey)
      const hadTools = removeToolsForTerminal(terminalId)
      const wasActive = hadSession || hadTools
      if (wasWorking && payload.mainAgent?.outcome !== 'failure') {
        reportActivity(workspaceId)
      }
      if (wasActive) {
        if (payload.mainAgent?.outcome === 'failure') {
          triggerError()
          recompute({ forceBump: true })
        } else {
          triggerCompleted()
          recompute({ forceBump: true })
        }
      } else {
        recompute()
      }
      return
    }

    if (payload.state === 'idle') {
      const nextMutationSeq = ++mutationSeq
      if (reconcileActive) {
        recentDoneKeys.set(sessionKey, nextMutationSeq)
        if (terminalId) recentDoneTerminals.set(terminalId, nextMutationSeq)
        if (workspaceId) recentDoneWorkspaces.set(workspaceId, nextMutationSeq)
      }
      const hadSession = sessions.delete(sessionKey)
      const hadTools = removeToolsForTerminal(terminalId)
      if (wasWorking) {
        reportActivity(workspaceId)
      }
      if (hadSession || hadTools) {
        recompute()
      }
    }
  }

  function handleWorkspaceChanged(payload) {
    if (disposed) return
    const wsId = payload?.context?.workspaceId
    if (wsId && !knownWorkspaceIds.has(wsId)) {
      void reconcile()
    }
  }

  // Strictly synchronous, zero await, zero throws, always returns undefined.
  function onToolBefore(event) {
    try {
      if (disposed || !event || typeof event !== 'object') return undefined
      const key = toolKeyFromEvent(event)
      const existing = activeTools.get(key)
      if (existing) clearToolEntry(existing)
      const entry = {
        key,
        workspaceId: typeof event.workspaceId === 'string' && event.workspaceId ? event.workspaceId : null,
        terminalId: typeof event.terminalId === 'string' && event.terminalId ? event.terminalId : null,
        toolName: typeof event.tool === 'string' && event.tool ? event.tool : null,
        timer: null,
        mutationSeq: ++mutationSeq,
      }
      entry.timer = setTimer(() => {
        const current = activeTools.get(key)
        if (current === entry) {
          entry.timer = null
          activeTools.delete(key)
          if (!disposed) recompute()
        }
      }, timings.toolTimeoutMs)
      if (typeof entry.timer?.unref === 'function') entry.timer.unref()
      activeTools.set(key, entry)
      recompute()
    } catch {
      // Never interfere with agent tool execution.
    }
    return undefined
  }

  // Strictly synchronous, zero await, zero throws, always returns undefined.
  function onToolAfter(event) {
    try {
      if (disposed || !event || typeof event !== 'object') return undefined
      const key = toolKeyFromEvent(event)
      const existing = activeTools.get(key)
      const workspaceId = event.workspaceId ?? existing?.workspaceId
      reportActivity(workspaceId)
      if (existing) {
        clearToolEntry(existing)
        activeTools.delete(key)
        recompute()
      }
    } catch {
      // Never interfere with agent tool execution.
    }
    return undefined
  }

  function startReconcileLoop() {
    if (reconcileTimer !== null || !Number.isFinite(timings.reconcileIntervalMs) || timings.reconcileIntervalMs <= 0) {
      return
    }
    reconcileTimer = setTimer(() => {
      reconcileTimer = null
      if (disposed) return
      void reconcile().finally(() => {
        if (!disposed) startReconcileLoop()
      })
    }, timings.reconcileIntervalMs)
    if (typeof reconcileTimer?.unref === 'function') reconcileTimer.unref()
  }

  if (options.autoStart !== false) {
    void reconcile()
    startReconcileLoop()
  }

  return {
    getState: () => snapshot,
    getActiveCount: computeActiveCount,
    reconcile,
    pollUsage,
    startUsage,
    resetUsageWindow,
    handleAgentStatusChanged,
    handleWorkspaceChanged,
    onToolBefore,
    onToolAfter,
    ackAlert(targetSeq) {
      if (disposed) return snapshot
      if (snapshot.state !== 'waiting_approval' || snapshot.alertAcked) return snapshot
      const numeric = targetSeq === undefined || targetSeq === null ? snapshot.seq : Number(targetSeq)
      if (!Number.isFinite(numeric) || numeric < snapshot.seq) return snapshot
      snapshot = Object.freeze({ ...snapshot, alertAcked: true })
      emit()
      return snapshot
    },
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {}
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      clearInterval(pollTimer)
      clearErrorTimer()
      clearCompletedTimer()
      if (reconcileTimer !== null) {
        clearTimer(reconcileTimer)
        reconcileTimer = null
      }
      for (const entry of activeTools.values()) {
        clearToolEntry(entry)
      }
      activeTools.clear()
      sessions.clear()
      knownWorkspaceIds.clear()
      recentDoneKeys.clear()
      recentDoneTerminals.clear()
      recentDoneWorkspaces.clear()
      listeners.clear()
    },
  }
}
