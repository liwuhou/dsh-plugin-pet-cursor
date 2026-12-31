import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as main from '../src/orca/worker.mjs'
import { computeSuppliesSummary } from '../src/shared/economy.mjs'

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
      'agent.listSessions': { sessions: [], truncated: false },
      'workspace.list': { workspaces: [], truncated: false },
    },
  })

  const worker = await mountWorker(main, { host })
  const initial = await worker.request('pet.getState') as { config: { mode: string; coat: string }; role: string; economy: { current: { coins: number } } }
  assert.equal(initial.economy.current.coins, 0)
  await assert.rejects(() => worker.request('pet.economyAction', { type: 'earn_orca_activity' }), /invalid_action/)
  await assert.rejects(() => worker.request('pet.economyAction', { type: 'buy_food', itemId: 'driedFish' }), /insufficient_coins/)
  await assert.rejects(() => worker.request('pet.economyAction', { type: 'buy_food', itemId: 'cannedFood' }), /insufficient_coins/)
  await assert.rejects(() => worker.request('pet.economyAction', { type: 'dev_add_coins', amount: 500 }), /dev_mode_disabled/)
  assert.equal(initial.role, 'leader')
  assert.equal(initial.config.mode, 'work')
  assert.equal(initial.config.coat, 'black')

  // Dev sandbox mode lifecycle via worker RPC
  await worker.request('pet.updateConfig', { devMode: true })
  const devCoins = await worker.request('pet.economyAction', { type: 'dev_add_coins', amount: 500 }) as { economy: { current: { coins: number } } }
  assert.equal(devCoins.economy.current.coins, 500)
  const devUnlocked = await worker.request('pet.economyAction', { type: 'dev_unlock_all' }) as { economy: { current: { ownedAccessories: string[] } } }
  assert.equal(devUnlocked.economy.current.ownedAccessories.length, 5)
  const devFood = await worker.request('pet.economyAction', { type: 'dev_add_food' }) as { economy: { current: { inventory: Record<string, number> } } }
  assert.deepEqual(devFood.economy.current.inventory, { driedFish: 3, freezeDried: 3, cannedFood: 3, groomBrush: 3, bubbleBath: 3 })
  assert.deepEqual(computeSuppliesSummary(devFood.economy.current.inventory), { foodCount: 9, careCount: 6 })
  const devLow = await worker.request('pet.economyAction', { type: 'dev_simulate_low_care' }) as { economy: { current: { care: { hunger: number; cleanliness: number; hungry: boolean; dirty: boolean } } } }
  assert.equal(devLow.economy.current.care.hunger, 20)
  assert.equal(devLow.economy.current.care.cleanliness, 20)
  assert.equal(devLow.economy.current.care.hungry, true)
  assert.equal(devLow.economy.current.care.dirty, true)
  const usedCare = await worker.request('pet.economyAction', { type: 'use_care', itemId: 'groomBrush' }) as { economy: { current: { care: { cleanliness: number }; inventory: Record<string, number> } } }
  assert.equal(usedCare.economy.current.care.cleanliness, 60)
  assert.deepEqual(computeSuppliesSummary(usedCare.economy.current.inventory), { foodCount: 9, careCount: 5 })
  const qFeed = await worker.request('pet.economyAction', { type: 'quick_feed' }) as { economy: { current: { care: { hunger: number }; inventory: Record<string, number> } } }
  assert.ok(qFeed.economy.current.care.hunger > 20)
  assert.deepEqual(computeSuppliesSummary(qFeed.economy.current.inventory), { foodCount: 8, careCount: 5 })
  const qCare = await worker.request('pet.economyAction', { type: 'quick_care' }) as { economy: { current: { care: { cleanliness: number }; inventory: Record<string, number> } } }
  assert.equal(qCare.economy.current.care.cleanliness, 100)
  assert.deepEqual(computeSuppliesSummary(qCare.economy.current.inventory), { foodCount: 8, careCount: 4 })
  const boughtCare = await worker.request('pet.economyAction', { type: 'buy_care', itemId: 'groomBrush' }) as { economy: { current: { inventory: Record<string, number> } } }
  assert.equal(boughtCare.economy.current.inventory.groomBrush, 2)
  assert.deepEqual(computeSuppliesSummary(boughtCare.economy.current.inventory), { foodCount: 8, careCount: 5 })
  const restored = await worker.request('pet.economyAction', { type: 'dev_exit_restore' }) as { config: { devMode: boolean }; economy: { current: { coins: number; ownedAccessories: string[]; inventory: Record<string, number>; care: { hunger: number; cleanliness: number } } } }
  assert.equal(restored.config.devMode, false)
  assert.equal(restored.economy.current.coins, 0)
  assert.deepEqual(restored.economy.current.ownedAccessories, [])
  assert.deepEqual(computeSuppliesSummary(restored.economy.current.inventory), { foodCount: 0, careCount: 0 })
  assert.equal(restored.economy.current.care.hunger, 100)
  assert.equal(restored.economy.current.care.cleanliness, 100)

  // Antigravity-style working -> done with zero tokens earns 1 activity coin.
  await worker.emit('agent.status.changed', {
    workspaceId: 'ws-ag',
    paneKey: 'pane-ag',
    terminalId: 't-ag',
    state: 'working',
    receivedAt: 10,
  })
  await worker.emit('agent.status.changed', {
    workspaceId: 'ws-ag',
    paneKey: 'pane-ag',
    terminalId: 't-ag',
    state: 'done',
    mainAgent: { state: 'done', outcome: 'success', stateStartedAt: 20 },
    receivedAt: 20,
  })
  await new Promise((resolve) => setTimeout(resolve, 25))
  const afterAg = await worker.request('pet.getState') as { economy: { current: { coins: number } } }
  assert.equal(afterAg.economy.current.coins, 1)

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
