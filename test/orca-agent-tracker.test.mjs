import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { test } from 'node:test'
import { createOrcaAgentTracker } from '../src/orca/orca-agent-tracker.mjs'

function createFakeClock() {
  let now = 0
  let nextId = 1
  const timers = new Map()
  return {
    get activeCount() { return timers.size },
    setTimeout(fn, delay) {
      const id = nextId++
      const entry = { id, at: now + delay, fn, unrefCalled: false }
      timers.set(id, entry)
      return {
        id,
        unref() { entry.unrefCalled = true },
      }
    },
    clearTimeout(handle) {
      if (handle && typeof handle.id === 'number') timers.delete(handle.id)
    },
    advance(ms) {
      const target = now + ms
      while (true) {
        let earliest = null
        for (const entry of timers.values()) {
          if (entry.at <= target && (!earliest || entry.at < earliest.at)) {
            earliest = entry
          }
        }
        if (!earliest) break
        timers.delete(earliest.id)
        now = earliest.at
        earliest.fn()
      }
      now = target
    },
  }
}

test('reconcile covers all local worktree and folder workspaces, ignores remote ssh/runtime, and adds ws fallback when agents.list is empty', async () => {
  const clock = createFakeClock()
  const agentCalls = []
  const orca = {
    host: {
      async call(method, params) {
        if (method === 'workspace.list') {
          return {
            workspaces: [
              { id: 'ws-wt', kind: 'worktree', name: 'repo', hostId: 'local', status: { state: 'working' } },
              { id: 'ws-bot', kind: 'folder', name: 'bot-home', hostId: null, status: { state: 'permission' } },
              { id: 'ws-empty-active', kind: 'folder', name: 'bot-2', hostId: 'local', status: { state: 'working' } },
              { id: 'ws-remote', kind: 'worktree', name: 'remote', hostId: 'ssh:box', status: { state: 'permission' } },
            ],
            truncated: false,
          }
        }
        if (method === 'agents.list') {
          agentCalls.push(params.workspaceId)
          if (params.workspaceId === 'ws-wt') {
            return { agents: [{ terminalId: 't-1', state: 'working' }] }
          }
          if (params.workspaceId === 'ws-bot') {
            return { agents: [{ terminalId: 't-2', state: 'blocked' }] }
          }
          return { agents: [] }
        }
        throw new Error(`unexpected ${method}`)
      },
    },
  }

  const tracker = createOrcaAgentTracker(orca, {
    autoStart: false,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  })
  await tracker.reconcile()

  assert.deepEqual(agentCalls.sort(), ['ws-bot', 'ws-empty-active', 'ws-wt'])
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getActiveCount(), 3)

  // Resolving bot permission drops back to thinking (ws-wt + ws:ws-empty-active fallback)
  tracker.handleAgentStatusChanged({ workspaceId: 'ws-bot', terminalId: 't-2', state: 'done', mainAgent: { outcome: 'success' } })
  clock.advance(3000)
  assert.equal(tracker.getState().state, 'thinking')
  assert.equal(tracker.getActiveCount(), 2)
  tracker.dispose()
})

test('agent.status.changed maps blocked/waiting/working/done failure 3.6s and success 2.6s transients', () => {
  const clock = createFakeClock()
  const tracker = createOrcaAgentTracker({}, {
    autoStart: false,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  })

  tracker.handleAgentStatusChanged({ workspaceId: 'w1', paneKey: 'p1', state: 'waiting' })
  assert.equal(tracker.getState().state, 'waiting_approval')
  const seq1 = tracker.getState().seq
  tracker.ackAlert(seq1)
  assert.equal(tracker.getState().alertAcked, true)

  tracker.handleAgentStatusChanged({ workspaceId: 'w1', paneKey: 'p1', state: 'done', mainAgent: { outcome: 'failure' } })
  assert.equal(tracker.getState().state, 'error')
  clock.advance(3599)
  assert.equal(tracker.getState().state, 'error')
  clock.advance(1)
  assert.equal(tracker.getState().state, 'idle')

  tracker.handleAgentStatusChanged({ workspaceId: 'w1', paneKey: 'p2', state: 'working' })
  assert.equal(tracker.getState().state, 'thinking')
  tracker.handleAgentStatusChanged({ workspaceId: 'w1', paneKey: 'p2', state: 'done', mainAgent: { outcome: 'success' } })
  assert.equal(tracker.getState().state, 'completed')
  clock.advance(2599)
  assert.equal(tracker.getState().state, 'completed')
  clock.advance(1)
  assert.equal(tracker.getState().state, 'idle')

  tracker.dispose()
})

