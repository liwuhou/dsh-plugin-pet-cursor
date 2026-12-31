import { afterEach, assert, mockHost, mount, test, type TestPanel } from 'orca/testing'
import * as panelModule from '../src/orca/panel'

let panel: TestPanel | undefined
afterEach(() => panel?.unmount())

test('orca panel renders dual-host status, all 10 pets, modes, sizes, and switches cleanly', async () => {
  const initialSnapshot = {
    role: 'leader',
    leaderHostId: 'orca:1',
    leaderHostKind: 'orca',
    config: {
      mode: 'work',
      scope: 'screen',
      coat: 'black',
      scale: 0.78,
      lowPower: false,
      keepPointer: false,
      soundBubble: true,
    },
    agentState: {
      state: 'idle',
      toolName: null,
      seq: 0,
      alertAcked: false,
    },
    hosts: [
      { hostId: 'orca:1', hostKind: 'orca', scope: 'screen', state: 'idle', activeCount: 0, isLeader: true },
      { hostId: 'dsh:2', hostKind: 'dsh', scope: 'screen', state: 'thinking', activeCount: 1, isLeader: false },
    ],
    companionAlive: true,
    nativeSupported: true,
    fallbackReason: null,
  }

  let current = structuredClone(initialSnapshot)
  const patches: unknown[] = []

  const host = mockHost({
    requests: {
      'pet.getState': () => structuredClone(current),
      'pet.updateConfig': (input) => {
        const patch = (input ?? {}) as Record<string, unknown>
        patches.push(patch)
        current = {
          ...current,
          config: { ...current.config, ...patch },
        }
        return structuredClone(current)
      },
    },
  })

  panel = await mount(panelModule, { host })
  assert.deepEqual(panel.errors, [])
  assert.deepEqual(panel.warnings, [])
  assert.deepEqual(panel.refusals, [])

  assert.ok(panel.find({ text: /Leader: Orca/ }))
  assert.ok(panel.find({ text: /DSH \/ SES/ }))
  for (const label of ['黑猫', '橘猫', '美短·可乐', '英短·元宝', '银渐层·五百', '棕小狗', '巴哥犬', '腊肠犬', '金丝熊仓鼠', '灰兔子']) {
    assert.ok(panel.find({ role: 'button', text: label }), `missing pet button: ${label}`)
  }

  assert.equal(panel.find({ role: 'button', text: /摸摸头/ }), null)
  assert.ok(panel.find({ text: /提示：直接点击桌面上的萌宠可摸摸头打呼噜并确认提醒/ }))

  await panel.press({ role: 'button', text: '英短·元宝' })
  await panel.press({ role: 'button', text: '银渐层·五百' })
  await panel.press({ role: 'button', text: '玩耍模式' })
  await panel.select({ label: '萌宠面板' }, 'settings')
  await panel.press({ role: 'button', text: '大' })
  await panel.toggle({ label: '低功耗模式' })

  assert.deepEqual(patches, [
    { coat: 'yuanbao' },
    { coat: 'wubai' },
    { mode: 'play' },
    { scale: 1.16 },
    { lowPower: true },
  ])

  panel.post('pet.stateChanged', {
    ...current,
    agentState: { state: 'waiting_approval', toolName: 'bash', seq: 9, alertAcked: false },
  })
  await panel.settled()
  assert.ok(panel.find({ text: /等待你处理/ }))

  assert.deepEqual(panel.errors, [])
  assert.deepEqual(panel.warnings, [])
  assert.deepEqual(panel.refusals, [])
})

test('shop, equipment and feeding send only scoped actions to the worker', async () => {
  const snapshot = {
    config: { mode: 'work', coat: 'wubai' },
    agentState: { state: 'idle' }, hosts: [], nativeSupported: true, stamina: 64,
    economy: {
      coat: 'wubai', pets: Object.fromEntries(
        ['black', 'orange', 'dog', 'pug', 'dachshund', 'hamster', 'rabbit', 'cola', 'yuanbao', 'wubai']
          .map(id => [id, { coins: id === 'wubai' ? 202 : 0 }])),
      current: {
        coins: 202, equipped: { head: 'crown' }, ownedAccessories: ['crown'],
        inventory: { driedFish: 2, freezeDried: 1, cannedFood: 1, groomBrush: 1, bubbleBath: 1 },
        care: { hunger: 85, cleanliness: 24, vibrant: false, hungry: false, dirty: true },
        stats: { totalEarnedCoins: 382, totalWorkCoins: 2, totalTokenCoins: 380, totalFed: 0, totalCared: 0 },
      },
      catalog: [
        { id: 'crown', name: '小皇冠', slot: 'head', price: 225 },
        { id: 'driedFish', name: '香脆小鱼干', staminaGain: 35, hungerGain: 30, price: 25 },
        { id: 'freezeDried', name: '冻干肉肉条', staminaGain: 75, hungerGain: 65, price: 50 },
        { id: 'cannedFood', name: '美味罐头', staminaGain: 90, hungerGain: 95, price: 60 },
        { id: 'groomBrush', name: '柔顺梳毛刷', cleanlinessGain: 40, staminaGain: 0, price: 25 },
        { id: 'bubbleBath', name: '香波泡泡浴', cleanlinessGain: 95, staminaGain: 15, price: 55 },
      ],
    },
  }
  const actions: unknown[] = []
  const host = mockHost({
    requests: {
      'pet.getState': () => snapshot,
      'pet.economyAction': input => { actions.push(input); return snapshot },
    },
  })
  panel = await mount(panelModule, { host })
  assert.ok(panel.find({ text: /饱食 85%/ }))
  assert.ok(panel.find({ text: /清洁 24%/ }))
  assert.ok(panel.find({ text: '该洗澡啦' }))
  await panel.press({ role: 'button', text: /投喂 香脆小鱼干/ })
  await panel.press({ role: 'button', text: /投喂 美味罐头/ })
  await panel.press({ role: 'button', text: /护理 柔顺梳毛刷/ })
  await panel.select({ label: '萌宠面板' }, 'shop')
  assert.ok(panel.find({ text: /永久装扮/ }))
  assert.ok(panel.find({ text: /美味口粮/ }))
  assert.ok(panel.find({ text: /洗护日用品/ }))
  await panel.press({ role: 'button', text: '购买 · 60 币' })
  await panel.press({ role: 'button', text: '购买 · 55 币' })
  await panel.select({ label: '萌宠面板' }, 'dress')
  await panel.press({ role: 'button', text: '摘下小皇冠' })
  await panel.press({ role: 'button', text: '全部卸下' })
  await panel.select({ label: '萌宠面板' }, 'settings')
  assert.ok(panel.find({ text: /营业每 5 分钟 \+1 币（12 币\/时）/ }))
  assert.ok(panel.find({ text: /元气满满/ }))
  assert.deepEqual(JSON.parse(JSON.stringify(actions)), [
    { type: 'feed_pet', coat: 'wubai', itemId: 'driedFish' },
    { type: 'feed_pet', coat: 'wubai', itemId: 'cannedFood' },
    { type: 'use_care', coat: 'wubai', itemId: 'groomBrush' },
    { type: 'buy_food', coat: 'wubai', itemId: 'cannedFood' },
    { type: 'buy_care', coat: 'wubai', itemId: 'bubbleBath' },
    { type: 'unequip_slot', coat: 'wubai', itemId: 'crown', slot: 'head' },
    { type: 'unequip_all', coat: 'wubai' },
  ])
  assert.deepEqual(panel.errors, [])
  assert.deepEqual(panel.warnings, [])
})

