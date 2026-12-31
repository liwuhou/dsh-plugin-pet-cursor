import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { COATS, writeJsonAtomic } from '../src/shared/shared-config.mjs'
import {
  createEconomy, applyEconomyAction, economySnapshot, resolveSharedEconomyPath, resolveDevBackupPath,
  computeCareState, computeSuppliesSummary, SHOP_CATALOG, ACCESSORIES, FOOD_ITEMS, CARE_ITEMS, CARE_DEFAULTS,
} from '../src/shared/economy.mjs'
import { createCompanionBroker } from '../src/shared/companion-broker.mjs'
import { createCatCursorHost } from '../src/host/index.mjs'
import { createOrcaAgentTracker } from '../src/orca/orca-agent-tracker.mjs'

const cfg = { coat: 'black', mode: 'work' }
const use = (state, action, conf = cfg, time = 100000) => {
  const result = applyEconomyAction(state, action, conf, time)
  assert.equal(result.ok, true, result.error)
  return result.state
}
const work = dt => ({ type: 'work_tick', dt })
const session = (totalTokens, sessionId = 's') => ({ sessionId, workspaceId: 'ws', totalTokens })
const poll = (...sessions) => ({ type: 'earn_orca_tokens', sessions })
const activity = { type: 'earn_orca_activity', workspaceId: 'ws' }

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-wallet-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('ten independent wallets, prices, inventory, ownership, legacy migration and slot replacement', () => {
  assert.deepEqual(SHOP_CATALOG.map(i => i.price), [150, 225, 125, 100, 188, 25, 50, 60, 25, 55])
  assert.equal(ACCESSORIES.reduce((sum, item) => sum + item.price, 0), 788)
  assert.deepEqual(FOOD_ITEMS.map(f => f.hungerGain), [30, 65, 95])
  assert.deepEqual(CARE_ITEMS.map(c => [c.id, c.cleanlinessGain, c.staminaGain]), [
    ['groomBrush', 40, 0],
    ['bubbleBath', 95, 15],
  ])
  const legacy = createEconomy({ pets: { wubai: { coins: 44, inventory: { driedFish: 2, freezeDried: 1 }, ownedAccessories: ['bowtie'], care: { hunger: 62, cleanliness: 88, updatedAt: 500 } } } })
  assert.equal(legacy.pets.wubai.coins, 44)
  assert.equal(legacy.pets.wubai.activityCarry, 0)
  assert.deepEqual(legacy.pets.wubai.care, { hunger: 62, cleanliness: 88, updatedAt: 500 })
  assert.deepEqual(legacy.pets.wubai.inventory, { driedFish: 2, freezeDried: 1, cannedFood: 0, groomBrush: 0, bubbleBath: 0 })
  assert.deepEqual(legacy.pets.wubai.ownedAccessories, ['bowtie'])
  const state = createEconomy()
  for (const coat of COATS) {
    const conf = { coat, mode: 'play' }
    const buy = { type: 'buy_accessory', itemId: 'crown' }
    assert.equal(applyEconomyAction(state, buy, conf, 1).error, 'insufficient_coins')
    assert.equal(applyEconomyAction(state, { ...buy, type: 'equip_accessory' }, conf, 1).error, 'not_owned')
    const start = createEconomy({ pets: { [coat]: { coins: 1360 } } })
    let s = start
    for (const { id: itemId } of ACCESSORIES) {
      s = use(s, { type: 'buy_accessory', itemId }, conf)
      s = use(s, { type: 'equip_accessory', itemId }, conf)
    }
    assert.equal(applyEconomyAction(s, buy, conf, 1).error, 'already_owned')
    assert.deepEqual(s.pets[coat].equipped, { head: 'crown', eyes: 'sunglasses', neck: 'scarf' })
    s = use(s, { type: 'unequip_slot', slot: 'eyes' }, conf)
    assert.deepEqual(s.pets[coat].equipped, { head: 'crown', eyes: null, neck: 'scarf' })
    for (const { id: itemId, staminaGain, hungerGain } of FOOD_ITEMS) {
      const feed = { type: 'feed_pet', itemId }
      assert.equal(applyEconomyAction(s, feed, conf, 1).error, 'empty_inventory')
      for (let i = 0; i < 2; i++) s = use(s, { type: 'buy_food', itemId }, conf)
      const r = applyEconomyAction(s, feed, conf, 2)
      assert.deepEqual(r.petAction, { name: 'feed', coat, itemId, staminaGain, hungerGain })
      s = r.state
      assert.equal(s.pets[coat].inventory[itemId], 1)
    }
    for (const { id: itemId, cleanlinessGain, staminaGain } of CARE_ITEMS) {
      const careAct = { type: 'use_care', itemId }
      assert.equal(applyEconomyAction(s, careAct, conf, 1).error, 'empty_inventory')
      for (let i = 0; i < 2; i++) s = use(s, { type: 'buy_care', itemId }, conf)
      const r = applyEconomyAction(s, careAct, conf, 3)
      assert.deepEqual(r.petAction, { name: 'care', coat, itemId, cleanlinessGain, staminaGain })
      s = r.state
      assert.equal(s.pets[coat].inventory[itemId], 1)
    }
    // 1360 - 788 (5 accessories) - 2*(25 + 50 + 60) - 2*(25 + 55) = 142
    assert.equal(s.pets[coat].coins, 142)
    assert.equal(s.pets[coat].stats.totalFed, 3)
    assert.equal(s.pets[coat].stats.totalCared, 2)
    s = use(s, { type: 'unequip_all' }, conf)
    assert.ok(Object.values(s.pets[coat].equipped).every(x => x === null))
    assert.deepEqual(start.pets[coat].ownedAccessories, [])
    for (const other of COATS.filter(c => c !== coat)) assert.deepEqual(s.pets[other], start.pets[other])
  }
})

