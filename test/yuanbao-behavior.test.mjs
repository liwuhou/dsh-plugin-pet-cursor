import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { test } from 'node:test'
import { COATS as HOST_COATS } from '../src/host/index.mjs'

const require = createRequire(import.meta.url)
const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const EXPECTED_COATS = ['black', 'orange', 'dog', 'pug', 'dachshund', 'hamster', 'rabbit', 'cola', 'yuanbao']
const bake = require(path.join(PACKAGE_ROOT, 'Windows', 'native', 'bake.cjs'))
function loadQuickPopoverCoats() {
  const sandbox = { globalThis: null, module: { exports: {} } }
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  vm.runInContext(
    fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'quick-popover.js'), 'utf8'),
    sandbox,
    { filename: 'quick-popover.js' }
  )
  return [...sandbox.module.exports.COAT_OPTIONS]
}

function createRng(values) {
  let i = 0
  return () => {
    const v = values[i % values.length]
    i += 1
    return v
  }
}

function createFakeCanvas() {
  return {
    width: 300,
    height: 300,
    hidden: false,
    style: {},
    getContext() {
      return {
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
    },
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

test('full-stack 9-coat enum matches across cat.js, host, quick-popover, bake.cjs, main.swift, and main.cpp', () => {
  const sandbox = loadStageSandbox()
  assert.deepEqual([...sandbox.CatRig.COAT_LIST], EXPECTED_COATS)
  assert.deepEqual([...HOST_COATS], EXPECTED_COATS)
  assert.deepEqual(loadQuickPopoverCoats(), EXPECTED_COATS)
  assert.deepEqual([...bake.EXPECTED_COATS], EXPECTED_COATS)

  const swiftSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'main.swift'), 'utf8')
  const swiftIds = [...swiftSrc.matchAll(/PetSpec\(id:\s*"([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(swiftIds, EXPECTED_COATS)

  const cppSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'Windows', 'native', 'main.cpp'), 'utf8')
  const catalogMatch = /kPetCatalog\[kCoatCount\]\s*=\s*\{([\s\S]*?)\};/.exec(cppSrc)
  assert.ok(catalogMatch, 'missing kPetCatalog in main.cpp')
  const cppIds = [...catalogMatch[1].matchAll(/\{"([^"]+)",\s*L"/g)].map((m) => m[1])
  assert.deepEqual(cppIds, EXPECTED_COATS)

  for (const coat of EXPECTED_COATS) {
    assert.equal(sandbox.CatRig.syncCoat(coat), true, `syncCoat failed for ${coat}`)
    assert.equal(sandbox.CatClips.animal, sandbox.CatRig.animal, `animal mismatch for ${coat}`)
  }
})

test('CatRig behavior contract: only yuanbao carries dual-mode lazy profile, other 8 coats are null', () => {
  const sandbox = loadStageSandbox()
  for (const coat of EXPECTED_COATS) {
    const b = sandbox.CatRig.getBehavior(coat)
    if (coat !== 'yuanbao') {
      assert.equal(sandbox.CatRig.COATS[coat].behavior, null, `expected null behavior on ${coat}`)
      assert.equal(b, null, `expected null getBehavior(${coat})`)
    } else {
      assert.deepEqual(JSON.parse(JSON.stringify(b)), {
        roam: {
          runChance: 0.05,
          walkSpeed: 72,
          runSpeed: 215,
          maxStepDist: 145,
          pauseMinSec: 14,
          pauseMaxSec: 28,
          pauseActions: ['lieDown', 'lieDown', 'roll', 'roll', 'sit', 'look'],
          sleepAfterSec: 16,
          sleepMinSec: 150,
          sleepMaxSec: 260,
        },
        play: {
          walkOnly: true,
          maxChaseSpeed: 95,
          staminaMinSec: 5.0,
          staminaMaxSec: 9.0,
          restMinSec: 3.5,
          restMaxSec: 6.0,
        },
      })
    }
  }
})

test('work-mode CatRoam applies Yuanbao lazy profile (5% run, <=145px step, 14-28s lieDown/roll, 16s sleep for 150-260s at 10 FPS) without regressing other coats', () => {
  const sandbox = loadStageSandbox()
  const ybProfile = sandbox.CatRig.getBehavior('yuanbao').roam

  // Run rate & short step distance check across deterministic samples
  let runs = 0
  let maxDist = 0
  const samples = 200
  for (let i = 0; i < samples; i += 1) {
    const r0 = i / samples
    const roam = sandbox.CatRoam.create({ profile: ybProfile, rng: createRng([r0, 0.25, 0.8]) })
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
      assert.equal(out.walkSpeed, 215 * 0.78)
    } else {
      assert.equal(out.walkSpeed, 72 * 0.78)
    }
    const dist = Math.hypot(out.target.x - 640, out.target.y - 400)
    if (dist > maxDist) maxDist = dist
    assert.ok(dist <= 145 + 1e-6, `yuanbao step dist ${dist} exceeded maxStepDist 145`)
  }
  assert.equal(runs, 10, `expected exact 5% runChance (10/200), got ${runs}`)

  // Pause actions, durations (14..28s), fast sleep after 16s, long sleep (150..260s) at 10 FPS
  const triggers = []
  const fakeCat = {
    pointerMove() {},
    trigger(name) { triggers.push(name) },
    press() {},
  }
  const roamYb = sandbox.CatRoam.create({
    profile: ybProfile,
    rng: createRng([0.5, 0.25, 0.8, 0.5, 0.0]), // walk, mid angle, r, pause=21s, action=lieDown
  })
  roamYb.reset(640, 400)
  // Step until entering pause AND running the first pause action tick
  for (let i = 0; i < 120; i += 1) {
    roamYb.update(0.1, i * 100, {
      mode: 'work',
      agentState: 'idle',
      dragging: false,
      x: roamYb.target.x,
      y: roamYb.target.y,
      width: 1280,
      height: 800,
      scale: 0.78,
      cat: fakeCat,
    })
    if (roamYb.state === 'pause' && triggers.length > 0) break
  }
  assert.equal(roamYb.state, 'pause')
  assert.equal(roamYb.pauseAction, 'lieDown')
  assert.ok(roamYb.pauseDuration >= 14 && roamYb.pauseDuration <= 28, `pauseDuration=${roamYb.pauseDuration}`)
  assert.ok(triggers.includes('lieDown'))

  // Continue idling past 16s -> transitions seamlessly into sleep without re-triggering lieDown
  const lieDownCountBefore = triggers.filter((t) => t === 'lieDown').length
  for (let i = 0; i < 200; i += 1) {
    roamYb.update(0.1, 20000 + i * 100, {
      mode: 'work',
      agentState: 'idle',
      dragging: false,
      x: 640,
      y: 400,
      width: 1280,
      height: 800,
      scale: 0.78,
      cat: fakeCat,
    })
    if (roamYb.state === 'sleep') break
  }
  assert.equal(roamYb.state, 'sleep')
  assert.equal(triggers.filter((t) => t === 'lieDown').length, lieDownCountBefore, 'lieDown pause must transition seamlessly into sleep')
  assert.ok(roamYb.sleepDuration >= 150 && roamYb.sleepDuration <= 260, `sleepDuration=${roamYb.sleepDuration}`)
  assert.equal(roamYb.desiredFps, 10)

  // Non-yuanbao (cola / black) keeps default 45s sleep threshold & 115 walk speed
  const roamStd = sandbox.CatRoam.create({ profile: sandbox.CatRig.getBehavior('cola'), rng: createRng([0.9, 0.9, 0.9, 0.5, 0.5]) })
  roamStd.reset(640, 400)
  const firstStd = roamStd.update(0.05, 50, {
    mode: 'work',
    agentState: 'idle',
    dragging: false,
    x: 640,
    y: 400,
    width: 1280,
    height: 800,
    scale: 0.78,
    cat: fakeCat,
  })
  assert.equal(firstStd.walkSpeed, 115 * 0.78)
  for (let i = 0; i < 250; i += 1) {
    roamStd.update(0.1, 1000 + i * 100, {
      mode: 'work',
      agentState: 'idle',
      dragging: false,
      x: roamStd.target.x,
      y: roamStd.target.y,
      width: 1280,
      height: 800,
      scale: 0.78,
      cat: fakeCat,
    })
  }
  assert.notEqual(roamStd.state, 'sleep', 'standard coat must not sleep after only 25s')
})

