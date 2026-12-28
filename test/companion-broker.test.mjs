import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { createCatCursorHost } from '../src/host/index.mjs'
import { createNativeCompanion } from '../src/host/native-companion.mjs'
import {
  MAX_IPC_LINE_BYTES,
  createCompanionBroker,
  createNdjsonLineReader,
  resolveBrokerEndpoint,
  safeRemoveDeadUnixSocket,
} from '../src/shared/companion-broker.mjs'
import { loadSharedConfig, saveSharedConfig } from '../src/shared/shared-config.mjs'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function makeTempDir(prefix = 'pc-broker-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function shortSockPath() {
  return path.join(os.tmpdir(), `pc-${randomBytes(4).toString('hex')}.sock`)
}

function waitFor(predicate, timeoutMs = 4000, intervalMs = 15) {
  return new Promise((resolve, reject) => {
    const start = Date.now()
    const check = () => {
      if (predicate()) {
        resolve()
        return
      }
      if (Date.now() - start >= timeoutMs) {
        reject(new Error(`Timed out after ${timeoutMs}ms`))
        return
      }
      setTimeout(check, intervalMs)
    }
    check()
  })
}

function isProcessGone(pid) {
  try {
    process.kill(pid, 0)
    return false
  } catch (error) {
    return error?.code === 'ESRCH'
  }
}

function makeFakeCompanionRecorder(id, records) {
  let alive = false
  let callbacks = null
  const entry = {
    id,
    starts: 0,
    stops: 0,
    disposes: 0,
    configs: [],
    agents: [],
    triggerConfigChanged(msg) { callbacks?.onConfigChanged?.(msg) },
    triggerAckAlert(seq) { callbacks?.onAckAlert?.(seq) },
    triggerUnexpectedExit(info) { callbacks?.onUnexpectedExit?.(info) },
  }
  return (cbs) => {
    records.push(entry)
    callbacks = cbs
    return {
      get nativeSupported() { return true },
      get fallbackReason() { return null },
      get alive() { return alive },
      start() {
        entry.starts += 1
        alive = true
        cbs.onAliveChange?.(true)
        return true
      },
      async stop() {
        entry.stops += 1
        alive = false
        cbs.onAliveChange?.(false)
      },
      sendConfig(cfg) {
        entry.configs.push({ ...cfg })
        return true
      },
      sendAgent(st) {
        entry.agents.push({ ...st })
        return true
      },
      async dispose() {
        entry.disposes += 1
        alive = false
      },
    }
  }
}