test('salary is capped at 1 coin per 300s (12/h) at neutral care, work-only and carried per pet, paused blocks shop and usage', () => {
  const neutral = createEconomy({
    pets: {
      black: { care: { hunger: 50, cleanliness: 50, updatedAt: 100000 } },
      orange: { care: { hunger: 50, cleanliness: 50, updatedAt: 100000 } },
    },
  })
  let s = use(neutral, work(59.9))
  for (let i = 0; i < 4; i++) s = use(s, work(60))
  assert.equal(s.pets.black.coins, 0)
  assert.equal(s.pets.black.workCarrySec, 299.9)
  // Large single dt is capped at 60s.
  s = use(s, work(36000), { ...cfg, coat: 'orange' })
  assert.equal(s.pets.orange.coins, 0)
  assert.equal(s.pets.orange.workCarrySec, 60)
  assert.equal(s.pets.black.coins, 0)
  s = use(s, work(0.1))
  assert.equal(s.pets.black.stats.totalWorkCoins, 1)
  assert.equal(s.pets.black.workCarrySec, 0)
  for (const mode of ['paused', 'play']) {
    const conf = { ...cfg, mode }
    assert.equal(applyEconomyAction(s, work(60), conf, 1000).ok, false)
    s = use(s, poll(session(120000)), conf)
    s = use(s, poll(session(380000)), conf)
    s = use(s, { type: 'earn_dsh_usage', key: 'dsh:' + mode, usage: { inputTokens: 30000 } }, conf)
    assert.equal(s.pets.black.coins, 1)
    assert.equal(applyEconomyAction(s, activity, conf, 1000000).ok, false)
  }
  assert.equal(applyEconomyAction(s, { type: 'unequip_all' }, { ...cfg, mode: 'paused' }, 0).error, 'paused')
  assert.equal(use(s, poll(session(380000))).pets.black.coins, 1)
})

test('DSH actual event and stream fallback, capped dedup (1/10k, max 5/step) at neutral care and bounded HTTP shop', async t => {
  const routes = {}, handlers = {}, home = temp(t)
  writeJsonAtomic(path.join(home, 'economy.json'), createEconomy({
    pets: { black: { coins: 100, care: { hunger: 50, cleanliness: 50, updatedAt: Date.now() } } },
  }))
  const host = createCatCursorHost({
    connection: { fetch: { register(route) { routes[route.path] = route.fetch } } },
    on(event, cb) { handlers[event] = cb },
  }, { dshHome: home, env: {}, ipcEnabled: false, companion: { nativeSupported: false } })
  t.after(() => host.dispose())
  const emit = (step, data) => handlers['session/event']({ id: 'test' },
    { type: 'assistant/message', data: { turn: 3, step, ...data } })
  // 9245*10 + 100*30 + 200*20 + 100*5 + 49*1 = 99999 tenths (just below 10k weighted tokens)
  emit(1, { usage: { inputTokens: 9245, outputTokens: 100, reasoningTokens: 200, cacheWriteTokens: 100, cacheReadTokens: 49 } })
  assert.equal(host.getSnapshot().economy.current.coins, 100)
  emit(1, { usage: { inputTokens: 450000 } }) // duplicate key ignored
  emit(2, { stream: [{ type: 'usage', usage: { cacheReadTokens: 1 } }] })
  assert.equal(host.getSnapshot().economy.current.coins, 101)
  emit(3, { usage: { outputTokens: 99999 } }) // capped at +5
  assert.equal(host.getSnapshot().economy.current.coins, 106)
  const post = body => routes['/api/pet-cursor/economy'](new Request('http://localhost', { method: 'POST', body }))
  assert.equal((await post(' '.repeat(16385))).status, 413)
  assert.equal((await post(JSON.stringify(work(60)))).status, 400)
  assert.equal((await post(JSON.stringify(activity))).status, 400)
  const purchase = JSON.stringify({ type: 'buy_food', itemId: 'driedFish', coat: 'black' })
  assert.equal((await post(purchase.padEnd(16384))).status, 200)
  assert.equal((await post(JSON.stringify({ type: 'buy_food', itemId: 'cannedFood', coat: 'black' }))).status, 200)
  const saved = JSON.parse(fs.readFileSync(path.join(home, 'economy.json')))
  assert.equal(saved.pets.black.coins, 21)
  assert.deepEqual(saved.pets.black.inventory, { driedFish: 1, freezeDried: 0, cannedFood: 1, groomBrush: 0, bubbleBath: 0 })
  assert.deepEqual(saved.recentEventKeys, ['dsh:test:3:1', 'dsh:test:3:2', 'dsh:test:3:3'])
  host.updateConfig({ coat: 'wubai' })
  assert.equal((await post(purchase)).status, 409)
  assert.equal(host.getSnapshot().economy.current.coins, 0)
})

