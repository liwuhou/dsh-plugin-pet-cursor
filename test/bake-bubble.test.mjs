import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bake = require(path.join(PACKAGE_ROOT, 'Windows', 'native', 'bake.cjs'))
const {
  PEAK_MEOW_FRAMES,
  BUBBLE_GATE,
  decodeIndexedPng,
  inspectMeowBubbleFrame,
  assertMeowStripBubbleText,
} = bake

function buildSyntheticMeowFrame(idx, furRgb, withText = true) {
  const w = 152
  const h = 160
  const rgba = new Uint8Array(w * h * 4)
  const setPx = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return
    const o = (y * w + x) * 4
    rgba[o] = r
    rgba[o + 1] = g
    rgba[o + 2] = b
    rgba[o + 3] = a
  }
  // Low-alpha anti-aliased edge/shadow pixels mimicking real canvas output
  for (let a = 1; a <= 254; a++) {
    setPx(a % w, 148 + Math.floor(a / w), 0, 0, 0, a)
    setPx(a % w, 152 + Math.floor(a / w), 255, 255, 255, a)
  }
  // Rounded speech bubble in top band (rows 1..35, cols 4..99)
  const cx = 52
  const cy = 18
  const rx = 47
  const ry = 17
  for (let y = 0; y < 37; y++) {
    for (let x = 0; x < 104; x++) {
      const dx = (x - cx) / rx
      const dy = (y - cy) / ry
      const d = dx * dx + dy * dy
      if (d <= 1.0) {
        if (d >= 0.78) setPx(x, y, 5, 5, 5, 255) // outer ink border
        else setPx(x, y, 255, 255, 255, 255) // white bubble interior
      }
    }
  }
  if (withText) {
    // High-contrast #050505 glyph bars strictly inside the inset interior
    for (const bx of [22, 34, 46, 58, 70, 80]) {
      for (let y = 12; y <= 24; y++) {
        for (let x = bx; x < bx + 3; x++) setPx(x, y, 5, 5, 5, 255)
      }
    }
  }
  // Sticker outline (#F6F6F3) and dominant opaque fur body
  for (let y = 52; y < 142; y++) {
    for (let x = 22; x < 126; x++) {
      const isBorder = y < 56 || y >= 138 || x < 26 || x >= 122
      if (isBorder) setPx(x, y, 246, 246, 243, 255)
      else setPx(x, y, furRgb[0], furRgb[1], furRgb[2], 255)
    }
  }
  return { idx, xOff: -90, yOff: -140, w, h, rgba }
}

function tryLoadCanvas() {
  try {
    return require('@napi-rs/canvas')
  } catch {
    return null
  }
}

test('bubble interior inspector rejects empty white bubble with thick dark outer border', () => {
  const emptyFrame = buildSyntheticMeowFrame(0, [238, 142, 53], false)
  const metrics = inspectMeowBubbleFrame(emptyFrame.rgba, emptyFrame.w, emptyFrame.w, emptyFrame.h, 0)
  assert.ok(metrics.whitePx >= BUBBLE_GATE.minWhitePx, `expected white interior, got ${JSON.stringify(metrics)}`)
  assert.equal(metrics.darkInkPx, 0, `outer border must not count as text ink: ${JSON.stringify(metrics)}`)
  assert.equal(metrics.contrast, 0, `empty bubble contrast must be 0: ${JSON.stringify(metrics)}`)

  const encoded = bake.encodeStripPng([emptyFrame], 127)
  assert.throws(
    () => assertMeowStripBubbleText('orange', encoded.png, encoded.placements, { peakFrames: [0] }),
    /Meow bubble gate failed for orange/
  )
})

test('synthetic 10-coat meow strips keep crisp white bubble and dark ink after 127-color quantization', () => {
  const coatFur = {
    black: [5, 5, 5],
    orange: [238, 142, 53],
    dog: [147, 96, 60],
    pug: [216, 194, 160],
    dachshund: [45, 34, 30],
    hamster: [237, 187, 114],
    rabbit: [152, 162, 175],
    cola: [200, 204, 208],
    yuanbao: [123, 130, 140],
    wubai: [230, 232, 236],
  }
  const failures = []
  for (const maxColors of [127, bake.DEFAULT_AUTO_COLORS]) {
    for (const coat of bake.EXPECTED_COATS) {
      const frames = [buildSyntheticMeowFrame(0, coatFur[coat], true)]
      const minOpaque = coat === 'black' ? 3 : 4 // black fur shares #050505 with bubble ink/border
      const encoded = bake.encodeStripPng(frames, maxColors)
      const decoded = decodeIndexedPng(encoded.png)
      const opaquePal = decoded.palette.filter((p) => p[3] === 255).length
      const m = inspectMeowBubbleFrame(decoded.rgba, decoded.w, frames[0].w, frames[0].h, 0)
      if (
        opaquePal < minOpaque ||
        m.whitePx < BUBBLE_GATE.minWhitePx ||
        m.darkInkPx < BUBBLE_GATE.minDarkInkPx ||
        m.contrast < BUBBLE_GATE.minContrast
      ) {
        failures.push(`${coat}@${maxColors}: opaquePal=${opaquePal} (min ${minOpaque}) metrics=${JSON.stringify(m)}`)
      }
    }
  }
  assert.deepEqual(failures, [], `Synthetic bubble quantization failed:\n${failures.join('\n')}`)
})

const canvasMod = tryLoadCanvas()