test('PlayPacer unit cycle: walk-only speed cap, 5-9s fatigue lieDown rest (3.5-6s), ignores mouse wiggle, wakes cleanly, resets', () => {
  const sandbox = loadStageSandbox()
  const playProfile = sandbox.CatRig.getBehavior('yuanbao').play
  const pacer = sandbox.PlayPacer.create({ profile: playProfile, rng: createRng([0.0, 0.0, 1.0, 1.0]) })
  // create() drew initial staminaLimitSec=5.0s from rng[0]=0.0; keep rng sequence aligned
  pacer.reset(200, 200)
  // After reset (rng[1]=0.0), stamina=5.0s; next draw on lieDown (rng[2]=1.0) -> rest=6.0s; wake (rng[3]=1.0) -> stamina=9.0s
  assert.equal(pacer.staminaLimitSec, 5.0)
  pacer.setRawTarget(1200, 200)

  let prevX = 200
  let enteredRest = false
  for (let i = 0; i < 60; i += 1) {
    const out = pacer.step(0.1, { scale: 0.78, width: 1280, height: 800, hotspotX: prevX, hotspotY: 200, poseState: 'walk' })
    const moved = out.guideX - prevX
    assert.ok(moved <= 95 * 0.78 * 0.1 + 1e-6, `step ${moved} exceeded maxChaseSpeed`)
    prevX = out.guideX
    if (out.trigger === 'lieDown') {
      enteredRest = true
      assert.equal(out.state, 'resting')
      assert.equal(out.restRemainingSec, 6.0)
      break
    }
  }
  assert.equal(enteredRest, true)

  // Moving mouse wildly during rest must not move guide or exit rest
  const restX = pacer.getState().guideX
  pacer.setRawTarget(100, 700)
  const midRest = pacer.step(1.5, { scale: 0.78, width: 1280, height: 800, hotspotX: restX, hotspotY: 200, poseState: 'lieDown' })
  assert.equal(midRest.state, 'resting')
  assert.equal(midRest.shouldMove, false)
  assert.equal(midRest.guideX, restX)

  // Remaining 4.5s triggers wake (~0.35s) and redraws stamina=9.0s
  const wakeOut = pacer.step(4.5, { scale: 0.78, width: 1280, height: 800, hotspotX: restX, hotspotY: 200, poseState: 'sleep' })
  assert.equal(wakeOut.trigger, 'wake')
  assert.equal(wakeOut.state, 'waking')
  assert.equal(wakeOut.staminaLimitSec, 9.0)

  const chasingAgain = pacer.step(0.4, { scale: 0.78, width: 1280, height: 800, hotspotX: restX, hotspotY: 200, poseState: 'wake' })
  assert.equal(chasingAgain.state, 'chasing')

  // Switching to null profile disables pacing (passthrough)
  pacer.setProfile(null)
  assert.equal(pacer.isActive(), false)
  pacer.setRawTarget(999, 444)
  const pt = pacer.step(0.016, { scale: 0.78, width: 1280, height: 800 })
  assert.equal(pt.state, 'passthrough')
  assert.equal(pt.guideX, 999)
  assert.equal(pt.guideY, 444)
})