test('Orca first sight, high-water deltas (1/100k, max 8/poll) at neutral care, restart, workspace exclusion and 60s cooldown', () => {
  let s = use(createEconomy({ pets: { black: { care: { hunger: 50, cleanliness: 50, updatedAt: 100000 } } } }), poll(session(500000)))
  s = use(s, poll(session(599999)))
  assert.equal(s.pets.black.coins, 0)
  s = createEconomy(JSON.parse(JSON.stringify(s)))
  s = use(s, poll(session(600000)))
  assert.equal(s.pets.black.coins, 1)
  s = use(s, poll(session(400000), session(600000)))
  assert.equal(s.pets.black.coins, 1)
  assert.equal(applyEconomyAction(s, activity, cfg, 129999).error, 'throttled')
  s = use(s, { ...activity, workspaceId: 'other' }, cfg, 120000)
  for (let i = 0; i < 120000; i += 1000) {
    const r = applyEconomyAction(s, activity, cfg, 130000 + i)
    if (r.ok) s = r.state
  }
  // 1 coin at 120000, +1 at 180000, +1 at 240000 => 3 activity coins (+1 token coin = 4)
  assert.equal(s.pets.black.coins, 4)
  // +1,400,000 delta capped at +8
  s = use(s, poll(session(2000000)))
  assert.equal(s.pets.black.coins, 12)
  assert.equal(s.pets.black.stats.totalTokenCoins, 12)
})

test('bounded persistent dedup metadata never enters the wire snapshot', () => {
  let s = createEconomy({ pets: { black: { care: { hunger: 50, cleanliness: 50, updatedAt: 100000 } } } })
  for (let i = 0; i < 520; i++) {
    s = use(s, { type: 'earn_dsh_usage', key: 'dsh:s:4:' + i, usage: { inputTokens: 1 } })
    s = use(s, poll(session(5000, 'session-' + i)), cfg, 1000 + i)
  }
  assert.equal(s.recentEventKeys.length, 512)
  assert.equal(s.recentEventKeys[0], 'dsh:s:4:8')
  assert.equal(Object.keys(s.orcaTokenWatermarks).length, 200)
  assert.equal(s.pets.black.tokenCarry, 520)
  const msg = JSON.stringify({ type: 'economy_snapshot', economy: economySnapshot(s, 'black') })
  assert.ok(Buffer.byteLength(msg) < 16384)
  assert.doesNotMatch(msg, /session-|dsh:s/)
})

test('Orca poll requests metadata, drops titles, tolerates denied history and keeps tool hooks synchronous', async () => {
  const calls = [], actions = []
  let denied = false
  const tracker = createOrcaAgentTracker({ host: { async call(method, params) {
    calls.push([method, params])
    if (denied) throw Error('denied')
    return { sessions: [{ ...session(60000), title: 'private' }] }
  } } }, { autoStart: false, onEconomy: a => actions.push(a) })
  try {
    tracker.startUsage()
    await tracker.pollUsage()
    assert.deepEqual(calls[0], ['agent.listSessions', { limit: 50 }])
    assert.deepEqual(actions[0].sessions, [session(60000)])
    denied = true
    tracker.handleAgentStatusChanged({ state: 'done' })
    await tracker.pollUsage()
    assert.equal(calls.length, 2)
    assert.equal(tracker.onToolAfter({ workspaceId: 'ws' }), undefined)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(actions[1].type, 'earn_orca_activity')
  } finally { tracker.dispose() }
})

test('Orca working -> done/idle emits activity fallback without double counting real tokens', async () => {
  let clock = 100000
  let s = createEconomy({ pets: { black: { care: { hunger: 50, cleanliness: 50, updatedAt: clock } } } })
  let tokens = 0
  const events = []
  const tracker = createOrcaAgentTracker({ host: { async call() {
    return { sessions: [{ sessionId: 'ag-1', workspaceId: 'ws-ag', totalTokens: tokens }] }
  } } }, {
    autoStart: false,
    onEconomy: async action => {
      events.push(action.type)
      const r = applyEconomyAction(s, action, cfg, clock)
      if (r.ok) s = r.state
      return r
    },
  })
  try {
    // Seed initial zero-token watermark
    await tracker.pollUsage()
    // 1. working -> done (success) with totalTokens=0 earns +1 activity coin
    tracker.handleAgentStatusChanged({ workspaceId: 'ws-ag', paneKey: 'p-ag', state: 'working' })
    tracker.handleAgentStatusChanged({ workspaceId: 'ws-ag', paneKey: 'p-ag', state: 'done', mainAgent: { outcome: 'success' } })
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(s.pets.black.coins, 1)
    assert.equal(events.filter(t => t === 'earn_orca_activity').length, 1)
    // 2. working -> done (failure) does NOT emit activity
    clock += 70000
    tracker.handleAgentStatusChanged({ workspaceId: 'ws-ag', paneKey: 'p-ag', state: 'working' })
    tracker.handleAgentStatusChanged({ workspaceId: 'ws-ag', paneKey: 'p-ag', state: 'done', mainAgent: { outcome: 'failure' } })
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(s.pets.black.coins, 1)
    assert.equal(events.filter(t => t === 'earn_orca_activity').length, 1)
    // 3. working -> idle with totalTokens=0 earns +1 after 60s cooldown
    tracker.handleAgentStatusChanged({ workspaceId: 'ws-ag', paneKey: 'p-ag', state: 'working' })
    tracker.handleAgentStatusChanged({ workspaceId: 'ws-ag', paneKey: 'p-ag', state: 'idle' })
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(s.pets.black.coins, 2)
    assert.equal(events.filter(t => t === 'earn_orca_activity').length, 2)
    // 4. working -> done when real token delta arrives suppresses activity coin (no double pay)
    clock += 70000
    tokens = 100000
    tracker.handleAgentStatusChanged({ workspaceId: 'ws-ag', paneKey: 'p-ag', state: 'working' })
    tracker.handleAgentStatusChanged({ workspaceId: 'ws-ag', paneKey: 'p-ag', state: 'done', mainAgent: { outcome: 'success' } })
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(s.pets.black.coins, 3)
  } finally { tracker.dispose() }
})

