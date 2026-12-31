import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { test } from 'node:test'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function createRng(values) {
  let i = 0
  return () => {
    const v = values[i % values.length]
    i += 1
    return v
  }
}

function createFakeContext() {
  return {
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    scale() {},
    clearRect() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    closePath() {},
    arc() {},
    ellipse() {},
    rect() {},
    fill() {},
    stroke() {},
    fillRect() {},
    clip() {},
    createLinearGradient() { return { addColorStop() {} } },
    createRadialGradient() { return { addColorStop() {} } },
    transform() {},
    getTransform() { return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } },
  }
}

function createFakeCanvas() {
  const ctx = createFakeContext()
  return {
    width: 300,
    height: 300,
    hidden: false,
    style: {},
    getContext() { return ctx },
  }
}

function loadStageSandbox(extra = {}) {
  const sandbox = {
    globalThis: null,
    window: null,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    __CAT_STAGE_NO_AUTO_MOUNT: true,
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    ...extra,
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  for (const file of ['cat.js', 'yarn.js', 'roam.js', 'desktop.js']) {
    vm.runInContext(
      fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', file), 'utf8'),
      sandbox,
      { filename: file }
    )
  }
  return sandbox
}

test('wubai on-duty CatRoam contract: 35% runChance, <=230 step, 8-16s pause actions, 36s sleep delay', () => {
  const sandbox = loadStageSandbox()
  const wbRoam = sandbox.CatRig.getBehavior('wubai').roam
  const allowedActions = new Set(['roll', 'stretch', 'look', 'sit', 'lieDown'])

  let runs = 0
  const samples = 200
  for (let i = 0; i < samples; i += 1) {
    const r0 = i / samples
    const roam = sandbox.CatRoam.create({ profile: wbRoam, rng: createRng([r0, 0.25, 0.8]) })
    roam.reset(640, 400)
    const out = roam.update(0.05, 50, {
      mode: 'work',
      agentState: 'idle',
      dragging: false,
      x: 640,
      y: 400,
      width: 1280,
      height: 800,
      scale: 0.78,
      cat: { pointerMove() {}, trigger() {}, press() {} },
    })
    if (out.isRunning) {
      runs += 1
      assert.equal(out.walkSpeed, 245 * 0.78)
    } else {
      assert.equal(out.walkSpeed, 98 * 0.78)
    }
    const dist = Math.hypot(out.target.x - 640, out.target.y - 400)
    assert.ok(dist <= 230 + 1e-6, `wubai step dist ${dist} exceeded maxStepDist 230`)
  }
  assert.equal(runs, 70, `expected exact 35% runChance (70/200), got ${runs}`)

  const triggers = []
  const fakeCat = { pointerMove() {}, trigger(name) { triggers.push(name) }, press() {} }
  for (let k = 0; k < 5; k += 1) {
    const rAction = k / 5 + 0.05
    const roam = sandbox.CatRoam.create({
      profile: wbRoam,
      rng: createRng([0.5, 0.25, 0.5, 0.5, rAction]),
    })
    roam.reset(640, 400)
    for (let i = 0; i < 120; i += 1) {
      roam.update(0.1, i * 100, {
        mode: 'work',
        agentState: 'idle',
        dragging: false,
        x: roam.target.x,
        y: roam.target.y,
        width: 1280,
        height: 800,
        scale: 0.78,
        cat: fakeCat,
      })
      if (roam.state === 'pause') break
    }
    assert.equal(roam.state, 'pause')
    assert.ok(allowedActions.has(roam.pauseAction), `unexpected wubai pauseAction: ${roam.pauseAction}`)
    assert.ok(roam.pauseDuration >= 8 && roam.pauseDuration <= 16, `pauseDuration=${roam.pauseDuration}`)
  }

  // Verify sleepAfterSec === 36 (stays awake past 25s, sleeps after 36s for 90..160s at 10 FPS)
  const sleepRoam = sandbox.CatRoam.create({
    profile: wbRoam,
    rng: createRng([0.5, 0.25, 0.5, 0.5, 0.4]),
  })
  sleepRoam.reset(640, 400)
  for (let i = 0; i < 250; i += 1) {
    sleepRoam.update(0.1, i * 100, {
      mode: 'work',
      agentState: 'idle',
      dragging: false,
      x: sleepRoam.target.x,
      y: sleepRoam.target.y,
      width: 1280,
      height: 800,
      scale: 0.78,
      cat: fakeCat,
    })
  }
  assert.notEqual(sleepRoam.state, 'sleep', 'wubai must remain awake at 25s (sleepAfterSec=36)')

  for (let i = 250; i < 420; i += 1) {
    sleepRoam.update(0.1, i * 100, {
      mode: 'work',
      agentState: 'idle',
      dragging: false,
      x: sleepRoam.target.x,
      y: sleepRoam.target.y,
      width: 1280,
      height: 800,
      scale: 0.78,
      cat: fakeCat,
    })
    if (sleepRoam.state === 'sleep') break
  }
  assert.equal(sleepRoam.state, 'sleep', 'wubai must sleep after 36s idle')
  assert.ok(sleepRoam.sleepDuration >= 90 && sleepRoam.sleepDuration <= 160, `sleepDuration=${sleepRoam.sleepDuration}`)
  // Sleep runs at 20 FPS during the initial 2.3s lieDown transition, then settles to 10 FPS.
  for (let i = 0; i < 30; i += 1) {
    sleepRoam.update(0.1, 45000 + i * 100, {
      mode: 'work',
      agentState: 'idle',
      dragging: false,
      x: sleepRoam.target.x,
      y: sleepRoam.target.y,
      width: 1280,
      height: 800,
      scale: 0.78,
      cat: fakeCat,
    })
  }
  assert.equal(sleepRoam.desiredFps, 10)
})

test('wubai play-mode contract: walkOnly=false allows running, stamina depletes to bellyPant, ignores scroll/pet in rest, and exits on coat switch', () => {
  const sandbox = loadStageSandbox()
  sandbox.CatRig.draw = () => {}
  const engine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(),
    ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    playPacerOptions: { rng: createRng([0.0, 0.0, 0.0, 0.0]) }, // stamina=4.0s, rest=4.0s
  })

  try {
    engine.setConfig({ mode: 'play', coat: 'wubai', scale: 0.78 })
    assert.equal(sandbox.CatController.TUNE.runOn, 185, 'wubai play mode must keep walkOnly=false (runOn=185)')

    let sawRun = false
    let sawRest = false
    let sawBellyPant = false
    let sawSleepOrLie = false
    let sawWake = false
    let sawChasingAfterRest = false

    for (let i = 0; i < 360; i += 1) {
      const tx = Math.floor(i / 20) % 2 === 0 ? 1180 : 100
      engine.input(tx, 400, 'wubai', 0.78)
      const st = engine.stepTestFrame(50)
      if (st.poseState === 'run') sawRun = true
      if (st.playPacerState.state === 'resting') {
        sawRest = true
        if (st.poseState === 'bellyPant') sawBellyPant = true
        if (st.poseState === 'sleep' || st.poseState === 'lieDown') sawSleepOrLie = true
      }
      if (sawRest && st.playPacerState.state === 'waking') sawWake = true
      if (sawWake && st.playPacerState.state === 'chasing') {
        sawChasingAfterRest = true
        break
      }
    }
    assert.equal(sawRun, true, 'wubai must be able to run during play chase')
    assert.equal(sawRest, true, 'wubai must fatigue into resting state')
    assert.equal(sawBellyPant, true, 'wubai must rest in bellyPant')
    assert.equal(sawSleepOrLie, false, 'wubai must never cut to sleep/lieDown during fatigue rest')
    assert.equal(sawWake, true, 'wubai must wake after bellyPant rest')
    assert.equal(sawChasingAfterRest, true, 'wubai must resume chasing after waking')

    // Scroll and petCat must be ignored while resting in bellyPant
    engine.setConfig({ mode: 'paused' })
    engine.setConfig({ mode: 'play', coat: 'wubai', scale: 0.78 })
    for (let i = 0; i < 260; i += 1) {
      engine.input(Math.floor(i / 20) % 2 === 0 ? 1180 : 100, 400, 'wubai', 0.78)
      const st = engine.stepTestFrame(50)
      if (st.playPacerState.state === 'resting' && st.poseState === 'bellyPant') break
    }
    assert.equal(engine.getTestState().playPacerState.state, 'resting')
    assert.equal(engine.getTestState().poseState, 'bellyPant')
    engine.input(600, 400, 'wubai', 0.78, 'scroll', 0, 120)
    engine.petCat()
    const afterIgnored = engine.stepTestFrame(50)
    assert.equal(afterIgnored.poseState, 'bellyPant', 'scroll/petCat during bellyPant rest must be ignored')

    // Switching coat away from wubai immediately exits bellyPant
    engine.setConfig({ coat: 'black' })
    const afterSwitch = engine.stepTestFrame(50)
    assert.notEqual(afterSwitch.poseState, 'bellyPant', 'switching coat during bellyPant must exit bellyPant')
  } finally {
    engine.stopCat()
  }
})

