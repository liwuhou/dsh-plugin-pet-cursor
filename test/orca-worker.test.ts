import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as main from '../src/orca/worker.mjs'

test('orca worker serves panel RPCs, runs commands, syncs statusBar, and passes tool hooks without blocking', async () => {
  const host = mockHost({
    storage: {
      _checkMode: true,
      config: {
        mode: 'work',
        scope: 'screen',
        coat: 'black',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      },
    },
    results: {
      'workspace.list': { workspaces: [], truncated: false },
    },
  })

  const worker = await mountWorker(main, { host })
  const initial = await worker.request('pet.getState') as { config: { mode: string; coat: string }; role: string }
  assert.equal(initial.role, 'leader')
  assert.equal(initial.config.mode, 'work')
  assert.equal(initial.config.coat, 'black')

  const updated = await worker.request('pet.updateConfig', { coat: 'yuanbao', mode: 'play' }) as { config: { mode: string; coat: string } }
  assert.equal(updated.config.coat, 'yuanbao')
  assert.equal(updated.config.mode, 'play')

  const cycleRes = await worker.command('cycle-mode')
  assert.equal(typeof cycleRes, 'string')
  const afterCycle = await worker.request('pet.getState') as { config: { mode: string } }
  assert.equal(afterCycle.config.mode, 'paused')

  await worker.command('cycle-mode')
  const afterBack = await worker.request('pet.getState') as { config: { mode: string } }
  assert.equal(afterBack.config.mode, 'work')

  await worker.command('next-coat')
  const afterWubai = await worker.request('pet.getState') as { config: { coat: string } }
  assert.equal(afterWubai.config.coat, 'wubai')

  await worker.command('next-coat')
  const afterCoat = await worker.request('pet.getState') as { config: { coat: string } }
  assert.equal(afterCoat.config.coat, 'black')

  await worker.emit('agent.status.changed', {
    workspaceId: 'ws-1',
    paneKey: 'pane-1',
    terminalId: 't-1',
    state: 'blocked',
    receivedAt: 100,
  })
  const blockedState = await worker.request('pet.getState') as { agentState: { state: string; alertAcked: boolean } }
  assert.equal(blockedState.agentState.state, 'waiting_approval')
  assert.equal(blockedState.agentState.alertAcked, false)

  await assert.rejects(() => worker.command('pet-now'), /registered no "pet-now"/)
  await assert.rejects(
    () => worker.request('pet.petNow'),
    (err: unknown) => (err as { code?: string })?.code === 'unknown_method'
  )

  const beforeDecision = await worker.hooks.fire('agent.tool.before', {
    agent: 'claude',
    workspaceId: 'ws-1',
    terminalId: 't-1',
    tool: 'bash',
    input: { command: 'ls' },
    callId: 'c-1',
  })
  assert.equal(beforeDecision.kind, 'continue')

  const afterDecision = await worker.hooks.fire('agent.tool.after', {
    agent: 'claude',
    workspaceId: 'ws-1',
    terminalId: 't-1',
    tool: 'bash',
    input: { command: 'ls' },
    callId: 'c-1',
  })
  assert.equal(afterDecision.kind, 'continue')

  assert.ok(worker.host.callsOf('statusBar.update').length > 0)
  assert.ok(worker.posts.some((p) => p.event === 'pet.stateChanged'))
  assert.deepEqual(worker.refusals, [])
  await worker.deactivate()
})