test('real two-process broker serializes competing purchases and sends a single feed, then flushes on shutdown', async t => {
  const dir = temp(t)
  const economyPath = path.join(dir, 'wallet.json')
  const socketPath = process.platform === 'win32' ? '\\\\.\\pipe\\pc-wallet-' + process.pid : path.join(dir, 'a.sock')
  const options = { economyPath, socketPath, persistConfig: false, nativeSupported: false }
  assert.equal(resolveSharedEconomyPath({ env: { PET_CURSOR_ECONOMY_PATH: economyPath } }), economyPath)
  writeJsonAtomic(economyPath, createEconomy({ pets: { black: { coins: 125, care: { hunger: 50, cleanliness: 50, updatedAt: Date.now() } } } }))
  const feeds = []
  const leader = createCompanionBroker({ ...options, companion: { sendAction: a => feeds.push(a) } })
  t.after(() => leader.dispose())
  await leader.start()
  const code = `
    import {createCompanionBroker} from ${JSON.stringify(new URL('../src/shared/companion-broker.mjs', import.meta.url).href)}
    const actions = []
    const peer = createCompanionBroker({...JSON.parse(process.argv[1]),hostKind:'orca',onPetAction:a=>actions.push(a)})
    await peer.start()
    try {
      if (peer.getRole() !== 'follower') throw Error('no leader')
      const send = (type,itemId) => peer.economyAction({type,itemId})
      const buy = await send('buy_accessory','bowtie')
      await send('equip_accessory','bowtie')
      await send('buy_food','driedFish')
      await send('feed_pet','driedFish')
      console.log(JSON.stringify({buy,actions,snapshot:peer.getSnapshot().economy}))
    } finally { await peer.dispose() }
  `
  const follower = promisify(execFile)(process.execPath, ['--input-type=module', '-e', code, JSON.stringify(options)], { timeout: 10000 })
  const buy = await leader.economyAction({ type: 'buy_accessory', itemId: 'bowtie' })
  const remote = JSON.parse((await follower).stdout)
  assert.equal(Number(buy.ok) + Number(remote.buy.ok), 1)
  assert.deepEqual(remote.actions, feeds)
  assert.equal(feeds.length, 1)
  assert.deepEqual(remote.snapshot, leader.getSnapshot().economy)
  assert.equal(remote.snapshot.current.coins, 0)
  assert.equal(remote.snapshot.current.equipped.neck, 'bowtie')
  assert.equal(JSON.parse(fs.readFileSync(economyPath)).pets.black.stats.totalFed, 1)
  await leader.economyAction(poll(session(5000)))
  await leader.economyAction(poll(session(205000)))
  await leader.dispose()
  const restarted = createCompanionBroker({ ...options, transport: 'memory' })
  await restarted.start()
  try {
    await restarted.economyAction(poll(session(205000)))
    assert.equal(restarted.getSnapshot().economy.current.coins, 2)
  } finally { await restarted.dispose() }
})

test('ACC1 in shipped PE contains all 5488 anchor records, 40 indexed PNGs and shared R2 artwork', () => {
  const require = createRequire(import.meta.url)
  const bake = require('../Windows/native/bake.cjs')
  const { CatRig, CatClips } = bake.assertRigContract()
  const { CatAccessories } = globalThis
  const exe = fs.readFileSync(new URL('../bin/win32-x64/CatCursor.exe', import.meta.url))
  const section = exe.indexOf('.rsrc', exe.readUInt32LE(60))
  const base = exe.readUInt32LE(section + 20)
  function entry(dir, key) {
    const pos = base + dir
    const n = exe.readUInt16LE(pos + 12) + exe.readUInt16LE(pos + 14)
    for (let i = 0; i < n; i++) {
      const off = pos + 16 + i * 8
      if (!key || exe.readUInt32LE(off) === key) return exe.readUInt32LE(off + 4) & 0x7fffffff
    }
    assert.fail('missing PE resource ' + key)
  }
  const e = base + entry(entry(entry(0, 10), 103))
  const start = base + exe.readUInt32LE(e) - exe.readUInt32LE(section + 12)
  const data = exe.subarray(start, start + exe.readUInt32LE(e + 4))
  assert.equal(data.toString('ascii', 0, 4), 'ACC1')
  assert.equal(data.readUInt16LE(4), 1)
  assert.equal(data.readUInt16LE(6), 1)
  assert.equal(data.readUInt32LE(8), bake.buildPlan().totalFrames)
  assert.equal(data.readUInt32LE(12), 40)
  for (let i = 0; i < 5488 * 3; i++) {
    const pos = 16 + i * 8
    const sprite = i < 5464 * 3
    assert.equal(data[pos + 6] > 0, sprite)
    assert.ok(data[pos + 7] < 32)
  }
  const index = 16 + 5488 * 24
  for (let i = 0; i < 40; i++) {
    const pos = index + i * 16
    const offset = data.readUInt32LE(pos)
    const bytes = data.subarray(offset, offset + data.readUInt32LE(pos + 4))
    assert.deepEqual([...bytes.subarray(24, 26)], [8, 3])
    const { rgba, w, h } = bake.decodeIndexedPng(bytes)
    assert.ok(rgba.some((n, i) => i % 4 === 3 && n > 0))
    assert.equal(data.readUInt16LE(pos + 12), w)
    assert.equal(data.readUInt16LE(pos + 14), h)
  }
  assert.ok(data.length - index - 640 < 45 * 1024)
  let paints = 0
  const ctx = new Proxy({ globalAlpha: 1, fill() { paints++ } }, {
    get(obj, key) { return obj[key] ?? (() => ({ addColorStop() {}, a: 1 })) },
  })
  for (const item of ACCESSORIES) for (let i = 0; i < 8; i++) {
    const prev = paints
    CatAccessories.drawStandalone(ctx, item.id, i * Math.PI / 4, 1)
    assert.ok(paints > prev)
  }
  for (const coat of COATS) {
    CatRig.syncCoat(coat)
    const s = CatRig.draw(ctx, CatClips.clips.walk.pose(0, 0), { coat })
    const sockets = CatAccessories.resolveSockets(s, coat)
    assert.deepEqual(Object.keys(sockets), ['head', 'eyes', 'neck'])
    for (const a of Object.values(sockets)) assert.ok([a.x, a.y, a.angle, a.scale, a.yaw].every(Number.isFinite))
  }
})