test('CatStageEngine play-mode integration: Yuanbao stays walk-only across fast sweeps, fatigues into rest, allows paw click in rest, and resets on coat/mode switch; Cola still runs', () => {
  const sandbox = loadStageSandbox()
  const engine = sandbox.CatStageEngine.create({
    canvas: createFakeCanvas(),
    ballCanvas: createFakeCanvas(),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    playPacerOptions: { rng: createRng([0.0, 0.0, 0.5, 0.5]) }, // stamina 5.0s, rest 3.5s
  })

  try {
    // 1. Yuanbao horizontal, diagonal, and vertical fast mouse sweeps never enter 'run'
    engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
    let sawRun = false
    let sawRest = false
    let sawWake = false
    let sawSleepOrLie = false
    for (let i = 0; i < 220; i += 1) {
      const targetX = i % 2 === 0 ? 1180 : 100
      const targetY = i % 3 === 0 ? 120 : 680
      engine.input(targetX, targetY, 'yuanbao', 0.78)
      const st = engine.stepTestFrame(50)
      if (st.poseState === 'run') sawRun = true
      if (st.playPacerState.state === 'resting') {
        sawRest = true
        if (st.poseState === 'lieDown' || st.poseState === 'sleep') sawSleepOrLie = true
      }
      if (sawRest && (st.playPacerState.state === 'waking' || st.playPacerState.state === 'chasing')) {
        sawWake = true
      }
    }
    assert.equal(sawRun, false, 'yuanbao must never enter run gait in play mode')
    assert.equal(sawRest, true, 'yuanbao must fatigue into resting state')
    assert.equal(sawSleepOrLie, true, 'yuanbao must lie down / sleep while resting')
    assert.equal(sawWake, true, 'yuanbao must wake up and resume chasing after rest')

    // 2. Left click while resting still triggers paw tap without entering run
    engine.setConfig({ mode: 'paused' })
    engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
    for (let i = 0; i < 120; i += 1) {
      engine.input(1180, 400, 'yuanbao', 0.78)
      const st = engine.stepTestFrame(50)
      if (st.playPacerState.state === 'resting') break
    }
    assert.equal(engine.getTestState().playPacerState.state, 'resting')
    engine.input(1180, 400, 'yuanbao', 0.78, 'left')
    let sawPawInRest = false
    for (let i = 0; i < 8; i += 1) {
      const st = engine.stepTestFrame(50)
      assert.notEqual(st.poseState, 'run')
      if (st.poseState === 'pawLeft') sawPawInRest = true
    }
    assert.equal(sawPawInRest, true, 'left click while resting should still swat paw')

    // 3. Switching coat to cola resets PlayPacer and allows normal passthrough running
    engine.setConfig({ mode: 'play', coat: 'cola', scale: 0.78 })
    assert.equal(engine.getTestState().playPacerState.active, false)
    let colaRan = false
    for (let i = 0; i < 40; i += 1) {
      engine.input(i % 2 === 0 ? 120 : 1180, 400, 'cola', 0.78)
      const st = engine.stepTestFrame(50)
      if (st.poseState === 'run') colaRan = true
    }
    assert.equal(colaRan, true, 'non-yuanbao coat (cola) must keep normal play-mode run behavior')
  } finally {
    engine.stopCat()
  }
})