test('yuanbao fatigue regression: triggers bellyPant with tongue/roll/inflate and never emits sleep or Zzz', () => {
  const sandbox = loadStageSandbox()
  const restPoses = []
  let isResting = false
  const origDraw = sandbox.CatRig.draw
  sandbox.CatRig.draw = (_ctx, pose) => {
    if (isResting) restPoses.push(JSON.parse(JSON.stringify(pose)))
  }

  const engine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(),
    ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    playPacerOptions: { rng: () => 1.0 }, // max rest=6.0s (> sleepAfter 2.2s)
  })

  try {
    engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
    let sawRest = false
    let restFrames = 0
    for (let i = 0; i < 360; i += 1) {
      engine.input(Math.floor(i / 20) % 2 === 0 ? 1180 : 100, 400, 'yuanbao', 0.78)
      const st = engine.stepTestFrame(50)
      isResting = st.playPacerState.state === 'resting'
      if (isResting) {
        sawRest = true
        restFrames += 1
        assert.equal(st.poseState, 'bellyPant', `yuanbao rest frame ${restFrames} must stay bellyPant, got ${st.poseState}`)
        assert.notEqual(st.poseState, 'sleep')
        assert.notEqual(st.poseState, 'lieDown')
      } else if (sawRest) {
        break
      }
    }
    assert.equal(sawRest, true, 'yuanbao must enter fatigue rest')
    assert.ok(restFrames >= 90, `expected >= 4.5s of rest frames at 50ms, got ${restFrames}`)
    assert.ok(restPoses.length > 0, 'expected captured poses during rest')
    for (const pose of restPoses) {
      assert.equal(pose.fx.zzz, 0, 'yuanbao bellyPant rest must never emit Zzz')
    }
    // After the 0.38s blend-in completes (skip first 14 frames and exclude trailing wake transition frame), gentle belly-pant pose holds.
    const settledRestPoses = restPoses.slice(14, -1)
    assert.ok(settledRestPoses.length >= 70, `expected >= 70 settled bellyPant poses, got ${settledRestPoses.length}`)
    for (const pose of settledRestPoses) {
      assert.ok(pose.mouth.tongue >= 0.23 && pose.mouth.tongue <= 0.37, `expected gentle panting tongue in [0.23, 0.37], got ${pose.mouth.tongue}`)
      assert.ok(pose.root.roll > 2.0, `expected belly-up roll > 2.0, got ${pose.root.roll}`)
      assert.ok(pose.chest.inflate >= 0.24 && pose.chest.inflate <= 3.0, `expected gentle chest inflate in [0.24, 3.0], got ${pose.chest.inflate}`)
    }

    // Paw-tap click mid-rest must flop back to bellyPant (not lieDown/sleep) with zero Zzz
    engine.setConfig({ mode: 'paused' })
    engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
    isResting = false
    for (let i = 0; i < 360; i += 1) {
      engine.input(Math.floor(i / 20) % 2 === 0 ? 1180 : 100, 400, 'yuanbao', 0.78)
      const st = engine.stepTestFrame(50)
      if (st.playPacerState.state === 'resting') break
    }
    assert.equal(engine.getTestState().playPacerState.state, 'resting')
    engine.input(1180, 400, 'yuanbao', 0.78, 'left')
    let returnedToBelly = false
    restPoses.length = 0
    isResting = true
    for (let i = 0; i < 24; i += 1) {
      const st = engine.stepTestFrame(50)
      if (st.playPacerState.state !== 'resting') break
      assert.notEqual(st.poseState, 'sleep')
      assert.notEqual(st.poseState, 'lieDown')
      if (i >= 10 && st.poseState === 'bellyPant') returnedToBelly = true
    }
    assert.equal(returnedToBelly, true, 'after mid-rest paw tap, yuanbao must flop back to bellyPant')
    assert.ok(restPoses.every((p) => p.fx.zzz === 0), 'mid-rest paw tap recovery must emit zero Zzz')
  } finally {
    isResting = false
    sandbox.CatRig.draw = origDraw
    engine.stopCat()
  }
})