test('leader settles elapsed time at pet/mode boundaries, never pays suspended time or failed writes', async t => {
  const dir = temp(t)
  let clock = 10000, fail = false
  const economyPath = path.join(dir, 'economy.json')
  writeJsonAtomic(economyPath, createEconomy({
    pets: {
      black: { coins: 25, workCarrySec: 255, care: { hunger: 50, cleanliness: 50, updatedAt: clock } },
      dog: { care: { hunger: 50, cleanliness: 50, updatedAt: clock } },
    },
  }))
  const broker = createCompanionBroker({
    economyPath, transport: 'memory', persistConfig: false, nativeSupported: false, now: () => clock,
    fsImpl: { ...fs, renameSync(...args) { if (fail) throw Error('read only'); fs.renameSync(...args) } },
  })
  await broker.start()
  t.after(() => broker.dispose())
  clock += 45000
  broker.updateConfig({ coat: 'dog' })
  clock += 15000
  broker.updateConfig({ mode: 'paused' })
  clock += 600000
  broker.updateConfig({ mode: 'work', coat: 'black' })
  clock += 15000
  broker.updateConfig({ mode: 'play' })
  assert.equal(broker.getSnapshot().economy.current.coins, 26)
  assert.equal(broker.getSnapshot().economy.pets.dog.coins, 0)
  fail = true
  assert.equal((await broker.economyAction({ type: 'buy_food', itemId: 'driedFish' })).error, 'save_failed')
  assert.equal(broker.getSnapshot().economy.current.coins, 26)
  assert.deepEqual(fs.readdirSync(dir), ['economy.json'])
  fail = false
  await broker.dispose()
  const { pets } = JSON.parse(fs.readFileSync(economyPath))
  assert.equal(pets.black.coins, 26)
  assert.equal(pets.black.workCarrySec, 15)
  assert.equal(pets.dog.workCarrySec, 15)
})

test('invalid ledgers are never replaced by passive income', async t => {
  const dir = temp(t)
  const economyPath = path.join(dir, 'economy.json')
  fs.writeFileSync(economyPath, '{bad')
  const broker = createCompanionBroker({ transport: 'memory', nativeSupported: false, economyPath })
  await broker.start()
  assert.equal((await broker.economyAction(activity)).error, 'load_failed')
  await broker.dispose()
  assert.equal(fs.readFileSync(economyPath, 'utf8'), '{bad')
})

test('DSH SSE snapshots carry currently equipped gear and forward a feed exactly once, never on reconnect', async t => {
  const dir = temp(t)
  const economyPath = path.join(dir, 'economy.json')
  writeJsonAtomic(economyPath, createEconomy({ pets: { black: { coins: 210 } } }))
  const configs = [], actions = [], routes = {}
  const companion = {
    nativeSupported: true, alive: true,
    sendConfig(data) { configs.push(data) }, sendAgent() {}, sendAction(data) { actions.push(data) },
  }
  const host = createCatCursorHost({ connection: { fetch: { register(route) { routes[route.path] = route.fetch } } } },
    { companion, env: {}, dshHome: dir, economyPath })
  t.after(() => host.dispose())
  const open = () => host.handleEventsRequest(new Request('http://localhost')).body.getReader()
  const read = async r => JSON.parse(new TextDecoder().decode((await r.read()).value).slice(6))
  const stream = open()
  assert.equal((await read(stream)).economy.current.coins, 210)
  for (const [type, itemId] of [['buy_accessory', 'santaHat'], ['equip_accessory', 'santaHat'], ['buy_food', 'cannedFood'], ['feed_pet', 'cannedFood']]) {
    const req = new Request('http://localhost', { method: 'POST', body: JSON.stringify({ type, itemId }) })
    assert.equal((await routes['/api/pet-cursor/economy'](req)).status, 200)
    assert.equal((await read(stream)).type, 'update')
  }
  const msg = await read(stream)
  assert.equal(msg.type, 'pet_action')
  assert.deepEqual(actions, [msg.action])
  assert.equal(msg.action.itemId, 'cannedFood')
  assert.equal(msg.action.staminaGain, 90)
  assert.equal(msg.economy.current.coins, 0)
  assert.equal(configs.at(-1).equipped.head, 'santaHat')
  await stream.cancel()
  const second = open()
  const fresh = await read(second)
  assert.equal(fresh.action, undefined)
  assert.equal(fresh.economy.current.equipped.head, 'santaHat')
  await second.cancel()
})