function createFakeElement(tag) {
  return {
    tagName: String(tag || 'div').toUpperCase(),
    width: 300,
    height: 300,
    hidden: false,
    className: '',
    style: {},
    attributes: {},
    children: [],
    setAttribute(k, v) { this.attributes[k] = String(v) },
    removeAttribute(k) { delete this.attributes[k] },
    addEventListener() {},
    removeEventListener() {},
    appendChild(child) { this.children.push(child); return child },
    remove() {},
    getContext: () => createFakeCanvas().getContext(),
  }
}

test('yuanbao play-mode post-wake 1200px distant-pointer chase (20s) has 0 run frames and zero wake teleport jump', () => {
  const sandbox = loadStageSandbox({ innerWidth: 2560, innerHeight: 1440 })
  sandbox.CatRig.draw = () => {}

  // 1. Fatigue rest -> move pointer 1200px away -> wake -> continuous chase (20s total)
  for (const dtMs of [16.67, 25]) {
    const budget = 95 * 0.78 * (dtMs / 1000)
    const maxAllowedJump = budget * 1.5
    for (const deg of [90, 120]) {
      const rad = deg * Math.PI / 180
      const engine = sandbox.CatStageEngine.create({
        canvas: createFakeCanvas(),
        ballCanvas: createFakeCanvas(),
        getViewport: () => ({ width: 2560, height: 1440 }),
        requestFrame: () => 1,
        cancelFrame: () => {},
        now: () => 0,
        playPacerOptions: { rng: () => 0.0 },
      })
      try {
        engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
        let t = 0
        let sawRest = false
        let sawWake = false
        let runFrames = 0
        let maxJump = 0
        let prevX = null
        let prevY = null
        const frames = Math.ceil(20000 / dtMs)
        for (let i = 0; i < frames; i += 1) {
          t += dtMs
          if (!sawRest) {
            const px = Math.floor(t / 1000) % 2 === 0 ? 1400 : 1100
            engine.input(px, 720, 'yuanbao', 0.78)
          } else {
            const tx = Math.max(20, Math.min(2540, 1280 + Math.cos(rad) * 1200))
            const ty = Math.max(20, Math.min(1420, 720 + Math.sin(rad) * 1200))
            engine.input(tx, ty, 'yuanbao', 0.78)
          }
          const st = engine.stepTestFrame(dtMs)
          if (st.playPacerState.state === 'resting') sawRest = true
          if (sawRest && st.playPacerState.state === 'waking') sawWake = true
          if (st.poseState === 'run') runFrames += 1
          if (prevX !== null) {
            const jump = Math.hypot(st.catX - prevX, st.catY - prevY)
            if (jump > maxJump) maxJump = jump
          }
          prevX = st.catX
          prevY = st.catY
        }
        assert.equal(sawRest, true, `dt=${dtMs} deg=${deg} must enter resting`)
        assert.equal(sawWake, true, `dt=${dtMs} deg=${deg} must enter waking`)
        assert.equal(runFrames, 0, `dt=${dtMs} deg=${deg} saw ${runFrames} run frames`)
        assert.ok(
          maxJump <= maxAllowedJump,
          `dt=${dtMs} deg=${deg} maxJump=${maxJump.toFixed(2)}px exceeded ${maxAllowedJump.toFixed(2)}px`
        )
      } finally {
        engine.stopCat()
      }
    }
  }

  // 2. Quiet-idle sleep (5s stillness) -> sudden 1200px distant pointer
  {
    const dtMs = 16.67
    const maxAllowedJump = 95 * 0.78 * (dtMs / 1000) * 1.5
    const engine = sandbox.CatStageEngine.create({
      canvas: createFakeCanvas(),
      ballCanvas: createFakeCanvas(),
      getViewport: () => ({ width: 1920, height: 1080 }),
      requestFrame: () => 1,
      cancelFrame: () => {},
      now: () => 0,
      playPacerOptions: { rng: () => 0.0 },
    })
    try {
      engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
      let slept = false
      let prevX = null
      let prevY = null
      for (let i = 0; i < 300; i += 1) {
        const st = engine.stepTestFrame(20)
        if (st.poseState === 'sleep') slept = true
        prevX = st.catX
        prevY = st.catY
      }
      assert.equal(slept, true, 'quiet play idle must enter sleep after 5s')
      let runFrames = 0
      let maxJump = 0
      for (let i = 0; i < 400; i += 1) {
        engine.input(300, 1020, 'yuanbao', 0.78)
        const st = engine.stepTestFrame(dtMs)
        if (st.poseState === 'run') runFrames += 1
        const jump = Math.hypot(st.catX - prevX, st.catY - prevY)
        if (jump > maxJump) maxJump = jump
        prevX = st.catX
        prevY = st.catY
      }
      assert.equal(runFrames, 0, `quiet-sleep post-wake saw ${runFrames} run frames`)
      assert.ok(
        maxJump <= maxAllowedJump,
        `quiet-sleep post-wake maxJump=${maxJump.toFixed(2)}px exceeded ${maxAllowedJump.toFixed(2)}px`
      )
    } finally {
      engine.stopCat()
    }
  }

  // 3. PlayPacer huge dt lag spike is clamped to <= 0.05s of motion
  {
    const pacer = sandbox.PlayPacer.create({
      profile: sandbox.CatRig.getBehavior('yuanbao').play,
      rng: () => 1.0,
    })
    pacer.reset(100, 100)
    pacer.setRawTarget(1500, 100)
    const out = pacer.step(1.5, { scale: 0.78, width: 1920, height: 1080, hotspotX: 100, hotspotY: 100, poseState: 'walk' })
    const moved = Math.hypot(out.guideX - 100, out.guideY - 100)
    assert.ok(
      moved <= 95 * 0.78 * 0.05 + 1e-6,
      `PlayPacer lag spike moved ${moved.toFixed(2)}px, expected <= ${(95 * 0.78 * 0.05).toFixed(2)}px`
    )
  }
})