test('hidden version 5-tap unlocks devMode and dev sandbox buttons emit scoped actions', async () => {
  const patches: unknown[] = []
  const actions: unknown[] = []
  const baseSnapshot = {
    config: { mode: 'work', scope: 'screen', coat: 'wubai', scale: 0.78, lowPower: false, keepPointer: false, soundBubble: true, devMode: false },
    agentState: { state: 'idle' }, hosts: [], nativeSupported: true, stamina: 80,
    economy: {
      coat: 'wubai', hasDevBackup: false,
      pets: Object.fromEntries(
        ['black', 'orange', 'dog', 'pug', 'dachshund', 'hamster', 'rabbit', 'cola', 'yuanbao', 'wubai']
          .map(id => [id, { coins: 0 }])),
      current: { coins: 0, equipped: {}, ownedAccessories: [], inventory: { driedFish: 0, freezeDried: 0, cannedFood: 0, groomBrush: 0, bubbleBath: 0 }, care: { hunger: 100, cleanliness: 100, vibrant: true, hungry: false, dirty: false }, stats: { totalEarnedCoins: 0, totalWorkCoins: 0, totalTokenCoins: 0 } },
      catalog: [],
    },
  }
  let current = baseSnapshot
  const host = mockHost({
    requests: {
      'pet.getState': () => current,
      'pet.updateConfig': input => {
        patches.push(input)
        current = { ...current, config: { ...current.config, ...(input as object) } }
        return current
      },
      'pet.economyAction': input => { actions.push(input); return current },
    },
  })
  panel = await mount(panelModule, { host })
  await panel.select({ label: '萌宠面板' }, 'settings')
  for (let i = 0; i < 5; i++) {
    await panel.press({ role: 'button', text: 'v1.7.0' })
  }
  assert.deepEqual(patches, [{ devMode: true }])

  current = {
    ...baseSnapshot,
    config: { ...baseSnapshot.config, devMode: true },
    economy: { ...baseSnapshot.economy, hasDevBackup: true },
  }
  panel.post('pet.stateChanged', current)
  await panel.settled()
  assert.ok(panel.find({ text: 'DEV' }))
  assert.ok(panel.find({ text: /已自动备份正式存档，随时可无损还原/ }))
  await panel.press({ role: 'button', text: '+500 币' })
  await panel.press({ role: 'button', text: '解锁全部装扮' })
  await panel.press({ role: 'button', text: '物资各 +3（含洗护）' })
  await panel.press({ role: 'button', text: '重置当前宠物' })
  await panel.press({ role: 'button', text: '模拟饿/脏 (20)' })
  await panel.press({ role: 'button', text: '回满三围 (100)' })
  await panel.press({ role: 'button', text: '退出并还原正式存档' })
  await panel.press({ role: 'button', text: '退出（保留当前数据）' })
  assert.deepEqual(JSON.parse(JSON.stringify(actions)), [
    { type: 'dev_add_coins', coat: 'wubai', amount: 500 },
    { type: 'dev_unlock_all', coat: 'wubai' },
    { type: 'dev_add_food', coat: 'wubai' },
    { type: 'dev_reset_pet', coat: 'wubai' },
    { type: 'dev_simulate_low_care', coat: 'wubai' },
    { type: 'dev_refill_care', coat: 'wubai' },
    { type: 'dev_exit_restore', coat: 'wubai' },
    { type: 'dev_exit_keep', coat: 'wubai' },
  ])
  assert.deepEqual(panel.errors, [])
  assert.deepEqual(panel.warnings, [])
})
