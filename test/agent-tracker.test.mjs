import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createAgentTracker } from '../src/host/agent-tracker.mjs'

function createMockCtx() {
  const listeners = new Map()
  const calls = []

  return {
    calls,
    on(event, handler, options) {
      calls.push({ event, options })
      let list = listeners.get(event)
      if (!list) {
        list = []
        listeners.set(event, list)
      }
      list.push(handler)
      return () => {
        const idx = list.indexOf(handler)
        if (idx >= 0) list.splice(idx, 1)
      }
    },
    emit(event, ...args) {
      const list = listeners.get(event) ?? []
      for (const fn of [...list]) {
        fn(...args)
      }
    },
    async waterfall(event, payload, fallback) {
      const list = listeners.get(event) ?? []
      const run = (index) => {
        if (index >= list.length) return fallback()
        return list[index](payload, () => run(index + 1))
      }
      return run(0)
    },
    listenerCount(event) {
      return (listeners.get(event) ?? []).length
    },
  }
}

function createFakeTimers() {
  let nextId = 1
  const tasks = new Map()

  return {
    tasks,
    setTimeout(fn, ms) {
      const id = nextId++
      const task = { id, fn, ms }
      tasks.set(id, task)
      return {
        id,
        unref() {},
      }
    },
    clearTimeout(handle) {
      if (handle && handle.id !== undefined) tasks.delete(handle.id)
    },
    runAllByMs(ms) {
      const matching = [...tasks.values()].filter((t) => t.ms === ms)
      for (const task of matching) {
        if (tasks.delete(task.id)) task.fn()
      }
    },
    runById(id) {
      const task = tasks.get(id)
      if (!task) return
      tasks.delete(id)
      task.fn()
    },
  }
}

test('subscribes to all required Cordis events with { global: true }', () => {
  const ctx = createMockCtx()
  const tracker = createAgentTracker(ctx)

  const required = [
    'agent/status',
    'agent/assistant-stream',
    'agent/error',
    'session/event',
    'user-questions/request',
  ]
  for (const eventName of required) {
    const match = ctx.calls.find((c) => c.event === eventName)
    assert.ok(match, `missing subscription for ${eventName}`)
    assert.deepEqual(match.options, { global: true }, `${eventName} must pass { global: true }`)
  }
  assert.ok(ctx.calls.every((c) => c.options?.global === true))
  tracker.dispose()
  for (const eventName of required) {
    assert.equal(ctx.listenerCount(eventName), 0)
  }
})

test('7-state priority order and multi-session aggregation', async () => {
  const ctx = createMockCtx()
  const timers = createFakeTimers()
  const tracker = createAgentTracker(ctx, {
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  })
  const s1 = { id: 'sess-1' }
  const s2 = { id: 'sess-2' }
  const a1 = { id: 'agent-1', session: s1 }
  const a2 = { id: 'agent-2', session: s2 }

  assert.equal(tracker.getState().state, 'idle')

  // P6 completed
  ctx.emit('session/event', s1, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(tracker.getState().state, 'completed')

  // P5 streaming overrides completed
  ctx.emit('agent/assistant-stream', { agent: a2, frame: { type: 'chunk', chunk: { type: 'text-delta', text: 'hi' } } })
  assert.equal(tracker.getState().state, 'streaming')

  // P4 thinking overrides streaming
  ctx.emit('agent/assistant-stream', { agent: a1, frame: { type: 'chunk', chunk: { type: 'reasoning-delta', text: 'hmm' } } })
  assert.equal(tracker.getState().state, 'thinking')

  // P3 tool_running overrides thinking (ref-counted by callId, real DSH message.toolCallId shape)
  ctx.emit('session/event', s2, { type: 'tool/call', data: { callId: 'c1', name: 'bash' } })
  ctx.emit('session/event', s2, { type: 'tool/call', data: { callId: 'c2', name: 'read_file' } })
  assert.equal(tracker.getState().state, 'tool_running')
  assert.equal(tracker.getState().toolName, 'bash')

  // First tool result uses real DSH event.data.message.toolCallId
  ctx.emit('session/event', s2, {
    type: 'tool/result',
    data: { message: { toolCallId: 'c1', source: { kind: 'tool', callId: 'c1' } } },
  })
  assert.equal(tracker.getState().state, 'tool_running')
  assert.equal(tracker.getState().toolName, 'read_file')

  // P2 error overrides tool_running
  ctx.emit('agent/error', { agent: a1, turn: 1, step: 1, error: new Error('boom') })
  assert.equal(tracker.getState().state, 'error')

  // P1 waiting_approval overrides error
  ctx.emit('session/event', s1, { type: 'approval/asked', data: { id: 'appr-1', toolName: 'exec' } })
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getState().toolName, 'exec')

  // ack_alert silences current waiting_approval alert
  const waitingSeq = tracker.getState().seq
  tracker.ackAlert(waitingSeq)
  assert.equal(tracker.getState().alertAcked, true)

  // Resolving approval drops back to error (still active)
  ctx.emit('session/event', s1, { type: 'approval/decided', data: { id: 'appr-1', outcome: 'approved' } })
  assert.equal(tracker.getState().state, 'error')

  // Error transient expires after 3600ms -> back to tool_running (c2 still running)
  timers.runAllByMs(3600)
  assert.equal(tracker.getState().state, 'tool_running')

  // Closing c2 drops back to thinking (a1 reasoning)
  ctx.emit('session/event', s2, { type: 'tool/result', data: { message: { toolCallId: 'c2' } } })
  assert.equal(tracker.getState().state, 'thinking')

  // Finishing s1 & streaming timer expires -> completed (still active until 2600ms)
  ctx.emit('agent/status', { agent: a1, status: 'idle' })
  assert.equal(tracker.getState().state, 'streaming')
  timers.runAllByMs(300)
  assert.equal(tracker.getState().state, 'completed')

  // Completed transient expires after 2600ms -> idle
  timers.runAllByMs(2600)
  assert.equal(tracker.getState().state, 'idle')

  tracker.dispose()
  assert.equal(timers.tasks.size, 0)
})