test('CatExpressions: 6 presets with mirrored ear offsets, non-mutating apply, no floating eyebrows', () => {
  const sandbox = loadStageSandbox()
  const { CatExpressions, CatRig, CatPose } = sandbox
  const expectedNames = ['squint', 'grumpy', 'wide', 'happy', 'pant', 'blank']

  assert.ok(CatExpressions && CatRig.expressions)
  assert.equal(CatExpressions, CatRig.expressions)
  assert.deepEqual(Object.keys(CatExpressions.presets).sort(), [...expectedNames].sort())

  for (const name of expectedNames) {
    const base = CatPose.make({ earL: { pitch: 0.1, splay: 0.05, roll: 0.02, yaw: 0.01 }, earR: { pitch: 0.1, splay: 0.05, roll: -0.02, yaw: -0.01 } })
    const snapshot = JSON.stringify(base)
    const applied = CatExpressions.apply(base, name, 1)
    assert.equal(JSON.stringify(base), snapshot, `apply(${name}) must not mutate input pose`)

    const preset = CatExpressions.presets[name]
    assert.ok(Math.abs(applied.earL.pitch - (base.earL.pitch + preset.earL.pitch)) < 1e-9)
    assert.ok(Math.abs(applied.earR.pitch - (base.earR.pitch + preset.earR.pitch)) < 1e-9)
    assert.ok(Math.abs(preset.earL.roll + preset.earR.roll) < 1e-9, `${name} ear roll must be mirrored`)
    assert.ok(Math.abs(preset.earL.yaw + preset.earR.yaw) < 1e-9, `${name} ear yaw must be mirrored`)
    assert.ok(Math.abs(applied.earL.roll + applied.earR.roll) < 1e-9)
    assert.ok(Math.abs(applied.earL.yaw + applied.earR.yaw) < 1e-9)

    // Weight clamping [0, 1]
    assert.deepEqual(CatExpressions.apply(base, name, -0.5), base)
    assert.deepEqual(CatExpressions.apply(base, name, 2.5), applied)
  }

  // Render all 6 expressions on wubai and yuanbao without errors
  const ctx = createFakeContext()
  for (const coat of ['wubai', 'yuanbao']) {
    for (const name of expectedNames) {
      const pose = CatExpressions.apply(CatPose.rest(), name, 1)
      assert.doesNotThrow(() => CatRig.draw(ctx, pose, { coat, x: 150, y: 150, scale: 1 }))
    }
  }

  // Static invariant: no floating eyebrow paths; brow only modulates eyelid cant inside paintEyes()
  const catSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', 'cat.js'), 'utf8')
  const fxFnMatch = /function drawExpressionFx[\s\S]*?\n\}/.exec(catSrc)
  assert.ok(fxFnMatch, 'missing drawExpressionFx in cat.js')
  assert.equal(/eyebrow|\bbrow\b/i.test(fxFnMatch[0]), false, 'drawExpressionFx must never draw floating eyebrows')
  assert.match(fxFnMatch[0], /fx\.steam/)
  assert.match(fxFnMatch[0], /fx\.sweat/)
  assert.match(fxFnMatch[0], /fx\.question/)

  const eyesFnMatch = /function paintEyes[\s\S]*?\n\}/.exec(catSrc)
  assert.ok(eyesFnMatch, 'missing paintEyes in cat.js')
  assert.match(eyesFnMatch[0], /if \(squint \|\| brow\)/, 'brow must modulate the eyelid contour inside paintEyes')
})

test('ExpressionController and CatStageEngine runtime: protected clips never conflict, agent mappings work, and wubai triggers micro-expressions faster', () => {
  const sandbox = loadStageSandbox()
  const ctrl = sandbox.CatRoam.ExpressionController.create({ rng: () => 0.5 })

  // Non-profiled coats always return null
  for (const coat of ['black', 'orange', 'dog', 'pug', 'dachshund', 'hamster', 'rabbit']) {
    assert.equal(ctrl.step(5, coat, 'idle', 'idle'), null, `expected null expression for ${coat}`)
  }

  // Protected clips always clear and return null even with active agent states
  for (const clip of ['sleep', 'lieDown', 'wake', 'spinFall', 'dangling', 'bellyPant']) {
    ctrl.reset('wubai')
    assert.ok(ctrl.step(0.5, 'wubai', 'idle', 'thinking') !== null)
    assert.equal(ctrl.step(0.1, 'wubai', clip, 'waiting_approval'), null, `protected clip ${clip} must suppress expression`)
  }

  // Agent state mapping + purr360 + smooth fade-out (to null) before fading in a new expression
  ctrl.reset('wubai')
  assert.equal(ctrl.step(0.4, 'wubai', 'idle', 'thinking')?.name, 'squint')
  const switching = ctrl.step(0.1, 'wubai', 'idle', 'tool_running')
  assert.equal(switching?.name, 'squint', 'must fade out previous expression before switching')
  assert.ok(switching.weight < 1)
  assert.equal(ctrl.step(0.2, 'wubai', 'idle', 'tool_running'), null, 'fades completely to null before switching')
  assert.equal(ctrl.step(0.2, 'wubai', 'idle', 'tool_running')?.name, 'wide')
  ctrl.reset('wubai')
  assert.equal(ctrl.step(0.4, 'wubai', 'idle', 'waiting_approval')?.name, 'grumpy')
  ctrl.reset('wubai')
  assert.equal(ctrl.step(0.4, 'wubai', 'idle', 'completed')?.name, 'happy')
  ctrl.reset('wubai')
  assert.equal(ctrl.step(0.4, 'wubai', 'purr360', 'idle')?.name, 'happy')

  // Frequency check with deterministic rng=0.5: wubai (~4.25s) < cola (~12s) < yuanbao (~13.5s)
  function timeToFirstExpression(coat) {
    const c = sandbox.CatRoam.ExpressionController.create({ rng: () => 0.5 })
    for (let i = 1; i <= 400; i += 1) {
      if (c.step(0.1, coat, 'idle', 'idle')) return Number((i * 0.1).toFixed(2))
    }
    return Infinity
  }
  const tWubai = timeToFirstExpression('wubai')
  const tCola = timeToFirstExpression('cola')
  const tYuanbao = timeToFirstExpression('yuanbao')
  assert.ok(tWubai < tCola && tCola < tYuanbao, `expected wubai (${tWubai}s) < cola (${tCola}s) < yuanbao (${tYuanbao}s)`)

  // Never repeats consecutive spontaneous expression names & stays within wubai pool
  const wubaiPool = new Set(['squint', 'grumpy', 'wide', 'happy', 'blank'])
  let idx = 0
  const seqRng = () => [0.0, 0.0, 0.0, 0.25, 0.5, 0.75, 0.99][idx++ % 7]
  const seqCtrl = sandbox.CatRoam.ExpressionController.create({ rng: seqRng })
  const seen = []
  let activePrev = null
  for (let i = 0; i < 600; i += 1) {
    const out = seqCtrl.step(0.2, 'wubai', 'idle', 'idle')
    const name = out?.name ?? null
    if (name && name !== activePrev) {
      assert.ok(wubaiPool.has(name), `unexpected wubai expression: ${name}`)
      if (seen.length > 0) assert.notEqual(name, seen.at(-1), 'consecutive spontaneous expressions must not repeat')
      seen.push(name)
    }
    activePrev = name
  }
  assert.ok(seen.length >= 4, `expected multiple spontaneous wubai micro-expressions, saw ${seen.length}`)

  // CatStageEngine runtime integration
  sandbox.CatRig.draw = () => {}
  const engine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(),
    ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    expressionOptions: { rng: () => 0.5 },
    playPacerOptions: { rng: () => 0.0 },
  })
  try {
    engine.setConfig({ mode: 'work', coat: 'wubai', scale: 0.78 })
    engine.setAgentState({ state: 'thinking', seq: 1 })
    for (let i = 0; i < 6; i += 1) engine.stepTestFrame(100)
    assert.equal(engine.getTestState().expression?.name, 'squint')

    engine.setAgentState({ state: 'waiting_approval', seq: 2 })
    for (let i = 0; i < 10; i += 1) engine.stepTestFrame(100)
    assert.equal(engine.getTestState().expression?.name, 'grumpy')

    engine.setAgentState({ state: 'completed', seq: 3 })
    for (let i = 0; i < 10; i += 1) engine.stepTestFrame(100)
    assert.equal(engine.getTestState().expression?.name, 'happy')

    // Dragging (dangling) clears expression
    const stNow = engine.getTestState()
    engine.beginCatDrag(stNow.catX, stNow.catY - 20)
    assert.equal(engine.stepTestFrame(50).expression, null)
    engine.endCatDrag(stNow.catX, stNow.catY - 20)

    // Switching work -> play resets expression immediately
    engine.setConfig({ mode: 'play', coat: 'wubai', scale: 0.78 })
    assert.equal(engine.getTestState().expression, null)

    // BellyPant rest clears expression
    let hitRest = false
    for (let i = 0; i < 360; i += 1) {
      engine.input(Math.floor(i / 20) % 2 === 0 ? 1180 : 100, 400, 'wubai', 0.78)
      const st = engine.stepTestFrame(50)
      if (st.playPacerState.state === 'resting' && st.poseState === 'bellyPant') {
        hitRest = true
        assert.equal(st.expression, null, 'bellyPant must suppress expression')
        break
      }
    }
    assert.equal(hitRest, true)
  } finally {
    engine.stopCat()
  }
})

