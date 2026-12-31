import {
  Badge,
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
}

interface HostEntry {
  hostId: string
  hostKind: string
  scope: 'screen' | 'window'
  state: string
  activeCount: number
  isLeader: boolean
}

interface PetSnapshot {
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

export function setup(ctx: PanelContext) {
  let cancelled = false
  ctx.subscriptions.push({
    dispose() {
      cancelled = true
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
  const agentStateKey = snapshot.agentState?.state ?? 'idle'
  const stateInfo = STATE_META[agentStateKey] ?? STATE_META.idle
  const leaderLabel = snapshot.leaderHostKind ? hostKindLabel(snapshot.leaderHostKind) : '连接中'
  const hosts = Array.isArray(snapshot.hosts) ? snapshot.hosts : []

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
              {pet.label}
            </Button>
          ))}
        </Grid>
      </Card>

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
    </Stack>
  )
}