test('streaming 300ms sliding window resets on each text-delta chunk', () => {
  const ctx = createMockCtx()
  const timers = createFakeTimers()
  const tracker = createAgentTracker(ctx, {
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  })
  const agent = { id: 'a1', session: { id: 's1' } }

  ctx.emit('agent/assistant-stream', { agent, frame: { type: 'chunk', chunk: { type: 'text-delta', text: 'a' } } })
  assert.equal(tracker.getState().state, 'streaming')
  const firstId = [...timers.tasks.keys()][0]

  ctx.emit('agent/assistant-stream', { agent, frame: { type: 'chunk', chunk: { type: 'text-delta', text: 'b' } } })
  assert.equal(timers.tasks.has(firstId), false, 'previous streaming timer must be cleared')
  assert.equal(timers.tasks.size, 1)
  assert.equal(tracker.getState().state, 'streaming')

  timers.runAllByMs(300)
  assert.equal(tracker.getState().state, 'idle')
  tracker.dispose()
})

test('completed and error transients survive immediate agent/status idle', () => {
  const ctx = createMockCtx()
  const timers = createFakeTimers()
  const tracker = createAgentTracker(ctx, {
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  })
  const session = { id: 's1' }
  const agent = { id: 'a1', session }

  ctx.emit('session/event', session, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  ctx.emit('agent/status', { agent, status: 'idle' })
  assert.equal(tracker.getState().state, 'completed')
  timers.runAllByMs(2600)
  assert.equal(tracker.getState().state, 'idle')

  ctx.emit('session/event', session, { type: 'turn/end', data: { turn: 2, reason: { kind: 'error' } } })
  ctx.emit('agent/status', { agent, status: 'idle' })
  assert.equal(tracker.getState().state, 'error')
  timers.runAllByMs(3600)
  assert.equal(tracker.getState().state, 'idle')

  tracker.dispose()
})

test('user-questions/request waterfall passes through return value and thrown error losslessly', async () => {
  const ctx = createMockCtx()
  const tracker = createAgentTracker(ctx)
  const agent = { id: 'a1', session: { id: 's1' } }

  // Return value pass-through
  const expectedAnswer = { answers: [{ id: 'q1', value: 'yes' }] }
  let releaseResolve
  const pending = new Promise((resolve) => { releaseResolve = resolve })
  const askPromise = ctx.waterfall('user-questions/request', { agent, questions: [] }, () => pending)

  assert.equal(tracker.getState().state, 'waiting_approval')
  releaseResolve(expectedAnswer)
  const actualAnswer = await askPromise
  assert.deepEqual(actualAnswer, expectedAnswer)
  assert.equal(tracker.getState().state, 'idle')

  // Error pass-through
  const boom = Object.assign(new Error('USER_ABORTED'), { code: 'ASK_ABORTED' })
  let rejectPending
  const failing = new Promise((_, reject) => { rejectPending = reject })
  const errPromise = ctx.waterfall('user-questions/request', { agent, questions: [] }, () => failing)

  assert.equal(tracker.getState().state, 'waiting_approval')
  rejectPending(boom)
  await assert.rejects(errPromise, (err) => err === boom)
  assert.equal(tracker.getState().state, 'idle')

  tracker.dispose()
})

test('dispose clears all active timers and prevents further notifications', () => {
  const ctx = createMockCtx()
  const timers = createFakeTimers()
  const tracker = createAgentTracker(ctx, {
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  })
  const changes = []
  tracker.subscribe((s) => changes.push(s.state))

  ctx.emit('agent/assistant-stream', { agent: { id: 'a1', session: { id: 's1' } }, frame: { type: 'chunk', chunk: { type: 'text-delta', text: 'x' } } })
  ctx.emit('agent/error', { agent: { id: 'a1', session: { id: 's1' } }, error: new Error('x') })
  ctx.emit('session/event', { id: 's2' }, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.ok(timers.tasks.size >= 3)

  tracker.dispose()
  assert.equal(timers.tasks.size, 0)
  const countAfterDispose = changes.length
  ctx.emit('agent/error', { agent: { id: 'a1', session: { id: 's1' } }, error: new Error('late') })
  assert.equal(changes.length, countAfterDispose)
})

test('B2: unrelated session turn/end (completed & error) preserves waiting_approval alertAcked and seq; new approval ap-2 or exit+reenter resets alertAcked', () => {
  const ctx = createMockCtx()
  const timers = createFakeTimers()
  const tracker = createAgentTracker(ctx, {
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  })
  const sessA = { id: 'sess-A' }
  const sessB = { id: 'sess-B' }

  ctx.emit('session/event', sessA, { type: 'approval/asked', data: { id: 'ap-1', toolName: 'exec' } })
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getState().alertAcked, false)

  const seqBefore = tracker.getState().seq
  tracker.ackAlert(seqBefore)
  assert.equal(tracker.getState().alertAcked, true)

  ctx.emit('session/event', sessB, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getState().alertAcked, true)
  assert.equal(tracker.getState().seq, seqBefore)

  ctx.emit('session/event', sessB, { type: 'turn/end', data: { turn: 2, reason: { kind: 'error' } } })
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getState().alertAcked, true)
  assert.equal(tracker.getState().seq, seqBefore)

  // New approval ap-2 must reset alertAcked and bump seq
  ctx.emit('session/event', sessA, { type: 'approval/asked', data: { id: 'ap-2', toolName: 'write_file' } })
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getState().alertAcked, false)
  assert.ok(tracker.getState().seq > seqBefore)

  const seqAfterAp2 = tracker.getState().seq
  tracker.ackAlert(seqAfterAp2)
  assert.equal(tracker.getState().alertAcked, true)

  // Exit waiting_approval completely and re-enter with ap-3
  ctx.emit('session/event', sessA, { type: 'approval/decided', data: { id: 'ap-1', outcome: 'approved' } })
  ctx.emit('session/event', sessA, { type: 'approval/decided', data: { id: 'ap-2', outcome: 'approved' } })
  timers.runAllByMs(3600)
  assert.notEqual(tracker.getState().state, 'waiting_approval')

  ctx.emit('session/event', sessA, { type: 'approval/asked', data: { id: 'ap-3', toolName: 'bash' } })
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getState().alertAcked, false)

  tracker.dispose()
})