test('devMode guards all dev_* actions and only mutates active pet when enabled', () => {
  const base = createEconomy({
    pets: { wubai: { coins: 44, inventory: { driedFish: 1 } }, black: { coins: 10 } },
    orcaTokenWatermarks: { s1: { totalTokens: 1234, updatedAt: 100 } },
  })
  const devOff = { coat: 'wubai', mode: 'work', devMode: false }
  for (const type of ['dev_add_coins', 'dev_unlock_all', 'dev_add_food', 'dev_add_supplies', 'dev_simulate_low_care', 'dev_refill_care', 'dev_reset_pet']) {
    assert.equal(applyEconomyAction(base, { type, amount: 500 }, devOff, 1000).error, 'dev_mode_disabled')
  }
  const devOn = { coat: 'wubai', mode: 'work', devMode: true }
  let s = use(base, { type: 'dev_add_coins', amount: 500 }, devOn, 1000)
  assert.equal(s.pets.wubai.coins, 544)
  s = use(s, { type: 'dev_unlock_all' }, devOn, 1000)
  assert.equal(s.pets.wubai.ownedAccessories.length, 5)
  s = use(s, { type: 'dev_add_food' }, devOn, 1000)
  assert.deepEqual(s.pets.wubai.inventory, { driedFish: 4, freezeDried: 3, cannedFood: 3, groomBrush: 3, bubbleBath: 3 })
  s = use(s, { type: 'dev_simulate_low_care' }, devOn, 1000)
  assert.deepEqual(computeCareState(s.pets.wubai.care), { hunger: 20, cleanliness: 20, vibrant: false, hungry: true, dirty: true })
  s = use(s, { type: 'dev_refill_care' }, devOn, 1000)
  assert.deepEqual(computeCareState(s.pets.wubai.care), { hunger: 100, cleanliness: 100, vibrant: true, hungry: false, dirty: false })
  assert.equal(s.pets.black.coins, 10)
  assert.deepEqual(s.pets.black.ownedAccessories, [])
  s = use(s, { type: 'dev_reset_pet' }, devOn, 1000)
  assert.equal(s.pets.wubai.coins, 0)
  assert.deepEqual(s.pets.wubai.ownedAccessories, [])
  assert.deepEqual(s.pets.wubai.inventory, { driedFish: 0, freezeDried: 0, cannedFood: 0, groomBrush: 0, bubbleBath: 0 })
  assert.equal(s.pets.black.coins, 10)
  assert.equal(s.orcaTokenWatermarks.s1.totalTokens, 1234)
})

