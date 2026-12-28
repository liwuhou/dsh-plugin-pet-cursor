import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DEFAULT_HEARTBEAT_TIMEOUT_MS,
  STATE_PRIORITY,
  computeAggregatedState,
  createStateAggregator,
} from '../src/shared/state-aggregator.mjs'

test('7-state priority order aggregates across multiple hosts', () => {
  assert.deepEqual(STATE_PRIORITY, [
    'waiting_approval',
    'error',
    'tool_running',
    'thinking',
    'streaming',
    'completed',
    'idle',
  ])

  const now = 1000
  const agg = createStateAggregator({ heartbeatTimeoutMs: DEFAULT_HEARTBEAT_TIMEOUT_MS, now: () => now })

  agg.upsertHost('dsh:1', { hostKind: 'dsh', scope: 'screen', state: 'idle', activeCount: 0, local: true })
  assert.equal(agg.getSnapshot().state, 'idle')

  agg.upsertHost('orca:2', { hostKind: 'orca', scope: 'screen', state: 'completed', activeCount: 0 })
  assert.equal(agg.getSnapshot().state, 'completed')

  agg.upsertHost('dsh:1', { hostKind: 'dsh', scope: 'screen', state: 'streaming', activeCount: 1, local: true })
  assert.equal(agg.getSnapshot().state, 'streaming')

  agg.upsertHost('orca:2', { hostKind: 'orca', scope: 'screen', state: 'thinking', activeCount: 2 })
  assert.equal(agg.getSnapshot().state, 'thinking')

  agg.upsertHost('dsh:1', { hostKind: 'dsh', scope: 'screen', state: 'tool_running', toolName: 'bash', activeCount: 1, local: true })
  assert.equal(agg.getSnapshot().state, 'tool_running')
  assert.equal(agg.getSnapshot().toolName, 'bash')

  agg.upsertHost('orca:2', { hostKind: 'orca', scope: 'screen', state: 'error', activeCount: 1 })
  assert.equal(agg.getSnapshot().state, 'error')
  assert.equal(agg.getSnapshot().toolName, null)

  agg.upsertHost('dsh:1', { hostKind: 'dsh', scope: 'screen', state: 'waiting_approval', toolName: 'shell', seq: 1, activeCount: 1, local: true })
  assert.equal(agg.getSnapshot().state, 'waiting_approval')
  assert.equal(agg.getSnapshot().toolName, 'shell')
  assert.equal(agg.getSnapshot().alertAcked, false)

  const pure = computeAggregatedState(agg.getHosts())
  assert.equal(pure.state, 'waiting_approval')
  assert.equal(pure.activeCount, 2)
  assert.equal(pure.hasScreenHost, true)
})

test('heartbeat timeout prunes stale remote hosts while keeping local host intact', () => {
  let clock = 1000
  const agg = createStateAggregator({ heartbeatTimeoutMs: 15000, now: () => clock })

  agg.upsertHost('dsh:1', { hostKind: 'dsh', scope: 'screen', state: 'idle', activeCount: 0, local: true })
  agg.upsertHost('orca:2', { hostKind: 'orca', scope: 'screen', state: 'thinking', activeCount: 2 })
  assert.equal(agg.getSnapshot().state, 'thinking')

  clock = 10000
  assert.equal(agg.touchHost('orca:2'), true)
  assert.deepEqual(agg.pruneStale().prunedIds, [])
  assert.equal(agg.getSnapshot().state, 'thinking')

  clock = 25001
  const res = agg.pruneStale()
  assert.deepEqual(res.prunedIds, ['orca:2'])
  assert.equal(res.changed, true)
  assert.equal(agg.getSnapshot().state, 'idle')
  assert.equal(agg.getHosts().length, 1)
  assert.equal(agg.getHosts()[0].hostId, 'dsh:1')
})

test('cross-host ack_alert mutes all waiting hosts and re-arms on new alert seq', () => {
  const agg = createStateAggregator()
  agg.upsertHost('dsh:1', { hostKind: 'dsh', scope: 'screen', state: 'waiting_approval', toolName: 'read', seq: 3, local: true })
  agg.upsertHost('orca:2', { hostKind: 'orca', scope: 'screen', state: 'waiting_approval', toolName: 'write', seq: 7 })
  const waitingSeq = agg.getSnapshot().seq

  const staleAck = agg.ackAlert(waitingSeq - 1)
  assert.equal(staleAck.acked, false)
  assert.equal(agg.getSnapshot().alertAcked, false)

  const ack = agg.ackAlert(waitingSeq)
  assert.equal(ack.acked, true)
  assert.equal(agg.getSnapshot().alertAcked, true)
  assert.equal(agg.getSnapshot().seq, waitingSeq)
  assert.deepEqual(ack.hostAcks.sort((a, b) => a.hostId.localeCompare(b.hostId)), [
    { hostId: 'dsh:1', seq: 3 },
    { hostId: 'orca:2', seq: 7 },
  ])

  // New approval on remote host increments seq and clears alertAcked
  agg.upsertHost('orca:2', { hostKind: 'orca', scope: 'screen', state: 'waiting_approval', toolName: 'bash', seq: 8 })
  assert.equal(agg.getSnapshot().state, 'waiting_approval')
  assert.equal(agg.getSnapshot().alertAcked, false)
  assert.ok(agg.getSnapshot().seq > waitingSeq)
})

test('hasScreenHost reflects per-host scope isolation', () => {
  const agg = createStateAggregator()
  agg.upsertHost('dsh:1', { hostKind: 'dsh', scope: 'window', state: 'idle', local: true })
  assert.equal(agg.hasScreenHost(), false)

  agg.upsertHost('orca:2', { hostKind: 'orca', scope: 'screen', state: 'idle' })
  assert.equal(agg.hasScreenHost(), true)

  agg.removeHost('orca:2')
  assert.equal(agg.hasScreenHost(), false)
})