test('yuanbao play-mode 60s 120Hz 180-degree rapid reversals have 0 run frames (CatStageEngine + real CatController)', () => {
  const sandbox = loadStageSandbox({ innerWidth: 1920, innerHeight: 1080 })
  sandbox.CatRig.draw = () => {}

  for (const [label, dx, dy, flipFrames] of [
    ['vertical', 0, 500, 60],
    ['diagonal', 400, 400, 60],
  ]) {
    const engine = sandbox.CatStageEngine.create({
      canvas: createFakeCanvas(),
      ballCanvas: createFakeCanvas(),
      getViewport: () => ({ width: 1920, height: 1080 }),
      requestFrame: () => 1,
      cancelFrame: () => {},
      now: () => 0,
      playPacerOptions: { rng: () => 0.5 },
    })
    try {
      engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
      assert.equal(sandbox.CatController.TUNE.runOn, 1e9, `${label}: TUNE.runOn must lock to 1e9 in yuanbao play mode`)
      let runFrames = 0
      for (let i = 0; i < 7200; i += 1) {
        const cur = engine.getTestState()
        const sign = Math.floor(i / flipFrames) % 2 === 0 ? 1 : -1
        const tx = Math.max(40, Math.min(1880, cur.catX + sign * dx))
        const ty = Math.max(40, Math.min(1040, cur.catY + sign * dy))
        engine.input(tx, ty, 'yuanbao', 0.78)
        const st = engine.stepTestFrame(1000 / 120)
        if (st.poseState === 'run') runFrames += 1
      }
      assert.equal(runFrames, 0, `${label} 60s 120Hz reversals saw ${runFrames} run frames`)
    } finally {
      engine.stopCat()
    }
  }
})