test('shared-config migrates legacy DSH file and Orca legacyConfig, tolerates corrupt JSON, and writes atomically', () => {
  const dir = makeTempDir('pc-cfg-')
  try {
    const sharedPath = path.join(dir, 'shared', 'config.json')
    const legacyDshPath = path.join(dir, 'dsh', 'pet-cursor.json')
    fs.mkdirSync(path.dirname(legacyDshPath), { recursive: true })
    fs.writeFileSync(legacyDshPath, JSON.stringify({ coat: 'yuanbao', mode: 'play', scale: 1.16 }), 'utf8')

    const migrated = loadSharedConfig({ configPath: sharedPath, legacyPath: legacyDshPath })
    assert.equal(migrated.migratedFrom, legacyDshPath)
    assert.equal(migrated.config.coat, 'yuanbao')
    assert.equal(migrated.config.mode, 'play')
    assert.equal(migrated.config.scale, 1.16)
    assert.equal(fs.existsSync(sharedPath), true)

    // Existing shared config takes precedence over legacy
    saveSharedConfig({ ...migrated.config, coat: 'cola' }, { configPath: sharedPath, mirrorPath: legacyDshPath })
    const reloaded = loadSharedConfig({ configPath: sharedPath, legacyPath: legacyDshPath })
    assert.equal(reloaded.migratedFrom, null)
    assert.equal(reloaded.config.coat, 'cola')
    assert.equal(JSON.parse(fs.readFileSync(legacyDshPath, 'utf8')).coat, 'cola')

    // Fallback to Orca legacyConfig object when neither file exists
    const sharedPath2 = path.join(dir, 'shared2', 'config.json')
    const fromOrca = loadSharedConfig({
      configPath: sharedPath2,
      legacyPath: null,
      legacyConfig: { coat: 'pug', lowPower: true },
    })
    assert.equal(fromOrca.migratedFrom, 'legacyConfig')
    assert.equal(fromOrca.config.coat, 'pug')
    assert.equal(fromOrca.config.lowPower, true)

    // Corrupt shared config normalizes to defaults without falling back to legacy
    fs.writeFileSync(sharedPath, '{not valid json', 'utf8')
    const corrupt = loadSharedConfig({ configPath: sharedPath, legacyPath: legacyDshPath })
    assert.equal(corrupt.migratedFrom, null)
    assert.equal(corrupt.config.coat, 'black')
    assert.equal(corrupt.config.mode, 'work')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('resolveBrokerEndpoint and safeRemoveDeadUnixSocket enforce POSIX security and Windows pipe naming', { skip: process.platform === 'win32' }, async () => {
  const dir = makeTempDir('pc-sec-')
  const sockPath = shortSockPath()
  try {
    assert.equal(
      resolveBrokerEndpoint({ platform: 'win32', env: {}, username: 'dev user' }),
      '\\\\.\\pipe\\pet-cursor-dev_user-v1'
    )
    assert.equal(
      resolveBrokerEndpoint({ platform: 'darwin', env: {}, tmpDir: '/tmp', uid: 501 }),
      '/tmp/pet-cursor-501.sock'
    )

    // Reject symlink
    const targetFile = path.join(dir, 'target.sock')
    fs.writeFileSync(targetFile, 'x', 'utf8')
    const linkPath = path.join(dir, 'link.sock')
    fs.symlinkSync(targetFile, linkPath)
    assert.throws(
      () => safeRemoveDeadUnixSocket(linkPath),
      (err) => err?.code === 'EBADSOCKET_SYMLINK'
    )

    // Reject regular file
    assert.throws(
      () => safeRemoveDeadUnixSocket(targetFile),
      (err) => err?.code === 'EBADSOCKET_NOT_SOCKET'
    )

    // Reject foreign uid on a real socket via injected lstat
    const srv = net.createServer()
    await new Promise((resolve) => srv.listen(sockPath, resolve))
    assert.equal(fs.existsSync(sockPath), true)
    await new Promise((resolve) => srv.close(resolve))
    // Recreate a dead socket node by listening and unlinking via manual fake lstat uid mismatch
    const fakeLstatFs = {
      ...fs,
      lstatSync() {
        return {
          isSymbolicLink: () => false,
          isSocket: () => true,
          uid: (process.getuid?.() ?? 0) + 1,
        }
      },
    }
    assert.throws(
      () => safeRemoveDeadUnixSocket(sockPath, { fsImpl: fakeLstatFs, expectedUid: process.getuid?.() ?? 0 }),
      (err) => err?.code === 'EBADSOCKET_UID_MISMATCH'
    )

    // Real broker binds socket with 0o600 permissions
    const records = []
    const broker = createCompanionBroker({
      hostKind: 'dsh',
      socketPath: sockPath,
      configPath: path.join(dir, 'cfg.json'),
      companionFactory: makeFakeCompanionRecorder('dsh', records),
    })
    await broker.start()
    const mode = fs.statSync(sockPath).mode & 0o777
    assert.equal(mode, 0o600)
    await broker.dispose()
    assert.equal(fs.existsSync(sockPath), false)
  } finally {
    try { if (fs.existsSync(sockPath)) fs.unlinkSync(sockPath) } catch {}
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('NDJSON line reader drops lines > 64 KiB and recovers on next newline', () => {
  const received = []
  const feed = createNdjsonLineReader((msg) => received.push(msg), MAX_IPC_LINE_BYTES)
  feed(Buffer.alloc(40000, 0x61))
  feed(Buffer.alloc(40000, 0x62))
  feed('tail-overflow\n{"type":"heartbeat","hostId":"ok"}\n')
  assert.deepEqual(received, [{ type: 'heartbeat', hostId: 'ok' }])
})

test('concurrent IPC startup elects single Leader without split-brain, syncs config & acks bidirectionally, isolates window scope, and propagates WinCursor-2 downgrade', { skip: process.platform === 'win32' }, async () => {
  const dir = makeTempDir('pc-race-')
  const sockPath = shortSockPath()
  const configPath = path.join(dir, 'config.json')
  const records = []
  const dshAcks = []
  const orcaAcks = []
  const orcaConfigs = []

  const b1 = createCompanionBroker({
    hostId: 'dsh:1',
    hostKind: 'dsh',
    socketPath: sockPath,
    configPath,
    failoverMinMs: 120,
    failoverMaxMs: 220,
    companionFactory: makeFakeCompanionRecorder('dsh', records),
    onAckAlert: (seq) => dshAcks.push(seq),
  })
  const b2 = createCompanionBroker({
    hostId: 'orca:2',
    hostKind: 'orca',
    socketPath: sockPath,
    configPath,
    failoverMinMs: 120,
    failoverMaxMs: 220,
    companionFactory: makeFakeCompanionRecorder('orca', records),
    onAckAlert: (seq) => orcaAcks.push(seq),
    onConfigChange: (cfg) => orcaConfigs.push(cfg),
  })

  try {
    await Promise.all([b1.start(), b2.start()])
    const roles = [b1.getRole(), b2.getRole()].sort()
    assert.deepEqual(roles, ['follower', 'leader'])
    assert.equal(records.length, 1, 'exactly one host should instantiate the native companion')

    const leader = b1.getRole() === 'leader' ? b1 : b2
    const follower = b1.getRole() === 'leader' ? b2 : b1
    const leaderComp = records[0]

    assert.equal('petNow' in leader, false)
    assert.equal('petNow' in follower, false)

    await waitFor(() => leader.getSnapshot().hosts.length === 2)

    // Follower config patch syncs to Leader, disk, and companion
    follower.updateConfig({ coat: 'cola', mode: 'play' })
    await waitFor(() => leader.getConfig().coat === 'cola' && leader.getConfig().mode === 'play')
    assert.equal(JSON.parse(fs.readFileSync(configPath, 'utf8')).coat, 'cola')
    assert.ok(leaderComp.configs.some((c) => c.coat === 'cola' && c.mode === 'play'))

    // Native tray config_changed propagates back to Follower
    leaderComp.triggerConfigChanged({ coat: 'yuanbao', mode: 'work', scale: 1.1599999999999999 })
    await waitFor(() => follower.getConfig().coat === 'yuanbao' && follower.getConfig().scale === 1.16)

    // Scope isolation: Follower switches to window scope, Leader stays screen so companion stays alive
    follower.updateConfig({ scope: 'window' })
    await waitFor(() => leader.getSnapshot().hosts.some((h) => h.hostId === follower.hostId && h.scope === 'window'))
    assert.equal(leader.getConfig().scope, 'screen')
    assert.equal(follower.getConfig().scope, 'window')
    assert.equal(leaderComp.stops, 0)

    // Cross-host alert aggregation and ack_alert broadcast
    follower.setAgentState({ state: 'waiting_approval', toolName: 'bash', seq: 11, alertAcked: false }, 1)
    leader.setAgentState({ state: 'waiting_approval', toolName: 'read', seq: 4, alertAcked: false }, 1)
    await waitFor(() => leader.getSnapshot().hosts.length === 2 && leader.getSnapshot().hosts.every((h) => h.state === 'waiting_approval'))
    leaderComp.triggerAckAlert(leader.getSnapshot().agentState.seq)
    await waitFor(() => (dshAcks.length + orcaAcks.length) >= 2)
    assert.ok(dshAcks.length >= 1)
    assert.ok(orcaAcks.length >= 1)

    // WinCursor-2 unexpected exit downgrade in play mode broadcasts back to Follower
    follower.updateConfig({ mode: 'play' })
    await waitFor(() => leader.getConfig().mode === 'play')
    leaderComp.triggerUnexpectedExit({ previousMode: 'play' })
    await waitFor(() => leader.getConfig().mode === 'work' && follower.getConfig().mode === 'work')
    assert.equal(JSON.parse(fs.readFileSync(configPath, 'utf8')).mode, 'work')
    assert.ok(orcaConfigs.length >= 1)
  } finally {
    await b2.dispose()
    await b1.dispose()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Follower disconnect and heartbeat timeout prune stale slots cleanly', { skip: process.platform === 'win32' }, async () => {
  const dir = makeTempDir('pc-ttl-')
  const sockPath = shortSockPath()
  const configPath = path.join(dir, 'config.json')
  const records = []

  const leader = createCompanionBroker({
    hostId: 'dsh:leader',
    hostKind: 'dsh',
    socketPath: sockPath,
    configPath,
    heartbeatTimeoutMs: 250,
    companionFactory: makeFakeCompanionRecorder('dsh', records),
  })
  const follower = createCompanionBroker({
    hostId: 'orca:follower',
    hostKind: 'orca',
    socketPath: sockPath,
    configPath,
    heartbeatIntervalMs: 5000,
    companionFactory: makeFakeCompanionRecorder('orca', records),
  })

  try {
    await leader.start()
    await follower.start()
    follower.setAgentState({ state: 'thinking', toolName: null, seq: 1, alertAcked: false }, 2)
    await waitFor(() => leader.getSnapshot().agentState.state === 'thinking')

    // Heartbeat interval (5000ms) > timeout (250ms), so Leader reaps stale slot automatically
    await waitFor(() => leader.getSnapshot().hosts.length === 1 && leader.getSnapshot().agentState.state === 'idle', 2000)

    // Reconnect a fresh Follower and verify explicit dispose removes slot immediately
    const follower2 = createCompanionBroker({
      hostId: 'orca:f2',
      hostKind: 'orca',
      socketPath: sockPath,
      configPath,
      heartbeatIntervalMs: 50,
      companionFactory: makeFakeCompanionRecorder('orca2', records),
    })
    await follower2.start()
    follower2.setAgentState({ state: 'tool_running', toolName: 'edit', seq: 2, alertAcked: false }, 1)
    await waitFor(() => leader.getSnapshot().agentState.state === 'tool_running')
    await follower2.dispose()
    await waitFor(() => leader.getSnapshot().hosts.length === 1 && leader.getSnapshot().agentState.state === 'idle')
  } finally {
    await follower.dispose()
    await leader.dispose()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Leader exit promotes Follower after 120-220ms jitter and preserves latest config; real headless binary exits cleanly when last host closes', { skip: process.platform !== 'darwin' }, async () => {
  const dir = makeTempDir('pc-failover-')
  const sockPath = shortSockPath()
  const configPath = path.join(dir, 'config.json')
  const dshHome = path.join(dir, 'dsh-home')
  const spawnedPids = []

  function realHeadlessFactory(cbs) {
    const comp = createNativeCompanion({
      packageRoot: PACKAGE_ROOT,
      dshHome,
      extraArgs: ['--headless'],
      onConfigChanged: cbs.onConfigChanged,
      onAckAlert: cbs.onAckAlert,
      onAliveChange: cbs.onAliveChange,
      onUnexpectedExit: cbs.onUnexpectedExit,
      onError: cbs.onError,
      onReady: () => {
        if (comp.pid) spawnedPids.push(comp.pid)
      },
    })
    return comp
  }

  const hostA = createCompanionBroker({
    hostId: 'dsh:A',
    hostKind: 'dsh',
    socketPath: sockPath,
    configPath,
    failoverMinMs: 120,
    failoverMaxMs: 220,
    companionFactory: realHeadlessFactory,
  })
  const hostB = createCompanionBroker({
    hostId: 'orca:B',
    hostKind: 'orca',
    socketPath: sockPath,
    configPath,
    failoverMinMs: 120,
    failoverMaxMs: 220,
    companionFactory: realHeadlessFactory,
  })

  try {
    await hostA.start()
    await waitFor(() => spawnedPids.length === 1, 4000)
    const firstPid = spawnedPids[0]
    await hostB.start()
    assert.equal(hostA.getRole(), 'leader')
    assert.equal(hostB.getRole(), 'follower')

    hostB.updateConfig({ coat: 'yuanbao', mode: 'work' })
    await waitFor(() => hostA.getConfig().coat === 'yuanbao')

    // Close Leader hostA -> Follower hostB promotes and starts a fresh companion
    const closedAt = Date.now()
    await hostA.dispose()
    await waitFor(() => isProcessGone(firstPid), 2000)
    await waitFor(() => hostB.getRole() === 'leader' && spawnedPids.length === 2, 4000)
    const elapsed = Date.now() - closedAt
    assert.ok(elapsed >= 100, `expected jitter failover delay >= 100ms, got ${elapsed}ms`)
    assert.equal(hostB.getConfig().coat, 'yuanbao')
    const secondPid = spawnedPids[1]
    assert.notEqual(secondPid, firstPid)

    // Close last host -> companion exits cleanly with zero orphan
    await hostB.dispose()
    await waitFor(() => isProcessGone(secondPid), 2000)
  } finally {
    await hostB.dispose()
    await hostA.dispose()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('createCatCursorHost (DSH) interoperates with Orca CompanionBroker over real UNIX socket', { skip: process.platform === 'win32' }, async () => {
  const dir = makeTempDir('pc-e2e-')
  const sockPath = shortSockPath()
  const configPath = path.join(dir, 'shared-config.json')
  const dshHome = path.join(dir, 'dsh-home')
  const records = []
  let dshCompAlive = false
  const dshFakeCompanion = {
    get nativeSupported() { return true },
    get fallbackReason() { return null },
    get alive() { return dshCompAlive },
    start() { dshCompAlive = true; return true },
    async stop() { dshCompAlive = false },
    sendConfig() { return true },
    sendAgent() { return true },
    async dispose() { dshCompAlive = false },
  }

  const dshHost = createCatCursorHost(null, {
    packageRoot: PACKAGE_ROOT,
    dshHome,
    sharedConfigPath: configPath,
    socketPath: sockPath,
    ipcEnabled: true,
    companion: dshFakeCompanion,
  })
  const orcaBroker = createCompanionBroker({
    hostId: 'orca:host',
    hostKind: 'orca',
    socketPath: sockPath,
    configPath,
    companionFactory: makeFakeCompanionRecorder('orca', records),
  })

  try {
    await dshHost.broker.whenReady()
    await orcaBroker.start()
    await waitFor(() => dshHost.getSnapshot().hosts.length === 2)
    assert.equal(dshHost.getSnapshot().role, 'leader')
    assert.equal(orcaBroker.getRole(), 'follower')
    assert.equal(records.length, 0)

    orcaBroker.setAgentState({ state: 'tool_running', toolName: 'grep', seq: 1, alertAcked: false }, 1)
    await waitFor(() => dshHost.getSnapshot().agentState.state === 'tool_running')
    assert.equal(dshHost.getSnapshot().agentState.toolName, 'grep')

    orcaBroker.updateConfig({ coat: 'cola' })
    await waitFor(() => dshHost.getConfig().coat === 'cola')
    assert.equal(JSON.parse(fs.readFileSync(configPath, 'utf8')).coat, 'cola')
  } finally {
    await orcaBroker.dispose()
    await dshHost.dispose()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Arch-S1: POSIX dead socket removal guards inode TOCTOU and retries as Follower without unlinking live socket', { skip: process.platform === 'win32' }, async () => {
  const dir = makeTempDir('pc-toctou-')
  const sockPath = shortSockPath()
  const currentUid = process.getuid?.() ?? 0
  try {
    // Unit checks for safeRemoveDeadUnixSocket expectedIno guard
    let unitUnlinks = 0
    const unitFsMismatch = {
      lstatSync() {
        return { isSymbolicLink: () => false, isSocket: () => true, uid: currentUid, ino: 2002 }
      },
      unlinkSync() {
        unitUnlinks += 1
      },
    }
    assert.deepEqual(
      safeRemoveDeadUnixSocket(sockPath, { fsImpl: unitFsMismatch, expectedUid: currentUid, expectedIno: 1001 }),
      { removed: false, reason: 'inode_changed' }
    )
    assert.equal(unitUnlinks, 0)

    assert.deepEqual(
      safeRemoveDeadUnixSocket(sockPath, { fsImpl: unitFsMismatch, expectedUid: currentUid, expectedIno: 2002 }),
      { removed: true }
    )
    assert.equal(unitUnlinks, 1)

    const unitFsMissing = {
      lstatSync() {
        throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
      },
      unlinkSync() {
        unitUnlinks += 1
      },
    }
    assert.deepEqual(
      safeRemoveDeadUnixSocket(sockPath, { fsImpl: unitFsMissing, expectedUid: currentUid, expectedIno: 1001 }),
      { removed: false, reason: 'missing' }
    )
    assert.equal(unitUnlinks, 1)

    // Full broker TOCTOU integration: socket is replaced by brokerA between lstatSync and probeEndpoint result
    const records = []
    const brokerA = createCompanionBroker({
      hostId: 'dsh:A-live',
      hostKind: 'dsh',
      socketPath: sockPath,
      configPath: path.join(dir, 'cfg-a.json'),
      failoverMinMs: 120,
      failoverMaxMs: 220,
      companionFactory: makeFakeCompanionRecorder('dsh-a', records),
    })

    let brokerAStarted = false
    let injectedInitialStaleStat = false
    let unlinkCalls = 0
    let connectCalls = 0

    const wrappedFs = Object.create(fs)
    wrappedFs.lstatSync = (targetPath, ...rest) => {
      if (targetPath === sockPath && !brokerAStarted && !injectedInitialStaleStat) {
        injectedInitialStaleStat = true
        return { isSymbolicLink: () => false, isSocket: () => true, uid: currentUid, ino: -1 }
      }
      return fs.lstatSync(targetPath, ...rest)
    }
    wrappedFs.unlinkSync = (targetPath) => {
      if (targetPath === sockPath) unlinkCalls += 1
      return fs.unlinkSync(targetPath)
    }

    const wrappedNet = Object.create(net)
    wrappedNet.connect = (...args) => {
      connectCalls += 1
      if (connectCalls === 1) {
        const fakeSock = new EventEmitter()
        fakeSock.destroy = () => {}
        process.nextTick(() => {
          fakeSock.emit('error', Object.assign(new Error('ECONNREFUSED'), { code: 'ECONNREFUSED' }))
        })
        return fakeSock
      }
      if (connectCalls === 2) {
        const probeSock = new EventEmitter()
        probeSock.destroy = () => {}
        void brokerA.start().then(() => {
          brokerAStarted = true
          probeSock.emit('error', Object.assign(new Error('ECONNREFUSED'), { code: 'ECONNREFUSED' }))
        })
        return probeSock
      }
      return net.connect(...args)
    }

    const brokerB = createCompanionBroker({
      hostId: 'orca:B-challenger',
      hostKind: 'orca',
      socketPath: sockPath,
      configPath: path.join(dir, 'cfg-b.json'),
      failoverMinMs: 120,
      failoverMaxMs: 220,
      fsImpl: wrappedFs,
      netImpl: wrappedNet,
      companionFactory: makeFakeCompanionRecorder('orca-b', records),
    })

    try {
      await brokerB.start()
      await waitFor(() => brokerA.getSnapshot().hosts.length === 2, 2000)

      assert.equal(unlinkCalls, 0, 'must not unlink live socket whose inode replaced the stale socket')
      assert.equal(brokerA.getRole(), 'leader')
      assert.equal(brokerB.getRole(), 'follower')
      assert.equal(fs.existsSync(sockPath), true)
    } finally {
      await brokerB.dispose()
      await brokerA.dispose()
    }
  } finally {
    try { if (fs.existsSync(sockPath)) fs.unlinkSync(sockPath) } catch {}
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('QA-S1: broker dispose falls back to companion.stop() when companion.dispose is absent', async () => {
  let alive = false
  let stops = 0
  const stopOnlyCompanion = {
    get nativeSupported() { return true },
    get fallbackReason() { return null },
    get alive() { return alive },
    start() { alive = true; return true },
    async stop() { stops += 1; alive = false },
    sendConfig() { return true },
    sendAgent() { return true },
  }

  const broker = createCompanionBroker({
    hostId: 'orca:stop-only',
    hostKind: 'orca',
    transport: 'memory',
    persistConfig: false,
    companion: stopOnlyCompanion,
  })

  await broker.start()
  assert.equal(broker.getRole(), 'leader')
  assert.equal(stopOnlyCompanion.alive, true)

  await broker.dispose()
  assert.equal(stops, 1)
  assert.equal(stopOnlyCompanion.alive, false)
  assert.equal(broker.getRole(), 'disposed')
})