test('bellyPant cadence (1.15 Hz) and gentle breathing amplitude ceilings across all 5 cats', () => {
  const sandbox = loadStageSandbox()
  const { CatClips, CatRig } = sandbox
  assert.ok(Math.abs(CatClips.clips.bellyPant.duration - 1 / 1.15) < 1e-9)

  const ctx = createFakeContext()
  for (const coat of ['black', 'orange', 'cola', 'yuanbao', 'wubai']) {
    CatRig.syncCoat(coat)
    const isChunky = coat === 'yuanbao' || coat === 'wubai'
    for (let i = 0; i < 48; i += 1) {
      const t = i / 48
      const pose = CatClips.clips.bellyPant.pose(t, -Math.PI / 4)
      if (isChunky) {
        assert.ok(pose.chest.inflate > 0 && pose.chest.inflate <= 2.96, `${coat} inflate=${pose.chest.inflate}`)
      } else {
        assert.equal(pose.chest.inflate, 0)
      }
      assert.ok(Math.abs(pose.root.squash - 1) <= 0.019, `squash=${pose.root.squash}`)
      assert.ok(Math.abs(pose.pelvis.y - 25) <= 0.26, `pelvis.y=${pose.pelvis.y}`)
      assert.ok(Math.abs(pose.chest.y - 24) <= 0.76, `chest.y=${pose.chest.y}`)
      assert.ok(Math.abs(pose.head.pitch - 1.18) <= 0.009, `head.pitch=${pose.head.pitch}`)
      assert.ok(Math.abs(pose.legFL.y + 5.5) <= 0.66, `legFL.y=${pose.legFL.y}`)
      assert.ok(Math.abs(pose.legFR.y + 5.5) <= 0.66, `legFR.y=${pose.legFR.y}`)
      assert.ok(pose.mouth.open >= 0.149 && pose.mouth.open <= 0.251, `mouth.open=${pose.mouth.open}`)
      assert.ok(pose.mouth.tongue >= 0.239 && pose.mouth.tongue <= 0.361, `mouth.tongue=${pose.mouth.tongue}`)
      assert.equal(pose.fx.zzz, 0)
      assert.equal(pose.fx.steam, 0)
      assert.equal(pose.fx.sweat, 0)
      assert.doesNotThrow(() => CatRig.draw(ctx, pose, { coat, x: 150, y: 150, scale: 1 }))
    }
  }
})