test('tool hooks are strictly synchronous, never throw, return undefined, run < 0.2ms, and expire after 45s', () => {
  const clock = createFakeClock()
  const tracker = createOrcaAgentTracker({}, {
    autoStart: false,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  })

  assert.equal(tracker.onToolBefore.constructor.name, 'Function')
  assert.equal(tracker.onToolAfter.constructor.name, 'Function')
  assert.equal(tracker.onToolBefore(null), undefined)
  assert.equal(tracker.onToolAfter(undefined), undefined)

  const start = performance.now()
  for (let i = 0; i < 100; i += 1) {
    assert.equal(tracker.onToolBefore({ workspaceId: 'w1', terminalId: 't1', tool: 'bash', callId: `c-${i}` }), undefined)
    assert.equal(tracker.onToolAfter({ workspaceId: 'w1', terminalId: 't1', tool: 'bash', callId: `c-${i}` }), undefined)
  }
  const avgMs = (performance.now() - start) / 200
  assert.ok(avgMs < 0.2, `expected average hook latency < 0.2ms, got ${avgMs.toFixed(4)}ms`)

  // Missing tool.after auto-expires at 45s
  assert.equal(tracker.onToolBefore({ workspaceId: 'w1', terminalId: 't1', tool: 'read_file', callId: 'stuck-1' }), undefined)
  assert.equal(tracker.getState().state, 'tool_running')
  assert.equal(tracker.getState().toolName, 'read_file')
  clock.advance(44999)
  assert.equal(tracker.getState().state, 'tool_running')
  clock.advance(1)
  assert.equal(tracker.getState().state, 'idle')

  tracker.dispose()
  assert.equal(clock.activeCount, 0)
})

test('30s periodic reconcile prunes stale workspaces and dispose clears all timers', async () => {
  const clock = createFakeClock()
  let workspaceListCall = 0
  const orca = {
    host: {
      async call(method) {
        if (method === 'workspace.list') {
          workspaceListCall += 1
          if (workspaceListCall === 1) {
            return {
              workspaces: [
                { id: 'ws-1', kind: 'worktree', name: 'w1', hostId: 'local', status: { state: 'working' } },
              ],
              truncated: false,
            }
          }
          return {
            workspaces: [
              { id: 'ws-1', kind: 'worktree', name: 'w1', hostId: 'local', status: { state: 'inactive' } },
            ],
            truncated: false,
          }
        }
        if (method === 'agents.list') {
          return { agents: [{ terminalId: 't-1', state: 'working' }] }
        }
        return {}
      },
    },
  }

  const flushMicrotasks = async () => {
    for (let i = 0; i < 10; i += 1) await Promise.resolve()
  }

  const tracker = createOrcaAgentTracker(orca, {
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  })
  await flushMicrotasks()
  assert.equal(tracker.getState().state, 'thinking')
  assert.equal(workspaceListCall, 1)

  clock.advance(30000)
  await flushMicrotasks()
  assert.equal(workspaceListCall, 2)
  assert.equal(tracker.getState().state, 'idle')

  tracker.dispose()
  assert.equal(clock.activeCount, 0)
})

function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

