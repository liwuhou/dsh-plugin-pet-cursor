import {
  Badge,
  Progress,
  Tabs,
  Tab,
  Button,
  Callout,
  Card,
  Grid,
  List,
  ListItem,
  Row,
  Spinner,
  Stack,
  Switch,
  Text,
  atom,
  plugin,
  read,
  set,
  type PanelContext,
} from 'orca'

interface PetConfig {
  mode: 'work' | 'play' | 'paused'
  scope: 'screen' | 'window'
  coat: 'black' | 'orange' | 'dog' | 'pug' | 'dachshund' | 'hamster' | 'rabbit' | 'cola' | 'yuanbao' | 'wubai'
  scale: 0.55 | 0.78 | 1.16
  lowPower: boolean
  keepPointer: boolean
  soundBubble: boolean
  devMode?: boolean
}

interface HostEntry {
  hostId: string
  hostKind: string
  scope: 'screen' | 'window'
  state: string
  activeCount: number
  isLeader: boolean
}

interface Product {
  id: string
  name: string
  slot?: string
  price: number
  staminaGain?: number
  hungerGain?: number
  cleanlinessGain?: number
}

interface CareState {
  hunger: number
  cleanliness: number
  vibrant: boolean
  hungry: boolean
  dirty: boolean
}

interface PetSnapshot {
  economy?: {
    coat: string
    hasDevBackup?: boolean
    catalog: Product[]
    pets: Record<string, { coins: number }>
    current: {
      coins: number
      equipped: Record<string, string | null>
      ownedAccessories: string[]
      inventory: Record<string, number>
      stats: { totalEarnedCoins: number; totalWorkCoins: number; totalTokenCoins: number; totalFed?: number; totalCared?: number }
      care?: CareState
    }
  }
  stamina?: number
  role: string
  leaderHostId: string | null
  leaderHostKind: string | null
  config: PetConfig
  agentState: {
    state: string
    toolName: string | null
    seq: number
    alertAcked: boolean
  }
  hosts: HostEntry[]
  companionAlive: boolean
  nativeSupported: boolean
  fallbackReason: string | null
}

const DEFAULT_SNAPSHOT: PetSnapshot = {
  role: 'connecting',
  leaderHostId: null,
  leaderHostKind: null,
  config: {
    mode: 'work',
    scope: 'screen',
    coat: 'black',
    scale: 0.78,
    lowPower: false,
    keepPointer: false,
    soundBubble: true,
    devMode: false,
  },
  agentState: {
    state: 'idle',
    toolName: null,
    seq: 0,
    alertAcked: false,
  },
  hosts: [],
  companionAlive: false,
  nativeSupported: true,
  fallbackReason: null,
}

const PET_OPTIONS: ReadonlyArray<{ id: PetConfig['coat']; label: string }> = [
  { id: 'black', label: '黑猫' },
  { id: 'orange', label: '橘猫' },
  { id: 'cola', label: '美短·可乐' },
  { id: 'yuanbao', label: '英短·元宝' },
  { id: 'wubai', label: '银渐层·五百' },
  { id: 'dog', label: '棕小狗' },
  { id: 'pug', label: '巴哥犬' },
  { id: 'dachshund', label: '腊肠犬' },
  { id: 'hamster', label: '金丝熊仓鼠' },
  { id: 'rabbit', label: '灰兔子' },
]

const MODE_OPTIONS: ReadonlyArray<{ id: PetConfig['mode']; label: string }> = [
  { id: 'work', label: '营业模式' },
  { id: 'play', label: '玩耍模式' },
  { id: 'paused', label: '暂停' },
]

const SCALE_OPTIONS: ReadonlyArray<{ value: PetConfig['scale']; label: string }> = [
  { value: 0.55, label: '小' },
  { value: 0.78, label: '中' },
  { value: 1.16, label: '大' },
]

const STATE_META: Record<string, { label: string; tone: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' }> = {
  waiting_approval: { label: '等待你处理', tone: 'warning' },
  error: { label: '遇到错误', tone: 'danger' },
  tool_running: { label: '调用工具中', tone: 'accent' },
  thinking: { label: '思考中', tone: 'accent' },
  streaming: { label: '回复中', tone: 'accent' },
  completed: { label: '刚完成', tone: 'success' },
  idle: { label: '空闲漫游', tone: 'neutral' },
}