test('StaminaPool 4 laws: rate hierarchy, fast idle/sleep recovery prevents false fatigue, role multipliers, and non-cat held lieDown vs cat bellyPant', () => {
  const sandbox = loadStageSandbox()
  const { StaminaPool } = sandbox.CatRoam
  const { CatRig } = sandbox

  // 1. Rate hierarchy: run (-12) > action (-3.5) > walk (-2.8); sleep/rest (+22) > idle (+16)
  const basePool = StaminaPool.create({ drainScale: 1.0, recoverScale: 1.0 })
  assert.equal(basePool.classifyRate('run'), -12.0)
  assert.equal(basePool.classifyRate('roll'), -3.5)
  assert.equal(basePool.classifyRate('pawLeft'), -3.5)
  assert.equal(basePool.classifyRate('idle', { heldYarn: true }), -3.5)
  assert.equal(basePool.classifyRate('walk'), -2.8)
  assert.equal(basePool.classifyRate('idle'), 16.0)
  assert.equal(basePool.classifyRate('sit'), 16.0)
  assert.equal(basePool.classifyRate('sleep'), 22.0)
  assert.equal(basePool.classifyRate('idle', { isResting: true }), 22.0)
  assert.equal(basePool.classifyRate('run', { dragging: true }), 0)

  // 2. Role multipliers exhaust & recover timing
  function measureExhaustSec(coat, pose) {
    const p = StaminaPool.create(CatRig.getStaminaConfig(coat))
    let t = 0
    for (let i = 0; i < 600; i += 1) {
      t += 0.1
      p.step(0.1, pose)
      if (p.stamina <= 0) return Number(t.toFixed(2))
    }
    return Infinity
  }
  function measureRestSec(coat) {
    const p = StaminaPool.create(CatRig.getStaminaConfig(coat))
    p.reset(0)
    let t = 0
    for (let i = 0; i < 200; i += 1) {
      t += 0.05
      p.step(0.05, 'idle', { isResting: true })
      if (p.isReadyToWake(t)) return Number(t.toFixed(2))
    }
    return Infinity
  }
  const ybWalk = measureExhaustSec('yuanbao', 'walk')
  const ybRun = measureExhaustSec('yuanbao', 'run')
  const wbWalk = measureExhaustSec('wubai', 'walk')
  const wbRun = measureExhaustSec('wubai', 'run')
  const otRun = measureExhaustSec('cola', 'run')
  const otWalk = measureExhaustSec('cola', 'walk')
  assert.ok(ybWalk >= 7.8 && ybWalk <= 8.2, `ybWalk=${ybWalk}`)
  assert.ok(ybRun >= 1.7 && ybRun <= 2.1, `ybRun=${ybRun}`)
  assert.ok(wbWalk >= 13.5 && wbWalk <= 14.0, `wbWalk=${wbWalk}`)
  assert.ok(wbRun >= 3.1 && wbRun <= 3.4, `wbRun=${wbRun}`)
  assert.ok(otRun >= 8.2 && otRun <= 8.6, `otRun=${otRun}`)
  assert.ok(otWalk >= 35.5 && otWalk <= 36.2, `otWalk=${otWalk}`)
  assert.ok(ybRun < wbRun && wbRun < otRun)
  assert.ok(ybWalk < wbWalk && wbWalk < otWalk)

  const ybRest = measureRestSec('yuanbao')
  const wbRest = measureRestSec('wubai')
  const otRest = measureRestSec('cola')
  assert.ok(ybRest >= 4.7 && ybRest <= 5.2, `ybRest=${ybRest}`)
  assert.ok(wbRest >= 4.0 && wbRest <= 4.5, `wbRest=${wbRest}`)
  assert.ok(otRest >= 3.3 && otRest <= 3.8, `otRest=${otRest}`)
  assert.ok(ybRest > wbRest && wbRest > otRest)

  // 3. Alternating short walk + brief idle recovers to full and never falsely exhausts
  const wPacer = sandbox.PlayPacer.create({ profile: CatRig.getBehavior('yuanbao').play, stamina: CatRig.getStaminaConfig('yuanbao') })
  wPacer.reset(200, 200)
  for (let cycle = 0; cycle < 10; cycle += 1) {
    for (let i = 0; i < 20; i += 1) {
      const r = wPacer.step(0.1, { poseState: 'walk' })
      assert.equal(r.isExhausted, false)
    }
    for (let i = 0; i < 25; i += 1) {
      const r = wPacer.step(0.1, { poseState: 'idle' })
      assert.equal(r.isExhausted, false)
    }
    assert.equal(wPacer.stamina, 100)
  }

  // 4. Non-cat (dog) play exhaustion triggers held lieDown (no sleep/Zzz); cat (cola) triggers bellyPant
  const restPoses = []
  let capturing = false
  sandbox.CatRig.draw = (_ctx, pose) => {
    if (capturing) restPoses.push(JSON.parse(JSON.stringify(pose)))
  }
  const engine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(),
    ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
  })
  try {
    engine.setConfig({ mode: 'play', coat: 'dog', scale: 0.78 })
    let dogRested = false
    let dogWoke = false
    for (let i = 0; i < 420; i += 1) {
      // Flip every 8 frames (0.4s): fast enough to sustain sprint, slower than the 0.22s shake dizzy threshold.
      engine.input(Math.floor(i / 8) % 2 === 0 ? 1180 : 100, 400, 'dog', 0.78)
      const st = engine.stepTestFrame(50)
      capturing = st.playPacerState.state === 'resting'
      if (capturing) {
        dogRested = true
        assert.notEqual(st.poseState, 'sleep', 'dog fatigue rest must not slip into sleep')
        assert.notEqual(st.poseState, 'bellyPant', 'dog must rest in held lieDown')
        if (restPoses.length > 8) assert.equal(st.poseState, 'lieDown')
      } else if (dogRested) {
        dogWoke = true
        break
      }
    }
    assert.equal(dogRested, true, 'dog must exhaust after sustained sprint')
    assert.equal(dogWoke, true, 'dog must recover and wake')
    assert.ok(restPoses.every((p) => p.fx.zzz === 0), 'dog held lieDown must emit zero Zzz')

    capturing = false
    engine.setConfig({ mode: 'paused' })
    engine.setConfig({ mode: 'play', coat: 'cola', scale: 0.78 })
    let colaBelly = false
    for (let i = 0; i < 320; i += 1) {
      engine.input(Math.floor(i / 8) % 2 === 0 ? 1180 : 100, 400, 'cola', 0.78)
      const st = engine.stepTestFrame(50)
      if (st.playPacerState.state === 'resting' && st.poseState === 'bellyPant') {
        colaBelly = true
        break
      }
    }
    assert.equal(colaBelly, true, 'regular cat (cola) must trigger bellyPant on play sprint exhaustion')
  } finally {
    engine.stopCat()
  }
})

