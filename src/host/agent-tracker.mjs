export const DEFAULT_TIMINGS = Object.freeze({
  streamingWindowMs: 300,
  errorDurationMs: 3600,
  completedDurationMs: 2600,
})

export const STATE_PRIORITY = Object.freeze([
  'waiting_approval',
  'error',
  'tool_running',
  'thinking',
  'streaming',
  'completed',
  'idle',
])

const GLOBAL_OPTIONS = Object.freeze({ global: true })

function sessionKeyFromAgent(agent) {
  return agent?.session?.id ?? agent?.id ?? '__default__'
}

function sessionKeyFromSession(session) {
  return session?.id ?? '__default__'
}

function extractToolCallId(data) {
  return data?.callId ?? data?.message?.toolCallId ?? data?.message?.source?.callId ?? null
}

function ensureSession(sessions, key) {
  let entry = sessions.get(key)
  if (!entry) {
    entry = {
      key,
      approvals: new Map(),
      pendingQuestions: new Set(),
      activeTools: new Map(),
      inTurn: false,
      running: false,
      thinking: false,
      streaming: false,
      streamingTimer: null,
    }
    sessions.set(key, entry)
  }
  return entry
}

function clearSessionTimer(entry, clearTimer) {
  if (entry.streamingTimer !== null) {
    clearTimer(entry.streamingTimer)
    entry.streamingTimer = null
  }
}