test('B3: missing callId uses monotonic fallback IDs without collision', () => {
  const ctx = createMockCtx()
  const tracker = createAgentTracker(ctx)
  const s1 = { id: 's1' }

  ctx.emit('session/event', s1, { type: 'tool/call', data: { name: 't1' } })
  ctx.emit('session/event', s1, { type: 'tool/call', data: { name: 't2' } })
  ctx.emit('session/event', s1, { type: 'tool/result', data: {} })
  ctx.emit('session/event', s1, { type: 'tool/call', data: { name: 't3' } })
  ctx.emit('session/event', s1, { type: 'tool/result', data: {} })

  assert.equal(tracker.getState().state, 'tool_running')
  assert.equal(tracker.getState().toolName, 't3')
  tracker.dispose()
})

test('B3: missing approval id uses monotonic fallback IDs without collision', () => {
  const ctx = createMockCtx()
  const tracker = createAgentTracker(ctx)
  const s1 = { id: 's1' }

  ctx.emit('session/event', s1, { type: 'approval/asked', data: { toolName: 'a1' } })
  ctx.emit('session/event', s1, { type: 'approval/asked', data: { toolName: 'a2' } })
  ctx.emit('session/event', s1, { type: 'approval/decided', data: {} })
  ctx.emit('session/event', s1, { type: 'approval/asked', data: { toolName: 'a3' } })
  ctx.emit('session/event', s1, { type: 'approval/decided', data: {} })

  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getState().toolName, 'a3')
  tracker.dispose()
})

test('QA-S1: turn/end clears lingering approvals for that session', () => {
  const ctx = createMockCtx()
  const timers = createFakeTimers()
  const tracker = createAgentTracker(ctx, {
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  })
  const s1 = { id: 's1' }

  ctx.emit('session/event', s1, { type: 'approval/asked', data: { id: 'ap-stale', toolName: 'exec' } })
  assert.equal(tracker.getState().state, 'waiting_approval')

  ctx.emit('session/event', s1, { type: 'turn/end', data: { turn: 1, reason: { kind: 'aborted' } } })
  assert.equal(tracker.getState().state, 'idle')

  tracker.dispose()
})

test('QA-S2: turn/start clears pending completed transient so subsequent abort returns idle', () => {
  const ctx = createMockCtx()
  const timers = createFakeTimers()
  const tracker = createAgentTracker(ctx, {
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  })
  const s1 = { id: 's1' }

  ctx.emit('session/event', s1, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(tracker.getState().state, 'completed')

  ctx.emit('session/event', s1, { type: 'turn/start', data: { turn: 2 } })
  assert.equal(tracker.getState().state, 'thinking')

  ctx.emit('session/event', s1, { type: 'turn/end', data: { turn: 2, reason: { kind: 'aborted' } } })
  assert.equal(tracker.getState().state, 'idle')

  tracker.dispose()
})