test('Work Mode stamina exhaustion triggers bellyPant without sleep/Zzz and is immediately preempted by Agent states and drag', () => {
  const sandbox = loadStageSandbox()
  sandbox.CatRig.draw = () => {}

  // Force run waypoints (rng=0.0 < runChance) in Work Mode; lower starting pool max via public roam.setStaminaConfig
  // only to exhaust inside one 0.6s sprint (since yuanbao pauses 14s to nap after each single sprint).
  const engine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(),
    ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    roamOptions: { rng: () => 0.0 },
  })
  try {
    engine.setConfig({ mode: 'work', coat: 'yuanbao', scale: 0.78 })
    engine.roam.setStaminaConfig({ ...sandbox.CatRig.getStaminaConfig('yuanbao'), max: 25 }, true)
    engine.setAgentState({ state: 'idle', seq: 0 })

    let sawExhausted = false
    let sawBelly = false
    for (let i = 0; i < 120; i += 1) {
      const st = engine.stepTestFrame(50)
      if (st.roamState === 'exhausted') {
        sawExhausted = true
        assert.notEqual(st.poseState, 'sleep', 'work-mode exhaustion must never enter sleep')
        if (st.poseState === 'bellyPant') {
          sawBelly = true
          break
        }
      }
    }
    assert.equal(sawExhausted, true, 'yuanbao work-mode roam run must exhaust into roamState=exhausted')
    assert.equal(sawBelly, true, 'yuanbao work-mode exhaustion must show bellyPant')

    // High-priority Agent state (thinking) immediately preempts exhaustion
    engine.setAgentState({ state: 'thinking', seq: 1 })
    const afterThink = engine.stepTestFrame(50)
    assert.equal(afterThink.effectiveState, 'thinking')
    assert.notEqual(afterThink.roamState, 'exhausted')
    assert.equal(afterThink.poseState, 'loading')

    // Verify tool_running / waiting_approval / error / drag also preempt cleanly
    for (const [agState, expectedPoseCheck] of [
      ['tool_running', (s) => s.hasToolYarn === true],
      ['waiting_approval', (s) => s.effectiveState === 'waiting_approval' && s.poseState !== 'bellyPant'],
      ['error', (s) => s.poseState === 'spinFall'],
    ]) {
      engine.setConfig({ mode: 'paused' })
      engine.setConfig({ mode: 'work', coat: 'wubai', scale: 0.78 })
      // Use max: 12 and center reset so one sprint or roll pause hits exhaustion cleanly.
      engine.roam.setStaminaConfig({ ...sandbox.CatRig.getStaminaConfig('wubai'), max: 12 }, true)
      engine.beginCatDrag(640, 400)
      engine.endCatDrag(640, 400)
      engine.setAgentState({ state: 'idle', seq: 0 })
      for (let i = 0; i < 120; i += 1) {
        const st = engine.stepTestFrame(50)
        if (st.roamState === 'exhausted' && st.poseState === 'bellyPant') break
      }
      assert.equal(engine.getTestState().roamState, 'exhausted', `wubai must exhaust before ${agState} preemption check`)
      engine.setAgentState({ state: agState, seq: 9 })
      const after = engine.stepTestFrame(50)
      assert.notEqual(after.roamState, 'exhausted')
      assert.equal(expectedPoseCheck(after), true, `${agState} did not preempt exhaustion properly: ${JSON.stringify({ pose: after.poseState, toolYarn: after.hasToolYarn })}`)
    }

    // Drag immediately preempts work-mode exhaustion
    engine.setConfig({ mode: 'paused' })
    engine.setConfig({ mode: 'work', coat: 'yuanbao', scale: 0.78 })
    engine.roam.setStaminaConfig({ ...sandbox.CatRig.getStaminaConfig('yuanbao'), max: 25 }, true)
    engine.setAgentState({ state: 'idle', seq: 0 })
    for (let i = 0; i < 120; i += 1) {
      const st = engine.stepTestFrame(50)
      if (st.roamState === 'exhausted' && st.poseState === 'bellyPant') break
    }
    assert.equal(engine.getTestState().roamState, 'exhausted')
    const cur = engine.getTestState()
    engine.beginCatDrag(cur.catX, cur.catY - 20)
    const dragging = engine.stepTestFrame(50)
    assert.equal(dragging.poseState, 'dangling')
    assert.notEqual(dragging.roamState, 'exhausted')
    engine.endCatDrag(cur.catX, cur.catY - 20)
  } finally {
    engine.stopCat()
  }
})

test('raw-pointer spinFall dizzy recovery works for yuanbao, wubai, and regular coats (shake + circular orbit) and stays blocked during bellyPant rest', () => {
  const sandbox = loadStageSandbox()
  sandbox.CatRig.draw = () => {}

  for (const coat of ['yuanbao', 'wubai', 'cola']) {
    // 1. Rapid horizontal shake (dx = +/-220px every 60ms)
    const engine = sandbox.CatStageEngine.create({
      canvas: createFakeCanvas(),
      ballCanvas: createFakeCanvas(),
      getViewport: () => ({ width: 1280, height: 800 }),
      requestFrame: () => 1,
      cancelFrame: () => {},
      now: () => 0,
    })
    try {
      engine.setConfig({ mode: 'play', coat, scale: 0.78 })
      let hitDizzy = false
      let cutToBelly = false
      for (let i = 0; i < 24; i += 1) {
        const px = i % 2 === 0 ? 420 : 860
        engine.input(px, 400, coat, 0.78)
        const st = engine.stepTestFrame(30)
        engine.stepTestFrame(30)
        if (st.poseState === 'spinFall') {
          hitDizzy = true
          break
        }
      }
      assert.equal(hitDizzy, true, `${coat} horizontal shake must trigger spinFall`)
      // Stay dizzy for ~1.0s without getting interrupted into bellyPant
      for (let i = 0; i < 20; i += 1) {
        engine.input(i % 2 === 0 ? 100 : 1180, 400, coat, 0.78)
        const st = engine.stepTestFrame(50)
        if (st.poseState === 'bellyPant') cutToBelly = true
      }
      assert.equal(cutToBelly, false, `${coat} spinFall must not be interrupted mid-animation into bellyPant`)
    } finally {
      engine.stopCat()
    }

    // 2. Rapid circular orbit (~2.5 revolutions in 900ms, radius 90px)
    const orbitEngine = sandbox.CatStageEngine.create({
      canvas: createFakeCanvas(),
      ballCanvas: createFakeCanvas(),
      getViewport: () => ({ width: 1280, height: 800 }),
      requestFrame: () => 1,
      cancelFrame: () => {},
      now: () => 0,
    })
    try {
      orbitEngine.setConfig({ mode: 'play', coat, scale: 0.78 })
      let hitOrbit = false
      for (let i = 0; i < 36; i += 1) {
        const ang = (i / 12) * Math.PI * 2
        orbitEngine.input(640 + Math.cos(ang) * 90, 400 + Math.sin(ang) * 90, coat, 0.78)
        const st = orbitEngine.stepTestFrame(25)
        if (st.poseState === 'spinFall') {
          hitOrbit = true
          break
        }
      }
      assert.equal(hitOrbit, true, `${coat} circular orbit must trigger spinFall`)
    } finally {
      orbitEngine.stopCat()
    }
  }

  // 3. Shake during bellyPant rest must NOT trigger spinFall
  const restEngine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(),
    ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
  })
  try {
    restEngine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
    for (let i = 0; i < 360; i += 1) {
      restEngine.input(Math.floor(i / 20) % 2 === 0 ? 1180 : 100, 400, 'yuanbao', 0.78)
      const st = restEngine.stepTestFrame(50)
      if (st.playPacerState.state === 'resting' && st.poseState === 'bellyPant') break
    }
    assert.equal(restEngine.getTestState().playPacerState.state, 'resting')
    for (let i = 0; i < 16; i += 1) {
      restEngine.input(i % 2 === 0 ? 300 : 900, 400, 'yuanbao', 0.78)
      const st = restEngine.stepTestFrame(30)
      assert.notEqual(st.poseState, 'spinFall', 'shake during bellyPant rest must not trigger spinFall')
    }
  } finally {
    restEngine.stopCat()
  }
})