test('switching away from yuanbao or play mode restores TUNE.runOn = 185 across desktop.js & in-window-stage.js, and other 8 coats still run', async () => {
  // 1. CatStageEngine (desktop.js)
  {
    const sandbox = loadStageSandbox({ innerWidth: 1280, innerHeight: 800 })
    sandbox.CatRig.draw = () => {}
    const engine = sandbox.CatStageEngine.create({
      canvas: createFakeCanvas(),
      ballCanvas: createFakeCanvas(),
      getViewport: () => ({ width: 1280, height: 800 }),
      requestFrame: () => 1,
      cancelFrame: () => {},
      now: () => 0,
    })
    try {
      engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
      assert.equal(sandbox.CatController.TUNE.runOn, 1e9)

      engine.setConfig({ mode: 'work' })
      assert.equal(sandbox.CatController.TUNE.runOn, 185)

      engine.setConfig({ mode: 'play', coat: 'yuanbao' })
      assert.equal(sandbox.CatController.TUNE.runOn, 1e9)

      engine.setConfig({ mode: 'paused' })
      assert.equal(sandbox.CatController.TUNE.runOn, 185)

      for (const coat of EXPECTED_COATS.filter((c) => c !== 'yuanbao')) {
        engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
        assert.equal(sandbox.CatController.TUNE.runOn, 1e9)
        engine.setConfig({ mode: 'play', coat, scale: 0.78 })
        assert.equal(sandbox.CatController.TUNE.runOn, 185, `coat=${coat} must restore TUNE.runOn=185`)
      }

      for (const runner of ['cola', 'black']) {
        engine.setConfig({ mode: 'paused' })
        engine.setConfig({ mode: 'play', coat: runner, scale: 0.78 })
        let ran = false
        for (let i = 0; i < 40; i += 1) {
          engine.input(i % 2 === 0 ? 120 : 1180, 400, runner, 0.78)
          if (engine.stepTestFrame(50).poseState === 'run') ran = true
        }
        assert.equal(ran, true, `${runner} must still enter run pose in play mode`)
      }

      engine.setConfig({ mode: 'play', coat: 'yuanbao', scale: 0.78 })
      assert.equal(sandbox.CatController.TUNE.runOn, 1e9)
    } finally {
      engine.stopCat()
    }
    assert.equal(sandbox.CatController.TUNE.runOn, 185, 'stopCat must restore TUNE.runOn=185')
  }

  // 2. in-window-stage.js
  {
    const sandbox = loadStageSandbox({ innerWidth: 1920, innerHeight: 1080 })
    sandbox.CatRig.draw = () => {}
    const stageCtx = { globalThis: null, module: { exports: {} } }
    stageCtx.globalThis = stageCtx
    stageCtx.window = stageCtx
    vm.createContext(stageCtx)
    vm.runInContext(
      fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'in-window-stage.js'), 'utf8'),
      stageCtx,
      { filename: 'in-window-stage.js' }
    )
    const fakeDoc = {
      body: createFakeElement('body'),
      head: createFakeElement('head'),
      createElement: createFakeElement,
      querySelectorAll: () => [],
    }
    const fakeWin = {
      innerWidth: 1920,
      innerHeight: 1080,
      addEventListener() {},
      removeEventListener() {},
    }
    const stage = stageCtx.module.exports.createInWindowStage({
      document: fakeDoc,
      window: fakeWin,
      requestFrame: () => 1,
      cancelFrame: () => {},
      now: () => 0,
      engineGlobals: {
        CatStageEngine: sandbox.CatStageEngine,
        CatRig: sandbox.CatRig,
        CatClips: sandbox.CatClips,
        CatController: sandbox.CatController,
        CatRoam: sandbox.CatRoam,
        createYarn: sandbox.createYarn,
      },
    })
    try {
      await stage.applyConfig({ scope: 'window', mode: 'play', coat: 'yuanbao', scale: 0.78 })
      assert.equal(sandbox.CatController.TUNE.runOn, 1e9)

      await stage.applyConfig({ coat: 'cola' })
      assert.equal(sandbox.CatController.TUNE.runOn, 185)

      await stage.applyConfig({ coat: 'yuanbao' })
      assert.equal(sandbox.CatController.TUNE.runOn, 1e9)
    } finally {
      stage.dispose()
    }
    assert.equal(sandbox.CatController.TUNE.runOn, 185, 'stage.dispose must restore TUNE.runOn=185')
  }
})