export function createAgentTracker(ctx, options = {}) {
  const timings = { ...DEFAULT_TIMINGS, ...options.timings }
  const setTimer = options.setTimeout ?? setTimeout
  const clearTimer = options.clearTimeout ?? clearTimeout

  const sessions = new Map()
  const listeners = new Set()
  const disposers = []

  let disposed = false
  let errorActive = false
  let errorTimer = null
  let completedActive = false
  let completedTimer = null
  let nextQuestionId = 1
  let nextApprovalId = 1
  let nextToolId = 1
  let seq = 0
  let ackedSeq = 0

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

  function aggregate() {
    let hasWaiting = false
    let waitingToolName = null
    let activeToolName = null
    let hasTool = false
    let hasThinking = false
    let hasStreaming = false

    for (const entry of sessions.values()) {
      if (entry.approvals.size > 0 || entry.pendingQuestions.size > 0) {
        hasWaiting = true
        if (waitingToolName === null && entry.approvals.size > 0) {
          waitingToolName = entry.approvals.values().next().value?.toolName ?? null
        }
      }
      if (entry.activeTools.size > 0) {
        hasTool = true
        if (activeToolName === null) {
          activeToolName = entry.activeTools.values().next().value ?? null
        }
      }
      if (entry.thinking || (entry.running && !entry.streaming)) {
        hasThinking = true
      }
      if (entry.streaming) {
        hasStreaming = true
      }
    }

    if (hasWaiting) return { state: 'waiting_approval', toolName: waitingToolName }
    if (errorActive) return { state: 'error', toolName: null }
    if (hasTool) return { state: 'tool_running', toolName: activeToolName }
    if (hasThinking) return { state: 'thinking', toolName: null }
    if (hasStreaming) return { state: 'streaming', toolName: null }
    if (completedActive) return { state: 'completed', toolName: null }
    return { state: 'idle', toolName: null }
  }

  function emit() {
    for (const listener of [...listeners]) {
      listener(snapshot)
    }
  }

  function recompute(options = {}) {
    if (disposed) return
    const forceBump = options === true || Boolean(options?.forceBump)
    const newAlert = Boolean(options?.newAlert)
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

    const stateChanged = enteringState || toolChanged
    if (!stateChanged && !forceBump) return

    seq += 1
    snapshot = Object.freeze({
      state: next.state,
      toolName: next.toolName,
      seq,
      alertAcked: false,
    })
    emit()
  }

  function removeSession(key) {
    const entry = sessions.get(key)
    if (!entry) return
    if (entry.streamingTimer !== null) {
      clearTimer(entry.streamingTimer)
      entry.streamingTimer = null
    }
    sessions.delete(key)
    recompute()
  }

  function subscribeEvent(eventName, handler) {
    if (typeof ctx?.on !== 'function') return
    const dispose = ctx.on(eventName, handler, GLOBAL_OPTIONS)
    if (typeof dispose === 'function') disposers.push(dispose)
  }

  function onAgentStatus(payload) {
    if (disposed || !payload) return
    const entry = ensureSession(sessions, sessionKeyFromAgent(payload.agent))
    if (payload.status === 'running') {
      entry.running = true
    } else if (payload.status === 'idle') {
      entry.running = false
      entry.inTurn = false
      entry.thinking = false
      entry.streaming = false
      if (entry.streamingTimer !== null) {
        clearTimer(entry.streamingTimer)
        entry.streamingTimer = null
      }
    }
    recompute()
  }

  function onAssistantStream(payload) {
    if (disposed || !payload) return
    const entry = ensureSession(sessions, sessionKeyFromAgent(payload.agent))
    const frame = payload.frame
    if (!frame) return
    if (frame.type === 'start') entry.streamUsage = null
    if (frame.chunk?.type === 'usage') entry.streamUsage = frame.chunk.usage ?? frame.chunk

    if (frame.type === 'start') {
      if (entry.streamingTimer !== null) {
        clearTimer(entry.streamingTimer)
        entry.streamingTimer = null
      }
      entry.streaming = false
      entry.thinking = true
      entry.inTurn = true
      recompute()
      return
    }

    if (frame.type === 'chunk') {
      const chunkType = frame.chunk?.type
      if (chunkType === 'reasoning-delta') {
        if (entry.streamingTimer !== null) {
          clearTimer(entry.streamingTimer)
          entry.streamingTimer = null
        }
        entry.streaming = false
        entry.thinking = true
        recompute()
        return
      }
      if (chunkType === 'text-delta') {
        entry.thinking = false
        entry.streaming = true
        if (entry.streamingTimer !== null) {
          clearTimer(entry.streamingTimer)
        }
        entry.streamingTimer = setTimer(() => {
          entry.streamingTimer = null
          entry.streaming = false
          if (entry.inTurn) {
            entry.thinking = true
          }
          if (!disposed) recompute()
        }, timings.streamingWindowMs)
        if (typeof entry.streamingTimer?.unref === 'function') entry.streamingTimer.unref()
        recompute()
      }
      return
    }

    if (frame.type === 'end') {
      if (entry.streamingTimer !== null) {
        clearTimer(entry.streamingTimer)
        entry.streamingTimer = null
      }
      entry.streaming = false
      if (entry.inTurn) {
        entry.thinking = true
      }
      recompute()
    }
  }

  function onAgentError() {
    if (disposed) return
    triggerError()
    recompute(true)
  }

  function onSessionEvent(sessionOrPayload, maybeEvent) {
    if (disposed) return
    const session = maybeEvent ? sessionOrPayload : sessionOrPayload?.session
    const event = maybeEvent ?? sessionOrPayload?.event
    if (!event?.type) return

    const key = sessionKeyFromSession(session)
    const entry = ensureSession(sessions, key)
    const data = event.data

    switch (event.type) {
      case 'assistant/message': {
        const turn = data?.turn ?? event.turn ?? entry.turn
        const step = data?.step ?? event.step ?? event.seq
        const chunk = Array.isArray(data?.stream) ? data.stream.findLast(c => c?.type === 'usage') : null
        const usage = data?.usage ?? chunk?.usage ?? chunk ?? entry.streamUsage
        entry.streamUsage = null
        const id = session?.id ?? event.sessionId
        if (!id || turn == null || step == null || !usage) break
        const { inputTokens, outputTokens, reasoningTokens, cacheWriteTokens, cacheReadTokens } = usage
        options.onUsage?.({
          type: 'earn_dsh_usage', key: `dsh:${id}:${turn}:${step}`,
          usage: { inputTokens, outputTokens, reasoningTokens, cacheWriteTokens, cacheReadTokens },
        })
        break
      }
      case 'approval/asked': {
        const id = String(data?.id ?? data?.callId ?? `approval-${nextApprovalId++}`)
        const isNew = !entry.approvals.has(id)
        entry.approvals.set(id, { toolName: typeof data?.toolName === 'string' ? data.toolName : null })
        recompute({ newAlert: isNew })
        break
      }
      case 'approval/decided': {
        const id = data?.id ?? data?.callId
        if (id !== undefined && id !== null) {
          entry.approvals.delete(String(id))
        } else if (entry.approvals.size > 0) {
          const oldest = entry.approvals.keys().next().value
          entry.approvals.delete(oldest)
        }
        recompute()
        break
      }
      case 'tool/call': {
        const callId = extractToolCallId(data) ?? `tool-${nextToolId++}`
        entry.activeTools.set(String(callId), typeof data?.name === 'string' ? data.name : null)
        recompute()
        break
      }
      case 'tool/result': {
        const callId = extractToolCallId(data)
        if (callId !== null) {
          entry.activeTools.delete(String(callId))
        } else if (entry.activeTools.size > 0) {
          const oldest = entry.activeTools.keys().next().value
          entry.activeTools.delete(oldest)
        }
        recompute()
        break
      }
      case 'turn/start': {
        entry.turn = data?.turn
        entry.streamUsage = null
        clearCompletedTimer()
        completedActive = false
        if (entry.streamingTimer !== null) {
          clearTimer(entry.streamingTimer)
          entry.streamingTimer = null
        }
        entry.inTurn = true
        entry.thinking = true
        entry.streaming = false
        recompute()
        break
      }
      case 'turn/end': {
        if (entry.streamingTimer !== null) {
          clearTimer(entry.streamingTimer)
          entry.streamingTimer = null
        }
        entry.inTurn = false
        entry.thinking = false
        entry.streaming = false
        entry.activeTools.clear()
        entry.approvals.clear()
        const kind = data?.reason?.kind
        if (kind === 'error') {
          triggerError()
          recompute(true)
        } else if (kind === 'completed') {
          triggerCompleted()
          recompute(true)
        } else {
          recompute()
        }
        break
      }
      default:
        break
    }
  }

  async function onUserQuestionsRequest(request, next) {
    if (disposed) return await next()
    const key = sessionKeyFromAgent(request?.agent)
    const entry = ensureSession(sessions, key)
    const token = nextQuestionId++
    entry.pendingQuestions.add(token)
    recompute({ newAlert: true })
    try {
      return await next()
    } finally {
      entry.pendingQuestions.delete(token)
      if (!disposed) recompute()
    }
  }

  function onAgentDisposed(payload) {
    if (disposed || !payload?.agent) return
    removeSession(sessionKeyFromAgent(payload.agent))
  }

  function onSessionDisposed(session) {
    if (disposed || !session) return
    removeSession(sessionKeyFromSession(session?.session ?? session))
  }

  subscribeEvent('agent/status', onAgentStatus)
  subscribeEvent('agent/assistant-stream', onAssistantStream)
  subscribeEvent('agent/error', onAgentError)
  subscribeEvent('session/event', onSessionEvent)
  subscribeEvent('user-questions/request', onUserQuestionsRequest)
  subscribeEvent('agent/disposed', onAgentDisposed)
  subscribeEvent('session/disposed', onSessionDisposed)

  return {
    getState() {
      return snapshot
    },
    ackAlert(targetSeq) {
      if (disposed) return snapshot
      if (snapshot.state !== 'waiting_approval' || snapshot.alertAcked) return snapshot
      const numeric = targetSeq === undefined || targetSeq === null ? snapshot.seq : Number(targetSeq)
      if (!Number.isFinite(numeric) || numeric < snapshot.seq) return snapshot
      ackedSeq = Math.max(ackedSeq, snapshot.seq)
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
      clearErrorTimer()
      clearCompletedTimer()
      for (const entry of sessions.values()) {
        clearSessionTimer(entry, clearTimer)
      }
      sessions.clear()
      listeners.clear()
      for (const dispose of disposers.splice(0)) {
        try {
          dispose()
        } catch {
          // Ignore subscriber teardown errors during plugin unload.
        }
      }
    },
  }
}