test('play-mode real-time laser look-at shifts eyes and subtle head turn toward raw laser dot and yields on sleep/bellyPant/spinFall', () => {
  // Verify amplified eye-tracking constants in Resources/cat.js
  const catSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', 'cat.js'), 'utf8')
  assert.match(catSrc, /eyes\.lookX \* \(squint \? 3\.4 : 3\.0\)/)
  assert.match(catSrc, /eyes\.lookY \* 2\.4/)
  assert.match(catSrc, /cq\(G\.lookX\|\|0,-1,1\)\*\.17,fA\.eyeEl\+cq\(G\.lookY\|\|0,-1,1\)\*\.14/)

  const sandbox = loadStageSandbox()
  for (const coat of ['wubai', 'yuanbao', 'black', 'dog']) {
    let lastDrawPose = null
    sandbox.CatRig.draw = (_ctx, pose) => {
      lastDrawPose = JSON.parse(JSON.stringify(pose))
    }
    const engine = sandbox.CatStageEngine.create({
      canvas: createFakeCanvas(),
      ballCanvas: createFakeCanvas(),
      getViewport: () => ({ width: 1280, height: 800 }),
      requestFrame: () => 1,
      cancelFrame: () => {},
      now: () => 0,
    })
    try {
      engine.setConfig({ mode: 'play', coat, scale: 0.78 })
      function sampleFresh(dx, dy) {
        const e = sandbox.CatStageEngine.create({
          canvas: createFakeCanvas(),
          ballCanvas: createFakeCanvas(),
          getViewport: () => ({ width: 1280, height: 800 }),
          requestFrame: () => 1,
          cancelFrame: () => {},
          now: () => 0,
        })
        try {
          e.setConfig({ mode: 'play', coat, scale: 0.78 })
          const s0 = e.stepTestFrame(16.67)
          const tx = s0.catX + dx
          const ty = s0.catY - 32 + dy
          let st
          for (let i = 0; i < 3; i += 1) {
            e.input(tx, ty, coat, 0.78)
            st = e.stepTestFrame(16.67)
          }
          return { st, pose: lastDrawPose }
        } finally {
          e.stopCat()
        }
      }
      const left = sampleFresh(-320, 0)
      const right = sampleFresh(320, 0)
      const above = sampleFresh(0, -280)
      const below = sampleFresh(0, 280)

      assert.ok(left.pose.eyes.lookX < -0.3 || right.pose.eyes.lookX > 0.3,
        `${coat} horizontal lookX did not track strongly: left=${left.pose.eyes.lookX.toFixed(2)} right=${right.pose.eyes.lookX.toFixed(2)}`)
      assert.ok(right.pose.eyes.lookX > left.pose.eyes.lookX + 0.5,
        `${coat} right lookX (${right.pose.eyes.lookX.toFixed(2)}) must exceed left (${left.pose.eyes.lookX.toFixed(2)})`)
      assert.ok(above.pose.eyes.lookY > 0.35, `${coat} above lookY=${above.pose.eyes.lookY.toFixed(2)}`)
      assert.ok(below.pose.eyes.lookY < -0.35, `${coat} below lookY=${below.pose.eyes.lookY.toFixed(2)}`)
      assert.ok(above.pose.head.pitch < below.pose.head.pitch, `${coat} head.pitch must tilt up when laser is above`)
      assert.notEqual(right.st.lastRenderedPose.head.yaw, left.st.lastRenderedPose.head.yaw,
        `${coat} head.yaw must turn subtly toward laser`)

      // Ensure spinFall resets gaze to 0
      let hitDizzy = false
      for (let i = 0; i < 24; i += 1) {
        engine.input(i % 2 === 0 ? 350 : 950, 400, coat, 0.78)
        const st = engine.stepTestFrame(30)
        engine.stepTestFrame(30)
        if (st.poseState === 'spinFall') {
          hitDizzy = true
          assert.equal(st.gaze.x, 0)
          assert.equal(st.gaze.y, 0)
          break
        }
      }
      assert.equal(hitDizzy, true, `${coat} must suppress gaze during spinFall`)
    } finally {
      engine.stopCat()
    }
  }

  // Ensure sleep and bellyPant also suppress gaze
  sandbox.CatRig.draw = () => {}
  const gEngine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(),
    ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
  })
  try {
    gEngine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
    gEngine.input(200, 100, 'yuanbao', 0.78)
    for (let i = 0; i < 360; i += 1) {
      gEngine.input(Math.floor(i / 20) % 2 === 0 ? 1180 : 100, 400, 'yuanbao', 0.78)
      const st = gEngine.stepTestFrame(50)
      if (st.playPacerState.state === 'resting' && st.poseState === 'bellyPant') {
        assert.equal(st.gaze.x, 0)
        assert.equal(st.gaze.y, 0)
        break
      }
    }
    assert.equal(gEngine.getTestState().poseState, 'bellyPant')

    gEngine.setConfig({ mode: 'paused' })
    gEngine.setConfig({ mode: 'play', coat: 'black', scale: 0.78 })
    let slept = false
    for (let i = 0; i < 200; i += 1) {
      const st = gEngine.stepTestFrame(50)
      if (st.poseState === 'sleep') {
        slept = true
        assert.equal(st.gaze.x, 0)
        assert.equal(st.gaze.y, 0)
        break
      }
    }
    assert.equal(slept, true)
  } finally {
    gEngine.stopCat()
  }
})