test('Windows/native/main.cpp static invariants: playWalkOnly never enters black_run, clamps chase dt<=0.05, re-anchors post-wake, implements S2 quiet lieDown/sleep, and preserves --restore/preferences/soundBubble/--self-test-yuanbao', () => {
  const cppSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'Windows', 'native', 'main.cpp'), 'utf8')
  const marker = 'if (beh.playWalkOnly) {'
  const start = cppSrc.indexOf(marker)
  assert.ok(start >= 0, 'missing if (beh.playWalkOnly) block in main.cpp')
  let depth = 0
  let end = -1
  for (let i = cppSrc.indexOf('{', start); i < cppSrc.length; i += 1) {
    if (cppSrc[i] === '{') depth += 1
    else if (cppSrc[i] === '}') {
      depth -= 1
      if (depth === 0) { end = i + 1; break }
    }
  }
  assert.ok(end > start, 'unterminated if (beh.playWalkOnly) block')
  const walkOnlyBlock = cppSrc.slice(start, end)

  assert.equal(/clip\s*=\s*[^;]*black_run/.test(walkOnlyBlock), false, 'playWalkOnly must never assign black_run')
  assert.match(walkOnlyBlock, /std::clamp\s*\(\s*dt\s*,\s*0\.001\s*,\s*0\.05\s*\)/, 'playWalkOnly must clamp chase dt <= 0.05')
  assert.match(walkOnlyBlock, /playResting\s*=\s*false;[\s\S]*?playWaking\s*=\s*true;[\s\S]*?hz\s*=\s*60\.0;/, 'playResting -> playWaking must exit 10Hz to hz=60.0')
  assert.match(walkOnlyBlock, /playWakeRemaining\s*<=\s*0\.0[\s\S]*?playGuideAnchored\s*=\s*true;[\s\S]*?lastMove\s*=\s*t;/, 'playWaking exit must re-anchor guide and refresh lastMove')
  assert.match(walkOnlyBlock, /quiet\s*>=\s*4\.4[\s\S]*?black_sleep[\s\S]*?hz\s*=\s*10\.0;/, 'S2 missing quiet >= 4.4 sleep 10Hz branch')
  assert.match(walkOnlyBlock, /quiet\s*>=\s*2\.3[\s\S]*?black_lieDown[\s\S]*?hz\s*=\s*20\.0;/, 'S2 missing quiet >= 2.3 lieDown 20Hz branch')
  assert.match(walkOnlyBlock, /quiet\s*>=\s*1\.1[\s\S]*?black_sit[\s\S]*?hz\s*=\s*12\.0;/, 'S2 missing quiet >= 1.1 sit 12Hz branch')
  assert.equal(/moved\s*>\s*0\.25\s*\*\s*s\)\s*lastMove\s*=\s*t/.test(walkOnlyBlock), false, 'playWalkOnly must not overwrite lastMove from cat settle movement')
  assert.match(walkOnlyBlock, /playSettling/, 'playWalkOnly must track quiet settling via playSettling')
  assert.match(walkOnlyBlock, /playQuietSec/, 'playWalkOnly must track quiet idle duration via playQuietSec')
  assert.equal(/quietPet\.lastMove\s*=/.test(cppSrc), false, 'runYuanbaoSelfTest must not manually overwrite quietPet.lastMove')

  assert.match(cppSrc, /hasArg\s*\(\s*argc\s*,\s*argv\s*,\s*L"--restore"\s*\)/, 'must preserve --restore flag')
  assert.match(cppSrc, /soundBubble/, 'must preserve soundBubble support')
  assert.match(cppSrc, /preferences\.txt/, 'must preserve preferences.txt compatibility')
  assert.match(cppSrc, /L"--self-test-yuanbao"/, 'must expose --self-test-yuanbao CLI flag')
})