const HOST_KIND_LABELS: Record<string, string> = {
  orca: 'Orca',
  dsh: 'DSH / SES',
}

const snapshotAtom = atom<PetSnapshot>('pet-snapshot', DEFAULT_SNAPSHOT)
const loadingAtom = atom<boolean>('pet-loading', true)
const errorAtom = atom<string | null>('pet-error', null)
const busyAtom = atom<boolean>('pet-busy', false)

function coatLabel(coat: string): string {
  const match = PET_OPTIONS.find((item) => item.id === coat)
  return match ? match.label : coat
}

function hostKindLabel(kind: string | null): string {
  if (!kind) return '未知宿主'
  return HOST_KIND_LABELS[kind] ?? kind.toUpperCase()
}

function isSnapshot(value: unknown): value is PetSnapshot {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return Boolean(candidate.config && typeof candidate.config === 'object' && candidate.agentState && typeof candidate.agentState === 'object')
}

async function applyConfigPatch(patch: Partial<PetConfig>): Promise<void> {
  set(busyAtom, true)
  set(errorAtom, null)
  try {
    const next = await plugin.request('pet.updateConfig', patch)
    if (isSnapshot(next)) {
      set(snapshotAtom, next)
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    set(errorAtom, `更新设置失败：${msg}`)
  } finally {
    set(busyAtom, false)
  }
}

let versionTapTimes: number[] = []

function onVersionTap(devMode: boolean): void {
  if (devMode) return
  const now = Date.now()
  const recent = versionTapTimes.filter((ts) => now - ts <= 3000)
  recent.push(now)
  if (recent.length >= 5) {
    versionTapTimes = []
    void applyConfigPatch({ devMode: true })
  } else {
    versionTapTimes = recent
  }
}

async function transact(type: string, coat: string, itemId?: string, slot?: string, extra?: Record<string, unknown>) {
  set(busyAtom, true)
  set(errorAtom, null)
  try {
    const next = await plugin.request('pet.economyAction', {
      type, coat, ...(itemId ? { itemId } : {}), ...(slot ? { slot } : {}), ...(extra ?? {}),
    })
    if (isSnapshot(next)) set(snapshotAtom, next)
  } catch {
    set(errorAtom, '操作未完成，请检查当前宠物、余额与库存。')
  } finally {
    set(busyAtom, false)
  }
}

export function setup(ctx: PanelContext) {
  let cancelled = false
  versionTapTimes = []
  ctx.subscriptions.push({
    dispose() {
      cancelled = true
      versionTapTimes = []
    },
  })

  ctx.subscriptions.push(
    plugin.on('pet.stateChanged', (payload) => {
      if (cancelled || !isSnapshot(payload)) return
      set(snapshotAtom, payload)
      set(loadingAtom, false)
    })
  )

  set(loadingAtom, true)
  set(errorAtom, null)
  void plugin.request('pet.getState', undefined, { signal: ctx.signal })
    .then((result) => {
      if (cancelled) return
      if (isSnapshot(result)) {
        set(snapshotAtom, result)
      }
      set(loadingAtom, false)
    })
    .catch((err) => {
      if (cancelled) return
      const msg = err instanceof Error ? err.message : String(err)
      set(errorAtom, `连接萌宠服务失败：${msg}`)
      set(loadingAtom, false)
    })
}

export default function PetControlPanel() {
  const snapshot = read(snapshotAtom)
  const loading = read(loadingAtom)
  const error = read(errorAtom)
  const busy = read(busyAtom)

  const cfg = snapshot.config
  const devMode = Boolean(cfg.devMode)
  const economy = snapshot.economy?.coat === cfg.coat ? snapshot.economy : undefined
  const wallet = economy?.current
  const catalog = economy?.catalog ?? []
  const locked = busy || !wallet || cfg.mode === 'paused'
  const slots: Record<string, string> = { head: '头顶', eyes: '眼部', neck: '颈部' }
  const outfit = catalog.filter(i => i.slot && wallet?.equipped[i.slot] === i.id)
  const accessories = catalog.filter(i => Boolean(i.slot))
  const careItems = catalog.filter(i => Boolean(i.cleanlinessGain))
  const foodItems = catalog.filter(i => !i.slot && !i.cleanlinessGain && Boolean(i.hungerGain || i.staminaGain))
  const care: CareState = wallet?.care ?? { hunger: 100, cleanliness: 100, vibrant: true, hungry: false, dirty: false }
  const hungerPct = Math.round(care.hunger)
  const cleanPct = Math.round(care.cleanliness)
  const stamina = snapshot.stamina ?? 100
  const agentStateKey = snapshot.agentState?.state ?? 'idle'
  const stateInfo = STATE_META[agentStateKey] ?? STATE_META.idle
  const leaderLabel = snapshot.leaderHostKind ? hostKindLabel(snapshot.leaderHostKind) : '连接中'
  const hosts = Array.isArray(snapshot.hosts) ? snapshot.hosts : []

  const renderDevCard = (showExit: boolean) => devMode ? (
    <Card
      title="开发者测试工具"
      description={showExit && economy?.hasDevBackup ? '已自动备份正式存档，随时可无损还原' : '仅作用于当前选中宠物'}
    >
      <Stack gap="xs">
        <Grid columns={2} gap="xs">
          <Button size="xs" variant="outline" tone="warning" disabled={busy || !wallet}
            onPress={() => transact('dev_add_coins', cfg.coat, undefined, undefined, { amount: 500 })}>
            +500 币
          </Button>
          <Button size="xs" variant="outline" tone="warning" disabled={busy || !wallet}
            onPress={() => transact('dev_unlock_all', cfg.coat)}>
            解锁全部装扮
          </Button>
          <Button size="xs" variant="outline" tone="warning" disabled={busy || !wallet}
            onPress={() => transact('dev_add_food', cfg.coat)}>
            物资各 +3（含洗护）
          </Button>
          <Button size="xs" variant="outline" tone="danger" disabled={busy || !wallet}
            onPress={() => transact('dev_reset_pet', cfg.coat)}>
            重置当前宠物
          </Button>
          <Button size="xs" variant="outline" tone="warning" disabled={busy || !wallet}
            onPress={() => transact('dev_simulate_low_care', cfg.coat)}>
            模拟饿/脏 (20)
          </Button>
          <Button size="xs" variant="outline" tone="success" disabled={busy || !wallet}
            onPress={() => transact('dev_refill_care', cfg.coat)}>
            回满三围 (100)
          </Button>
        </Grid>
        {showExit && (
          <Row gap="xs" wrap>
            <Button size="xs" variant="solid" tone="accent" disabled={busy}
              onPress={() => transact('dev_exit_restore', cfg.coat)}>
              退出并还原正式存档
            </Button>
            <Button size="xs" variant="outline" tone="neutral" disabled={busy}
              onPress={() => transact('dev_exit_keep', cfg.coat)}>
              退出（保留当前数据）
            </Button>
          </Row>
        )}
      </Stack>
    </Card>
  ) : null

  return (
    <Stack gap="sm">
      {error && (
        <Callout tone="danger" title="状态同步异常" icon="warning">
          {error}
        </Callout>
      )}

      {!snapshot.nativeSupported && (
        <Callout tone="warning" title="当前环境不支持全屏原生伴侣" icon="info">
          {snapshot.fallbackReason ?? '已自动切换为窗口内模式'}
        </Callout>
      )}

      {loading ? (
        <Card title="桌面萌宠" description="正在连接跨宿主单宠服务">
          <Row gap="sm" align="center">
            <Spinner label="加载中" />
            <Text muted>正在同步宿主状态...</Text>
          </Row>
        </Card>
      ) : (
        <Card
          title={coatLabel(cfg.coat)}
          description={cfg.mode === 'paused' ? '已暂停桌面伴侣' : (cfg.mode === 'play' ? '玩耍模式：追逐红点与毛线球' : '营业模式：实时联动 Agent')}
        >
          <Stack gap="xs">
            <Row gap="xs" wrap align="center">
              {devMode && <Badge tone="danger">DEV</Badge>}
              <Badge tone="warning">{wallet ? `${wallet.coins} 币` : '同步中'}</Badge>
              {wallet && care.vibrant && <Badge tone="success">✨ 元气 +20%</Badge>}
              {wallet && care.hungry && <Badge tone="warning">有点饿了</Badge>}
              {wallet && care.dirty && <Badge tone="warning">该洗澡啦</Badge>}
              {outfit.map(i => <Badge key={i.id}>{i.name}</Badge>)}
            </Row>
            <Row gap="xs" wrap align="center">
              <Text size="xs" muted>{`体力 ${stamina}%`}</Text>
              <Progress label={`体力 ${stamina}%`} value={stamina / 100} />
            </Row>
            <Row gap="xs" wrap align="center">
              <Text size="xs" muted>{`饱食 ${hungerPct}%`}</Text>
              <Progress label={`饱食 ${hungerPct}%`} value={hungerPct / 100} />
            </Row>
            <Row gap="xs" wrap align="center">
              <Text size="xs" muted>{`清洁 ${cleanPct}%`}</Text>
              <Progress label={`清洁 ${cleanPct}%`} value={cleanPct / 100} />
            </Row>
            <Row gap="xs" wrap align="center">
              <Badge tone={stateInfo.tone}>{stateInfo.label}</Badge>
              <Badge tone={snapshot.role === 'leader' ? 'success' : 'neutral'}>
                {`Leader: ${leaderLabel}`}
              </Badge>
              <Badge tone={snapshot.companionAlive ? 'success' : 'neutral'}>
                {snapshot.companionAlive ? '伴侣在线' : '伴侣待命'}
              </Badge>
            </Row>

            {hosts.length > 0 && (
              <List label="在线宿主">
                {hosts.map((host) => {
                  const hostState = STATE_META[host.state]?.label ?? host.state
                  const descParts = [
                    `已连接`,
                    host.activeCount > 0 ? `${host.activeCount} 个活跃会话` : '空闲',
                    hostState,
                  ]
                  if (host.scope === 'window') descParts.push('仅窗口内')
                  return (
                    <ListItem
                      key={host.hostId}
                      title={`${hostKindLabel(host.hostKind)}${host.isLeader ? ' · Leader' : ''}`}
                      description={descParts.join(' · ')}
                      icon={host.hostKind === 'orca' ? 'terminal' : 'bot'}
                      current={host.isLeader}
                    />
                  )
                })}
              </List>
            )}
          </Stack>
        </Card>
      )}

      <Tabs label="萌宠面板" defaultValue="interact">
        <Tab value="interact" label="互动">
          <Stack gap="sm">
            <Card title="运行模式" description="点击切换全宿主同步模式">
              <Stack gap="xs">
                <Row gap="xs" wrap>
                  {MODE_OPTIONS.map((item) => (
                    <Button
                      key={item.id}
                      variant={cfg.mode === item.id ? 'solid' : 'outline'}
                      tone={item.id === 'play' ? 'success' : (item.id === 'work' ? 'accent' : 'neutral')}
                      size="sm"
                      disabled={busy}
                      onPress={() => applyConfigPatch({ mode: item.id })}
                    >
                      {item.label}
                    </Button>
                  ))}
                </Row>
                <Text size="xs" muted>
                  提示：直接点击桌面上的萌宠可摸摸头打呼噜并确认提醒
                </Text>
              </Stack>
            </Card>

            <Card title="萌宠角色" description="10 种 3D 骨骼角色（跨宿主即时切换）">
              <Grid columns={2} gap="xs">
                {PET_OPTIONS.map((pet) => (
                  <Button
                    key={pet.id}
                    variant={cfg.coat === pet.id ? 'solid' : 'outline'}
                    tone={cfg.coat === pet.id ? 'accent' : 'neutral'}
                    size="xs"
                    disabled={busy}
                    onPress={() => applyConfigPatch({ coat: pet.id })}
                  >
                    {economy ? `${pet.label} · ${economy.pets[pet.id].coins}` : pet.label}
                  </Button>
                ))}
              </Grid>
            </Card>
            <Card title="美味口粮">
              <Stack gap="xs">
                {foodItems.map(i => {
                  const stock = wallet?.inventory[i.id] ?? 0
                  const gainText = `体力 +${i.staminaGain ?? 0}${i.hungerGain ? ` · 饱食 +${i.hungerGain}` : ''}`
                  return (
                    <Button key={i.id} size="sm" disabled={locked || !stock}
                      onPress={() => transact('feed_pet', cfg.coat, i.id)}>
                      {`投喂 ${i.name} × ${stock} · ${gainText}${stock === 0 ? '（去商店补充）' : ''}`}
                    </Button>
                  )
                })}
              </Stack>
            </Card>
            <Card title="洗护日用">
              <Stack gap="xs">
                {careItems.map(i => {
                  const stock = wallet?.inventory[i.id] ?? 0
                  const gainText = `清洁 +${i.cleanlinessGain ?? 0}${i.staminaGain ? ` · 体力 +${i.staminaGain}` : ''}`
                  return (
                    <Button key={i.id} size="sm" disabled={locked || !stock}
                      onPress={() => transact('use_care', cfg.coat, i.id)}>
                      {`护理 ${i.name} × ${stock} · ${gainText}${stock === 0 ? '（去商店补充）' : ''}`}
                    </Button>
                  )
                })}
              </Stack>
            </Card>
            {renderDevCard(true)}
            <Row align="center">
              <Button variant="ghost" tone="neutral" size="xs" disabled={busy}
                onPress={() => onVersionTap(devMode)}>
                v1.7.0
              </Button>
            </Row>
          </Stack>
        </Tab>
        <Tab value="shop" label="商店">
          <Stack gap="sm">
            {renderDevCard(false)}
            <Card title="永久装扮" description={`${coatLabel(cfg.coat)}专属衣柜，同槽可替换`}>
              <Stack gap="sm">
                {accessories.map(i => {
                  const owned = wallet?.ownedAccessories.includes(i.id)
                  const missing = i.price - (wallet?.coins ?? 0)
                  return (
                    <Stack key={i.id} gap="xs">
                      <Row gap="xs" wrap>
                        <Text weight="medium">{i.name}</Text>
                        <Badge>{slots[i.slot!]}</Badge>
                      </Row>
                      <Button size="sm" disabled={locked || owned || missing > 0}
                        onPress={() => transact('buy_accessory', cfg.coat, i.id)}>
                        {owned ? '已拥有' : missing > 0 ? `${i.price} 币 · 还差 ${missing} 币` : `购买 · ${i.price} 币`}
                      </Button>
                    </Stack>
                  )
                })}
              </Stack>
            </Card>
            <Card title="美味口粮" description="恢复体力与饱食度">
              <Stack gap="sm">
                {foodItems.map(i => {
                  const stock = wallet?.inventory[i.id] ?? 0
                  const missing = i.price - (wallet?.coins ?? 0)
                  return (
                    <Stack key={i.id} gap="xs">
                      <Row gap="xs" wrap>
                        <Text weight="medium">{i.name}</Text>
                        <Badge>{`库存 ${stock} · 体力 +${i.staminaGain ?? 0}${i.hungerGain ? ` · 饱食 +${i.hungerGain}` : ''}`}</Badge>
                      </Row>
                      <Button size="sm" disabled={locked || missing > 0}
                        onPress={() => transact('buy_food', cfg.coat, i.id)}>
                        {missing > 0 ? `${i.price} 币 · 还差 ${missing} 币` : `购买 · ${i.price} 币`}
                      </Button>
                    </Stack>
                  )
                })}
              </Stack>
            </Card>
            <Card title="洗护日用品" description="恢复清洁度，泡泡浴兼可振作精神">
              <Stack gap="sm">
                {careItems.map(i => {
                  const stock = wallet?.inventory[i.id] ?? 0
                  const missing = i.price - (wallet?.coins ?? 0)
                  return (
                    <Stack key={i.id} gap="xs">
                      <Row gap="xs" wrap>
                        <Text weight="medium">{i.name}</Text>
                        <Badge>{`库存 ${stock} · 清洁 +${i.cleanlinessGain ?? 0}${i.staminaGain ? ` · 体力 +${i.staminaGain}` : ''}`}</Badge>
                      </Row>
                      <Button size="sm" disabled={locked || missing > 0}
                        onPress={() => transact('buy_care', cfg.coat, i.id)}>
                        {missing > 0 ? `${i.price} 币 · 还差 ${missing} 币` : `购买 · ${i.price} 币`}
                      </Button>
                    </Stack>
                  )
                })}
              </Stack>
            </Card>
          </Stack>
        </Tab>
        <Tab value="dress" label="装扮">
          <Stack gap="sm">
            {renderDevCard(false)}
            {Object.entries(slots).map(([slot, label]) => {
              const owned = catalog.filter(i => i.slot === slot && wallet?.ownedAccessories.includes(i.id))
              return (
                <Card key={slot} title={label}>
                  <Row gap="xs" wrap>
                    {owned.length === 0 && <Text muted>可在商店选购</Text>}
                    {owned.map(i => {
                      const active = wallet?.equipped[slot] === i.id
                      return (
                        <Button key={i.id} size="sm" disabled={locked} variant={active ? 'solid' : 'outline'}
                          onPress={() => transact(active ? 'unequip_slot' : 'equip_accessory', cfg.coat, i.id, slot)}>
                          {`${active ? '摘下' : '穿戴'}${i.name}`}
                        </Button>
                      )
                    })}
                  </Row>
                </Card>
              )
            })}
            <Button disabled={locked || !outfit.length} onPress={() => transact('unequip_all', cfg.coat)}>全部卸下</Button>
            {renderDevCard(true)}
            <Row align="center">
              <Button variant="ghost" tone="neutral" size="xs" disabled={busy}
                onPress={() => onVersionTap(devMode)}>
                v1.7.0
              </Button>
            </Row>
          </Stack>
        </Tab>
        <Tab value="settings" label="设置">
          <Stack gap="sm">
            <Card title="尺寸与偏好">
              <Stack gap="sm">
                <Row gap="xs">
                  {SCALE_OPTIONS.map((item) => (
                    <Button
                      key={String(item.value)}
                      variant={Math.abs(cfg.scale - item.value) < 1e-3 ? 'solid' : 'outline'}
                      tone={Math.abs(cfg.scale - item.value) < 1e-3 ? 'accent' : 'neutral'}
                      size="sm"
                      disabled={busy}
                      onPress={() => applyConfigPatch({ scale: item.value })}
                    >
                      {item.label}
                    </Button>
                  ))}
                </Row>

                <Switch
                  label="低功耗模式"
                  checked={Boolean(cfg.lowPower)}
                  disabled={busy}
                  onChange={(checked) => applyConfigPatch({ lowPower: checked })}
                />
                <Switch
                  label="保留系统指针"
                  checked={Boolean(cfg.keepPointer)}
                  disabled={busy}
                  onChange={(checked) => applyConfigPatch({ keepPointer: checked })}
                />
                <Switch
                  label="叫声气泡提醒"
                  checked={cfg.soundBubble !== false}
                  disabled={busy}
                  onChange={(checked) => applyConfigPatch({ soundBubble: checked })}
                />
              </Stack>
            </Card>
            {wallet && (
              <Card title={`累计收益 · ${wallet.stats.totalEarnedCoins} 币`}>
                <Stack gap="xs">
                  <Text>{`营业保底 ${wallet.stats.totalWorkCoins} · Agent ${wallet.stats.totalTokenCoins}`}</Text>
                  <Text size="xs" muted>
                    营业每 5 分钟 +1 币（12 币/时）；Orca 每 10 万 Token +1 币（单次上限 8 币），无 Token 活跃每 60 秒最多 +1 币；DSH 每 1 万加权 Token +1 币（单步上限 5 币）。饱食度与清洁度均 ≥70 时享「元气满满」+20% 无损进位加成。
                  </Text>
                </Stack>
              </Card>
            )}
            {renderDevCard(true)}
            <Row align="center">
              <Button variant="ghost" tone="neutral" size="xs" disabled={busy}
                onPress={() => onVersionTap(devMode)}>
                v1.7.0
              </Button>
            </Row>
          </Stack>
        </Tab>
      </Tabs>
    </Stack>
  )
}