test('care decay freezes resting pets, applies 1/4 offline/paused rate with hard floor 20, and vibrant +20% buff is lossless across all 4 channels', async t => {
  // 1. Online active decay: hunger -4.5/h, cleanliness -3.0/h; inactive 9 pets untouched.
  let s = createEconomy({ pets: { wubai: { care: { hunger: 100, cleanliness: 100, updatedAt: 1000 } } } }, 1000)
  s = use(s, { type: 'care_tick', dt: 60 }, { coat: 'wubai', mode: 'work' }, 61000)
  assert.ok(Math.abs(s.pets.wubai.care.hunger - (100 - 4.5 / 60)) < 1e-4)
  assert.ok(Math.abs(s.pets.wubai.care.cleanliness - (100 - 3.0 / 60)) < 1e-4)
  assert.equal(s.pets.black.care.hunger, 100)
  assert.equal(s.pets.orange.care.cleanliness, 100)

  // 2. Offline jump (dt > 120s) and paused mode decay at 1/4 rate and never drop below 20.
  let off = createEconomy({ pets: { wubai: { care: { hunger: 50, cleanliness: 50, updatedAt: 0 } } } }, 0)
  off = use(off, { type: 'care_tick', dt: 3600 }, { coat: 'wubai', mode: 'work' }, 3600000)
  assert.ok(Math.abs(off.pets.wubai.care.hunger - (50 - 4.5 * 0.25)) < 1e-4)
  assert.ok(Math.abs(off.pets.wubai.care.cleanliness - (50 - 3.0 * 0.25)) < 1e-4)
  off = use(off, { type: 'care_tick', dt: 3600000 }, { coat: 'wubai', mode: 'paused' }, 7200000)
  assert.equal(off.pets.wubai.care.hunger, CARE_DEFAULTS.offlineFloor)
  assert.equal(off.pets.wubai.care.cleanliness, CARE_DEFAULTS.offlineFloor)

  // Values already below 20 are never bumped up by offline/paused decay.
  let below = createEconomy({ pets: { wubai: { care: { hunger: 12, cleanliness: 15, updatedAt: 0 } } } }, 0)
  below = use(below, { type: 'care_tick', dt: 7200 }, { coat: 'wubai', mode: 'paused' }, 7200000)
  assert.equal(below.pets.wubai.care.hunger, 12)
  assert.equal(below.pets.wubai.care.cleanliness, 15)

  // 3. Vibrant boundary (70 vs 69) and lossless +20% across all 4 earning channels; low care (<30) keeps 1.0x.
  const b69 = createEconomy({ pets: { black: { care: { hunger: 69, cleanliness: 100, updatedAt: 0 } } } })
  assert.equal(computeCareState(b69.pets.black.care).vibrant, false)
  const b70 = createEconomy({ pets: { black: { care: { hunger: 70, cleanliness: 70, updatedAt: 0 } } } })
  assert.equal(computeCareState(b70.pets.black.care).vibrant, true)
  const lowCare = createEconomy({ pets: { black: { care: { hunger: 20, cleanliness: 20, updatedAt: 0 } } } })
  assert.deepEqual(computeCareState(lowCare.pets.black.care), { hunger: 20, cleanliness: 20, vibrant: false, hungry: true, dirty: true })

  // Channel A: work_tick => 5 * 50s * 1.2 = 300s => 1 coin exact
  let v = createEconomy({ pets: { black: { care: { hunger: 100, cleanliness: 100, updatedAt: 0 } } } })
  for (let i = 0; i < 5; i++) v = use(v, work(50), cfg, 1000 + i * 1000)
  assert.equal(v.pets.black.coins, 1)
  assert.equal(v.pets.black.workCarrySec, 0)
  // Low care keeps 1.0x (not penalized)
  let lc = use(lowCare, work(60), cfg, 1000)
  assert.equal(lc.pets.black.workCarrySec, 60)

  // Channel B: earn_dsh_usage => 10k * 1.2 = 12k => 1 coin + 2000 carry
  v = use(v, { type: 'earn_dsh_usage', key: 'dsh:vib:1', usage: { inputTokens: 10000 } }, cfg, 10000)
  assert.equal(v.pets.black.coins, 2)
  assert.equal(v.pets.black.tokenCarry, 2000)

  // Channel C: earn_orca_tokens => +100k * 1.2 = 120k => 1 coin + 20k carry
  v = use(v, poll(session(100000)), cfg, 20000)
  v = use(v, poll(session(200000)), cfg, 30000)
  assert.equal(v.pets.black.coins, 3)
  assert.equal(v.pets.black.orcaCarry, 20000)

  // Channel D: earn_orca_activity => 5 vibrant triggers => 6 coins exact (no floor loss)
  let a = createEconomy({ pets: { black: { care: { hunger: 90, cleanliness: 90, updatedAt: 0 } } } })
  for (let i = 0; i < 5; i++) {
    a = use(a, activity, cfg, 100000 + i * 61000)
  }
  assert.equal(a.pets.black.coins, 6)
  assert.equal(a.pets.black.activityCarry, 0)

  // 4. quick_feed / quick_care smart deficit selection + broker onQuickAction end-to-end
  let q = createEconomy({
    pets: {
      wubai: {
        coins: 200,
        care: { hunger: 75, cleanliness: 65, updatedAt: 0 },
        inventory: { driedFish: 1, freezeDried: 1, cannedFood: 1, groomBrush: 1, bubbleBath: 1 },
      },
    },
  })
  // deficit hunger = 25 -> picks driedFish (30 >= 25)
  const qf = applyEconomyAction(q, { type: 'quick_feed' }, { coat: 'wubai', mode: 'work' }, 1000)
  assert.equal(qf.ok, true)
  assert.equal(qf.petAction.itemId, 'driedFish')
  assert.equal(qf.state.pets.wubai.care.hunger, 100)
  // deficit cleanliness = 35 -> picks groomBrush (40 >= 35)
  const qc = applyEconomyAction(qf.state, { type: 'quick_care' }, { coat: 'wubai', mode: 'work' }, 1000)
  assert.equal(qc.ok, true)
  assert.equal(qc.petAction.itemId, 'groomBrush')
  assert.equal(qc.state.pets.wubai.care.cleanliness, 100)
  // empty inventory errors
  const empty = createEconomy()
  assert.equal(applyEconomyAction(empty, { type: 'quick_feed' }, cfg, 1000).error, 'empty_inventory')
  assert.equal(applyEconomyAction(empty, { type: 'quick_care' }, cfg, 1000).error, 'empty_inventory')

  // Broker switch stamps newly activated pet updatedAt without decaying resting pet & handles onQuickAction
  const dir = temp(t)
  const economyPath = path.join(dir, 'economy.json')
  let clock = 1000000
  const sentActions = []
  const sentConfigs = []
  let quickCb = null
  writeJsonAtomic(economyPath, createEconomy({
    pets: {
      black: { coins: 200, care: { hunger: 90, cleanliness: 90, updatedAt: clock }, inventory: { driedFish: 1, groomBrush: 1 } },
      wubai: { care: { hunger: 55, cleanliness: 40, updatedAt: clock - 86400000 } },
    },
  }, clock))
  const broker = createCompanionBroker({
    economyPath, transport: 'memory', persistConfig: false, nativeSupported: true, now: () => clock,
    companionFactory: (cbs) => {
      quickCb = cbs.onQuickAction
      return { nativeSupported: true, alive: true, start() { return true }, stop: async () => {}, sendConfig(cfg) { sentConfigs.push(cfg) }, sendAgent() {}, sendAction(a) { sentActions.push(a) } }
    },
  })
  await broker.start()
  t.after(() => broker.dispose())
  // Initial config push includes supplies: { foodCount: 1, careCount: 1 }
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 1, careCount: 1 })
  quickCb('quick_feed')
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 0, careCount: 1 })
  quickCb('quick_care')
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 0, careCount: 0 })
  assert.deepEqual(sentActions.map(a => a.name), ['feed', 'care'])
  assert.equal(broker.getSnapshot().economy.current.care.hunger, 100)
  assert.equal(broker.getSnapshot().economy.current.care.cleanliness, 100)
  // Buying & consuming push live supplies counts to native companion
  assert.equal((await broker.economyAction({ type: 'buy_food', itemId: 'driedFish' })).ok, true)
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 1, careCount: 0 })
  assert.equal((await broker.economyAction({ type: 'buy_care', itemId: 'bubbleBath' })).ok, true)
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 1, careCount: 1 })
  assert.equal((await broker.economyAction({ type: 'feed_pet', itemId: 'driedFish' })).ok, true)
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 0, careCount: 1 })
  assert.equal((await broker.economyAction({ type: 'use_care', itemId: 'bubbleBath' })).ok, true)
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 0, careCount: 0 })
  // Dev sandbox add supplies & exit restore sync native supplies counts (backup taken at devMode entry: 0 / 0)
  broker.updateConfig({ devMode: true })
  assert.equal((await broker.economyAction({ type: 'dev_add_food' })).ok, true)
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 9, careCount: 6 })
  assert.equal((await broker.economyAction({ type: 'dev_exit_restore' })).ok, true)
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 0, careCount: 0 })
  assert.deepEqual(computeSuppliesSummary({ driedFish: 2, freezeDried: 1, cannedFood: 3, groomBrush: 4, bubbleBath: 1 }), { foodCount: 6, careCount: 5 })
  // Switch to wubai after 1 day away -> wubai remains frozen at 55 / 40 and supplies reset to 0 / 0
  clock += 3600000
  broker.updateConfig({ coat: 'wubai' })
  assert.equal(broker.getSnapshot().economy.current.care.hunger, 55)
  assert.equal(broker.getSnapshot().economy.current.care.cleanliness, 40)
  assert.deepEqual(sentConfigs.at(-1).supplies, { foodCount: 0, careCount: 0 })
})