test(
  'real Resources/cat.js 10-coat meow strips preserve readable crisp bubble text after quantization',
  { skip: !canvasMod ? '@napi-rs/canvas not available in current environment' : false },
  () => {
    const { createCanvas } = canvasMod
    const { CatRig, CatClips } = bake.assertRigContract()
    const plan = bake.buildPlan()
    const SIZE = 600
    const ORIGIN = 300
    const SCALE = bake.RENDER_SCALE
    const canvas = createCanvas(SIZE, SIZE)
    const ctx = canvas.getContext('2d')

    const failures = []
    for (const coat of bake.EXPECTED_COATS) {
      const strip = plan.strips.find((s) => s.coat === coat && s.key === 'meow')
      assert.ok(strip, `missing meow strip for ${coat}`)
      const rendered = strip.jobs.map((job) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, SIZE, SIZE)
        ctx.save()
        ctx.translate(ORIGIN, ORIGIN)
        ctx.scale(SCALE, SCALE)
        assert.equal(CatRig.syncCoat(job.coat), true)
        const c = CatClips.clips.meow
        const yaw = -Math.PI / 4
        const t = job.f / (c.loop ? job.n : Math.max(1, job.n - 1))
        const pose = c.pose(t, yaw)
        pose.root.yaw += yaw
        CatRig.draw(ctx, pose, { coat: job.coat })
        ctx.restore()
        const full = ctx.getImageData(0, 0, SIZE, SIZE).data
        let x0 = SIZE
        let y0 = SIZE
        let x1 = -1
        let y1 = -1
        for (let y = 0; y < SIZE; y++) {
          const row = y * SIZE * 4
          for (let x = 0; x < SIZE; x++) {
            if (full[row + x * 4 + 3] !== 0) {
              if (x < x0) x0 = x
              if (x > x1) x1 = x
              if (y < y0) y0 = y
              if (y > y1) y1 = y
            }
          }
        }
        const w = x1 - x0 + 1
        const h = y1 - y0 + 1
        const rgba = new Uint8Array(w * h * 4)
        for (let y = 0; y < h; y++) {
          const s = ((y0 + y) * SIZE + x0) * 4
          rgba.set(full.subarray(s, s + w * 4), y * w * 4)
        }
        return { idx: job.idx, xOff: x0 - ORIGIN, yOff: y0 - ORIGIN, w, h, rgba }
      })

      for (const maxColors of [127, bake.DEFAULT_AUTO_COLORS, bake.AUTO_FALLBACK_COLORS.at(-1)]) {
        const encoded = bake.encodeStripPng(rendered, maxColors)
        try {
          assertMeowStripBubbleText(coat, encoded.png, encoded.placements, { peakFrames: PEAK_MEOW_FRAMES })
        } catch (err) {
          failures.push(`@${maxColors}: ${err instanceof Error ? err.message : String(err)}`)
        }
      }
    }
    assert.deepEqual(failures, [], `Real cat.js meow bubble check failed:\n${failures.join('\n')}`)
  }
)

test('Windows bake.cjs 10-coat plan and yuanbao/wubai exclusive bellyPant contract', () => {
  assert.equal(bake.EXPECTED_COATS.length, 10)
  assert.deepEqual(
    bake.EXPECTED_COATS,
    ['black', 'orange', 'dog', 'pug', 'dachshund', 'hamster', 'rabbit', 'cola', 'yuanbao', 'wubai']
  )
  assert.equal(bake.EXPECTED_BUBBLES.wubai, 'MEOW!')
  bake.assertRigContract()

  const plan = bake.buildPlan()
  assert.equal(plan.coatRanges.length, 10)

  const bellyStrips = plan.strips.filter((s) => s.key === 'bellyPant')
  assert.equal(bellyStrips.length, 2)
  assert.deepEqual(bellyStrips.map((s) => s.coat), ['yuanbao', 'wubai'])
  for (const strip of bellyStrips) {
    assert.equal(strip.jobs.length, 12)
    assert.ok(strip.jobs.every((j) => j.dirs === 1))
  }

  for (const range of plan.coatRanges) {
    if (range.coat === 'yuanbao' || range.coat === 'wubai') {
      assert.equal(range.frameCount, 556, `expected 556 frames for ${range.coat}`)
      assert.deepEqual(range.optional.bellyPant, { first: 544, dirs: 1, count: 12 })
    } else {
      assert.equal(range.frameCount, 544, `expected 544 frames for ${range.coat}`)
      assert.equal(range.optional.bellyPant, undefined, `${range.coat} must not include bellyPant`)
    }
  }

  assert.ok(plan.header.includes('constexpr int kCoatCount = 10;'))
  assert.ok(
    plan.header.includes('constexpr int kCoatOffsets[kCoatCount] = {0,544,1088,1632,2176,2720,3264,3808,4352,4908};')
  )
  assert.ok(
    plan.header.includes(
      'constexpr Clip kBellyPantClips[kCoatCount] = {{0,0,0},{0,0,0},{0,0,0},{0,0,0},{0,0,0},{0,0,0},{0,0,0},{0,0,0},{544,1,12},{544,1,12}};'
    )
  )
  assert.ok(plan.header.includes('yuanbao_bellyPant'))
  assert.ok(plan.header.includes('wubai_bellyPant'))
  assert.equal(plan.header.includes('black_bellyPant'), false)
  assert.equal(plan.header.includes('cola_bellyPant'), false)
})
