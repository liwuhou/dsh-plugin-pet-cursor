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