test('devMode auto-backs up real economy.json and supports lossless restore and keep exit', async t => {
  const dir = temp(t)
  const economyPath = path.join(dir, 'economy.json')
  const backupPath = resolveDevBackupPath(economyPath)
  const configs = []
  writeJsonAtomic(economyPath, createEconomy({
    pets: { wubai: { coins: 44, ownedAccessories: ['bowtie'], equipped: { head: null, eyes: null, neck: 'bowtie' }, inventory: { driedFish: 1 } } },
  }))
  const broker = createCompanionBroker({
    economyPath, transport: 'memory', persistConfig: false, nativeSupported: false,
    initialConfig: { mode: 'work', coat: 'wubai', scale: 0.78 },
    companion: { sendConfig: data => configs.push(data) },
  })
  await broker.start()
  t.after(() => broker.dispose())
  assert.equal((await broker.economyAction({ type: 'dev_add_coins' })).error, 'dev_mode_disabled')
  assert.equal(fs.existsSync(backupPath), false)
  broker.updateConfig({ devMode: true })
  assert.equal(fs.existsSync(backupPath), true)
  assert.equal(broker.getSnapshot().economy.hasDevBackup, true)
  assert.equal((await broker.economyAction({ type: 'dev_add_coins', amount: 500 })).ok, true)
  assert.equal((await broker.economyAction({ type: 'dev_unlock_all' })).ok, true)
  assert.equal((await broker.economyAction({ type: 'dev_add_food' })).ok, true)
  assert.equal((await broker.economyAction({ type: 'equip_accessory', itemId: 'crown' })).ok, true)
  assert.equal(broker.getSnapshot().economy.current.coins, 544)
  // Exit & restore real save
  assert.equal((await broker.economyAction({ type: 'dev_exit_restore' })).ok, true)
  assert.equal(fs.existsSync(backupPath), false)
  assert.equal(broker.getConfig().devMode, false)
  assert.equal(broker.getSnapshot().economy.hasDevBackup, false)
  assert.equal(broker.getSnapshot().economy.current.coins, 44)
  assert.deepEqual(broker.getSnapshot().economy.current.ownedAccessories, ['bowtie'])
  assert.equal(broker.getSnapshot().economy.current.equipped.neck, 'bowtie')
  assert.equal(configs.at(-1).equipped.head, null)
  // Exit & keep mutated data
  broker.updateConfig({ devMode: true })
  assert.equal(fs.existsSync(backupPath), true)
  assert.equal((await broker.economyAction({ type: 'dev_add_coins', amount: 500 })).ok, true)
  assert.equal((await broker.economyAction({ type: 'dev_exit_keep' })).ok, true)
  assert.equal(fs.existsSync(backupPath), false)
  assert.equal(broker.getConfig().devMode, false)
  assert.equal(broker.getSnapshot().economy.current.coins, 544)
  // PET_CURSOR_DEV_MODE=1 forces devMode on startup and creates backup
  const envBroker = createCompanionBroker({
    economyPath, transport: 'memory', persistConfig: false, nativeSupported: false,
    env: { PET_CURSOR_DEV_MODE: '1' },
  })
  await envBroker.start()
  try {
    assert.equal(envBroker.getConfig().devMode, true)
    assert.equal(fs.existsSync(backupPath), true)
  } finally { await envBroker.dispose() }
})