test('stage equips three slots, restores stamina once and wakes a resting Wubai with freeze-dried and canned food', () => {
  const sandbox = loadStageSandbox()
  let render
  const realDraw = sandbox.CatRig.draw
  sandbox.CatRig.draw = (_ctx, _pose, options) => { render = options }
  const engine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(), ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }), now: () => 0,
  })
  const equipped = { head: 'santaHat', eyes: 'sunglasses', neck: 'scarf' }
  try {
    engine.setConfig({ mode: 'play', coat: 'wubai', scale: 0.78, equipped })
    for (let i = 0; i < 600 && !engine.playPacer.resting; i++) {
      engine.input(Math.floor(i / 20) % 2 ? 100 : 1180, 400, 'wubai', 0.78)
      engine.stepTestFrame(50)
    }
    assert.equal(engine.getTestState().poseState, 'bellyPant')
    assert.deepEqual({ ...render.accessories }, equipped)
    const before = engine.getTestState().stamina
    assert.equal(engine.feed({ coat: 'orange', itemId: 'driedFish' }), false)
    assert.equal(engine.feed({ coat: 'wubai', itemId: 'driedFish' }), true)
    assert.equal(engine.getTestState().stamina, before + 35)
    assert.equal(engine.playPacer.resting, true)
    assert.equal(engine.feed({ itemId: 'freezeDried', staminaGain: 75 }), true)
    assert.equal(engine.getTestState().stamina, 100)
    assert.equal(engine.playPacer.state, 'waking')
    engine.stepTestFrame(100)
    assert.equal(render.feedFx.itemId, 'freezeDried')
    for (let i = 0; i < 32; i++) engine.stepTestFrame(100)
    assert.equal(render.feedFx, null)

    // Exhaust again and verify gourmet cannedFood (+90 stamina, wakes resting Wubai, luxury FX renders)
    for (let i = 0; i < 600 && !engine.playPacer.resting; i++) {
      engine.input(Math.floor(i / 20) % 2 ? 100 : 1180, 400, 'wubai', 0.78)
      engine.stepTestFrame(50)
    }
    assert.equal(engine.playPacer.resting, true)
    const beforeCan = engine.getTestState().stamina
    assert.equal(engine.feed({ coat: 'wubai', itemId: 'cannedFood', staminaGain: 90 }), true)
    assert.equal(engine.getTestState().stamina, Math.min(100, beforeCan + 90))
    assert.equal(engine.playPacer.state, 'waking')
    engine.stepTestFrame(100)
    assert.equal(render.feedFx.itemId, 'cannedFood')
    let paints = 0
    const fakeCtx = new Proxy({ globalAlpha: 1, fill() { paints++ }, stroke() { paints++ } }, {
      get(obj, key) { return obj[key] ?? (() => ({ addColorStop() {}, a: 1 })) },
    })
    sandbox.CatRig.coat = 'wubai'
    const basePose = sandbox.CatClips.clips.sit.pose(0, 0)
    const drawn = realDraw(fakeCtx, basePose, { coat: 'wubai', feedFx: { itemId: 'cannedFood', progress: 0.4 } })
    assert.ok(drawn && paints > 10)

    // Care actions: groomBrush (3.2s) & bubbleBath (3.6s, +15 stamina, wakes bellyPant)
    assert.equal(engine.care({ coat: 'orange', itemId: 'groomBrush' }), false)
    assert.equal(engine.care({ coat: 'wubai', itemId: 'groomBrush', cleanlinessGain: 40, staminaGain: 0 }), true)
    engine.stepTestFrame(100)
    assert.equal(render.careFx.itemId, 'groomBrush')
    const brushDrawn = realDraw(fakeCtx, basePose, { coat: 'wubai', careFx: { itemId: 'groomBrush', progress: 0.42 } })
    assert.ok(brushDrawn)
    for (let i = 0; i < 32; i++) engine.stepTestFrame(100)
    assert.equal(render.careFx, null)

    // Exhaust Wubai again and wake via bubbleBath (+15 stamina)
    for (let i = 0; i < 600 && !engine.playPacer.resting; i++) {
      engine.input(Math.floor(i / 20) % 2 ? 100 : 1180, 400, 'wubai', 0.78)
      engine.stepTestFrame(50)
    }
    assert.equal(engine.playPacer.resting, true)
    const beforeBath = engine.getTestState().stamina
    assert.equal(engine.care({ coat: 'wubai', itemId: 'bubbleBath', cleanlinessGain: 95, staminaGain: 15 }), true)
    assert.equal(engine.getTestState().stamina, Math.min(100, beforeBath + 15))
    assert.equal(engine.playPacer.state, 'waking')
    engine.stepTestFrame(100)
    assert.equal(render.careFx.itemId, 'bubbleBath')
    const bathDrawn = realDraw(fakeCtx, basePose, { coat: 'wubai', careFx: { itemId: 'bubbleBath', progress: 0.45 } })
    assert.ok(bathDrawn)

    // Idle careHint renders only in work+idle, yields to busy Agent states and careFx/feedFx
    // Use a fresh engine switch through paused -> work so wake/bellyPant from the play test is cleared cleanly.
    engine.setConfig({ mode: 'paused' })
    engine.setConfig({ mode: 'work', coat: 'wubai', care: { hunger: 20, cleanliness: 20, vibrant: false, hungry: true, dirty: true } })
    engine.setAgentState({ state: 'idle', seq: 1 })
    engine.stepTestFrame(50)
    assert.deepEqual({ hungry: render.careHint?.hungry, dirty: render.careHint?.dirty }, { hungry: true, dirty: true })
    engine.setAgentState({ state: 'thinking', seq: 2 })
    engine.stepTestFrame(50)
    assert.equal(render.careHint, null)
    engine.setAgentState({ state: 'waiting_approval', seq: 3 })
    engine.stepTestFrame(50)
    assert.equal(render.careHint, null)
    const hintHungryDrawn = realDraw(fakeCtx, basePose, { coat: 'wubai', careHint: { hungry: true, dirty: false, phase: 0.4, weight: 1 } })
    const hintDirtyDrawn = realDraw(fakeCtx, basePose, { coat: 'wubai', careHint: { hungry: false, dirty: true, phase: 0.3, weight: 1 } })
    assert.ok(hintHungryDrawn && hintDirtyDrawn)

    // 0-pixel baseline regression check: cat.js wrapper returns drawBare directly when no FX/accessories/careHint
    const catSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', 'cat.js'), 'utf8')
    assert.match(catSrc, /if \(!feeding && !caring && !hasCareHint && !items\?\.head && !items\?\.eyes && !items\?\.neck\) return drawBare\(ctx, pose, opts\);/)

    engine.setConfig({ coat: 'orange' })
    assert.deepEqual({ ...engine.getTestState().equipped }, {})
    assert.equal(engine.getTestState().careState.hungry, false)
  } finally { engine.stopCat() }
})