test('Arch-S2: runReconcile does not overwrite or wipe newer real-time events via mutationSeq', async () => {
  const clock = createFakeClock()
  let wsListHandler = async () => ({ workspaces: [], truncated: false })
  let agentsListHandler = async () => ({ agents: [] })
  const orca = {
    host: {
      call(method, params) {
        if (method === 'workspace.list') return wsListHandler(params)
        if (method === 'agents.list') return agentsListHandler(params)
        return Promise.resolve({})
      },
    },
  }

  const tracker = createOrcaAgentTracker(orca, {
    autoStart: false,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  })

  // 1. Stale inactive in workspace.list must not wipe live waiting_approval event
  const wsDef1 = createDeferred()
  wsListHandler = () => wsDef1.promise
  const p1 = tracker.reconcile()
  tracker.handleAgentStatusChanged({ workspaceId: 'ws-1', paneKey: 'pane-1', terminalId: 't-1', state: 'blocked' })
  assert.equal(tracker.getState().state, 'waiting_approval')
  wsDef1.resolve({
    workspaces: [
      { id: 'ws-1', kind: 'worktree', name: 'w1', hostId: 'local', status: { state: 'inactive' } },
    ],
    truncated: false,
  })
  await p1
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getActiveCount(), 1)

  // 2. Stale working in agents.list must not overwrite newer waiting_approval on same terminal
  const agentsDef2 = createDeferred()
  wsListHandler = async () => ({
    workspaces: [
      { id: 'ws-1', kind: 'worktree', name: 'w1', hostId: 'local', status: { state: 'working' } },
    ],
    truncated: false,
  })
  agentsListHandler = () => agentsDef2.promise
  const p2 = tracker.reconcile()
  await Promise.resolve()
  await Promise.resolve()
  tracker.handleAgentStatusChanged({ workspaceId: 'ws-1', paneKey: 'pane-1', terminalId: 't-1', state: 'working' })
  tracker.handleAgentStatusChanged({ workspaceId: 'ws-1', paneKey: 'pane-1', terminalId: 't-1', state: 'blocked' })
  assert.equal(tracker.getState().state, 'waiting_approval')
  agentsDef2.resolve({ agents: [{ terminalId: 't-1', state: 'working' }] })
  await p2
  assert.equal(tracker.getState().state, 'waiting_approval')
  assert.equal(tracker.getActiveCount(), 1)

  // 3. Stale working in agents.list must not resurrect a session finished by live done during reconcile
  const wsDef3 = createDeferred()
  const agentsDef3 = createDeferred()
  const tracker2 = createOrcaAgentTracker({
    host: {
      call(method) {
        if (method === 'workspace.list') return wsDef3.promise
        if (method === 'agents.list') return agentsDef3.promise
        return Promise.resolve({})
      },
    },
  }, {
    autoStart: false,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  })
  tracker2.handleAgentStatusChanged({ workspaceId: 'ws-2', paneKey: 'pane-2', terminalId: 't-2', state: 'working' })
  const p3 = tracker2.reconcile()
  tracker2.handleAgentStatusChanged({
    workspaceId: 'ws-2',
    paneKey: 'pane-2',
    terminalId: 't-2',
    state: 'done',
    mainAgent: { outcome: 'success' },
  })
  assert.equal(tracker2.getState().state, 'completed')
  wsDef3.resolve({
    workspaces: [
      { id: 'ws-2', kind: 'worktree', name: 'w2', hostId: 'local', status: { state: 'working' } },
    ],
    truncated: false,
  })
  agentsDef3.resolve({ agents: [{ terminalId: 't-2', state: 'working' }] })
  await p3
  assert.equal(tracker2.getState().state, 'completed')
  assert.equal(tracker2.getActiveCount(), 0)
  tracker2.dispose()

  // 4. Subsequent reconcile with no new live mutations still cleans up stale slots
  wsListHandler = async () => ({
    workspaces: [
      { id: 'ws-1', kind: 'worktree', name: 'w1', hostId: 'local', status: { state: 'inactive' } },
    ],
    truncated: false,
  })
  await tracker.reconcile()
  assert.equal(tracker.getState().state, 'idle')
  assert.equal(tracker.getActiveCount(), 0)

  tracker.dispose()
  assert.equal(clock.activeCount, 0)
})
