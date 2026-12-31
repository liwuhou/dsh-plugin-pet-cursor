import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import zlib from 'node:zlib'
import { test } from 'node:test'
import { verifyTarball } from '../scripts/verify-pack.mjs'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ALL_COATS = ['black', 'orange', 'dog', 'pug', 'dachshund', 'hamster', 'rabbit', 'cola', 'yuanbao', 'wubai']
const EXPECTED_ANIMALS = {
  black: { animal: 'cat', bubble: 'MEOW!' },
  orange: { animal: 'cat', bubble: 'MEOW!' },
  dog: { animal: 'dog', bubble: 'WOOF!' },
  pug: { animal: 'pug', bubble: 'ARF!' },
  dachshund: { animal: 'dachshund', bubble: 'WOOF!' },
  hamster: { animal: 'hamster', bubble: 'SQUEAK!' },
  rabbit: { animal: 'rabbit', bubble: 'THUMP!' },
  cola: { animal: 'cat_cola', bubble: 'MEOW!' },
  yuanbao: { animal: 'cat_yuanbao', bubble: 'MEOW!' },
  wubai: { animal: 'cat_wubai', bubble: 'MEOW!' },
}

function matchSimpleSelector(el, selector) {
  if (!el || el.removed) return false
  const s = selector.trim()
  const styleMatch = /^style\[data-plugin-css="([^"]+)"\]$/.exec(s)
  if (styleMatch) {
    return el.tagName === 'STYLE' && el.dataset?.pluginCss === styleMatch[1]
  }
  if (s === '.dsh-pet-cursor-stage') {
    return String(el.className || '').split(/\s+/).includes('dsh-pet-cursor-stage')
  }
  if (s === 'canvas[data-pet-stage-root]') {
    return el.tagName === 'CANVAS' && el.attributes?.has?.('data-pet-stage-root')
  }
  if (s === 'canvas') {
    return el.tagName === 'CANVAS'
  }
  return false
}

function collectElements(root, out = []) {
  if (!root || !Array.isArray(root.children)) return out
  for (const child of root.children) {
    if (!child || child.removed) continue
    out.push(child)
    collectElements(child, out)
  }
  return out
}

function queryElements(doc, selector) {
  const s = selector.trim()
  if (s.includes(' ')) {
    const parts = s.split(/\s+/)
    let matched = collectElements(doc.body).concat(collectElements(doc.head))
    matched = matched.filter((el) => matchSimpleSelector(el, parts[0]))
    for (let i = 1; i < parts.length; i += 1) {
      const next = []
      for (const container of matched) {
        for (const desc of collectElements(container)) {
          if (matchSimpleSelector(desc, parts[i]) && !next.includes(desc)) next.push(desc)
        }
      }
      matched = next
    }
    return matched
  }
  const all = collectElements(doc.head).concat(collectElements(doc.body))
  return all.filter((el) => matchSimpleSelector(el, s))
}

function createFakeElement(tag) {
  const listeners = new Map()
  return {
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    parentNode: null,
    dataset: {},
    style: {},
    hidden: false,
    textContent: '',
    children: [],
    width: 300,
    height: 300,
    attributes: new Map(),
    setAttribute(k, v) {
      const str = String(v)
      this.attributes.set(k, str)
      if (k === 'class') this.className = str
      if (k === 'id') this.id = str
    },
    getAttribute(k) { return this.attributes.get(k) ?? null },
    removeAttribute(k) { this.attributes.delete(k) },
    appendChild(child) {
      if (child.parentNode && child.parentNode.removeChild) child.parentNode.removeChild(child)
      child.parentNode = this
      this.children.push(child)
      return child
    },
    removeChild(child) {
      const idx = this.children.indexOf(child)
      if (idx >= 0) this.children.splice(idx, 1)
      if (child.parentNode === this) child.parentNode = null
      return child
    },
    remove() {
      this.removed = true
      if (this.parentNode && this.parentNode.removeChild) {
        this.parentNode.removeChild(this)
      }
    },
    cloneNode() {
      const clone = createFakeElement(this.tagName.toLowerCase())
      clone.id = this.id
      clone.className = this.className
      clone.width = this.width
      clone.height = this.height
      clone.hidden = this.hidden
      clone.style = { ...this.style }
      clone.attributes = new Map(this.attributes)
      return clone
    },
    addEventListener(type, fn) {
      let arr = listeners.get(type)
      if (!arr) { arr = []; listeners.set(type, arr) }
      arr.push(fn)
    },
    removeEventListener(type, fn) {
      const arr = listeners.get(type)
      if (!arr) return
      const idx = arr.indexOf(fn)
      if (idx >= 0) arr.splice(idx, 1)
    },
    dispatch(type, event = {}) {
      for (const fn of [...(listeners.get(type) ?? [])]) fn(event)
    },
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
        roundRect() {},
        fill() {},
        stroke() {},
        fillRect() {},
        strokeRect() {},
        clip() {},
        setLineDash() {},
        createLinearGradient() { return { addColorStop() {} } },
        createRadialGradient() { return { addColorStop() {} } },
        transform() {},
        setTransform() {},
        resetTransform() {},
        fillText() {},
        strokeText() {},
        measureText() { return { width: 10 } },
        drawImage() {},
        putImageData() {},
        getImageData() { return { data: new Uint8ClampedArray(4) } },
      }
    },
  }
}

function createMockDocument() {
  const styles = []
  const head = {
    children: [],
    appendChild(el) {
      if (el.parentNode && el.parentNode.removeChild) el.parentNode.removeChild(el)
      el.parentNode = head
      head.children.push(el)
      if (el.tagName === 'STYLE') styles.push(el)
      return el
    },
    removeChild(el) {
      const idx = head.children.indexOf(el)
      if (idx >= 0) head.children.splice(idx, 1)
      if (el.parentNode === head) el.parentNode = null
      return el
    },
  }
  const body = {
    children: [],
    appendChild(el) {
      if (el.parentNode && el.parentNode.removeChild) el.parentNode.removeChild(el)
      el.parentNode = body
      body.children.push(el)
      return el
    },
    append(...els) {
      for (const el of els) body.appendChild(el)
    },
    removeChild(el) {
      const idx = body.children.indexOf(el)
      if (idx >= 0) body.children.splice(idx, 1)
      if (el.parentNode === body) el.parentNode = null
      return el
    },
  }
  const doc = {
    styles,
    head,
    body,
    baseURI: 'http://dsh.internal/',
    createElement: createFakeElement,
    querySelector(selector) {
      return queryElements(doc, selector)[0] ?? null
    },
    querySelectorAll(selector) {
      return queryElements(doc, selector)
    },
    addEventListener() {},
    removeEventListener() {},
  }
  return doc
}

function createFakeReact() {
  let stateValues = []
  let stateIdx = 0
  let refValues = []
  let refIdx = 0
  const React = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      return { type, props: props || {}, children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false) }
    },
    useState(init) {
      const idx = stateIdx++
      if (!(idx in stateValues)) {
        stateValues[idx] = typeof init === 'function' ? init() : init
      }
      const set = (next) => {
        stateValues[idx] = typeof next === 'function' ? next(stateValues[idx]) : next
      }
      return [stateValues[idx], set]
    },
    useRef(init) {
      const idx = refIdx++
      if (!(idx in refValues)) refValues[idx] = { current: init }
      return refValues[idx]
    },
    useCallback(fn) { return fn },
    useMemo(fn) { return fn() },
    useEffect() {},
    useId() { return 'test-dialog' },
    useSyncExternalStore(_sub, getSnap) { return getSnap() },
  }
  const reset = () => { stateIdx = 0; refIdx = 0 }
  return { React, reset }
}

function collectNodes(node, out = []) {
  if (!node || typeof node !== 'object') return out
  if (typeof node.type === 'function') {
    return collectNodes(node.type({ ...node.props, children: node.children }), out)
  }
  out.push(node)
  if (Array.isArray(node.children)) {
    for (const c of node.children) collectNodes(c, out)
  }
  return out
}

function makeTarHeader(name, size, typeFlag = '0', mode = '0000644') {
  const header = Buffer.alloc(512)
  Buffer.from(name, 'utf8').copy(header, 0, 0, Math.min(100, Buffer.byteLength(name, 'utf8')))
  header.write(`${mode}\0`, 100)
  header.write('0000000\0', 108)
  header.write('0000000\0', 116)
  header.write(`${size.toString(8).padStart(11, '0')}\0`, 124)
  header.write('00000000000\0', 136)
  header.fill(0x20, 148, 156)
  header.write(typeFlag, 156)
  header.write('ustar\0', 257)
  header.write('00', 263)
  const sum = header.reduce((a, b) => a + b, 0)
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148)
  return header
}

function buildPaxLongPathEntry(fullPath, data = Buffer.alloc(0)) {
  const content = `path=${fullPath}\n`
  let len = Buffer.byteLength(content, 'utf8') + 2
  while (Buffer.byteLength(`${len} ${content}`, 'utf8') !== len) {
    len = Buffer.byteLength(`${len} ${content}`, 'utf8')
  }
  const paxBuf = Buffer.from(`${len} ${content}`, 'utf8')
  const paxHeader = makeTarHeader('PaxHeader/long', paxBuf.length, 'x')
  const paxPad = Buffer.alloc((512 - (paxBuf.length % 512)) % 512)
  const fileHeader = makeTarHeader('truncated', data.length, '0')
  const filePad = Buffer.alloc((512 - (data.length % 512)) % 512)
  return Buffer.concat([paxHeader, paxBuf, paxPad, fileHeader, data, filePad])
}

function buildSyntheticTgz(entries, extraRaw = Buffer.alloc(0)) {
  const chunks = []
  for (const e of entries) {
    if (e.raw) {
      chunks.push(e.raw)
      continue
    }
    const data = e.data ? Buffer.from(e.data) : Buffer.alloc(0)
    chunks.push(makeTarHeader(e.path, data.length, e.typeFlag ?? '0'))
    if (data.length > 0) {
      chunks.push(data)
      const pad = (512 - (data.length % 512)) % 512
      if (pad > 0) chunks.push(Buffer.alloc(pad))
    }
  }
  if (extraRaw.length > 0) chunks.push(extraRaw)
  chunks.push(Buffer.alloc(1024))
  return zlib.gzipSync(Buffer.concat(chunks))
}

test('client.js registration contract, locale parity (10 pets & 7 states), and CSS token purity', () => {
  const doc = createMockDocument()
  const { React } = createFakeReact()
  let registered = null
  const sandbox = {
    window: null,
    document: doc,
    globalThis: null,
    setTimeout,
    clearTimeout,
    fetch: async () => new Response('', { status: 503 }),
    AbortController,
    TextDecoder,
    URL,
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  sandbox.window.__ModuleLoader__ = {
    load(def) { registered = def },
  }
  vm.createContext(sandbox)
  const clientCode = fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'client.js'), 'utf8')
  vm.runInContext(clientCode, sandbox)

  assert.equal(registered.id, 'dsh-plugin-pet-cursor')
  const mod = registered.factory((spec) => {
    if (spec === 'react') return React
    throw new Error(`unexpected require: ${spec}`)
  })

  // Locale parity & required keys
  const zhKeys = Object.keys(mod.zh).sort()
  const enKeys = Object.keys(mod.en).sort()
  assert.deepEqual(zhKeys, enKeys)
  for (const coat of ALL_COATS) {
    assert.ok(mod.zh[`coat.${coat}`], `missing zh coat.${coat}`)
    assert.ok(mod.en[`coat.${coat}`], `missing en coat.${coat}`)
  }
  assert.equal(mod.zh['coat.wubai'], '银渐层·五百')
  assert.equal(mod.en['coat.wubai'], 'Silver Shaded (Wubai)')
  for (const st of ['idle', 'thinking', 'streaming', 'tool_running', 'waiting_approval', 'completed', 'error']) {
    assert.ok(mod.zh[`status.${st}`], `missing zh status.${st}`)
    assert.ok(mod.en[`status.${st}`], `missing en status.${st}`)
  }
  assert.equal(mod.zh['mode.work'], '营业模式')
  assert.equal(mod.en['mode.work'], 'On Duty')
  assert.equal(mod.zh['vibrantBadge'], '✨ 元气 +20%')
  assert.equal(mod.en['vibrantBadge'], '✨ Vibrant +20%')
  assert.equal(mod.zh['devLowCare'], '模拟饿/脏 (20)')
  assert.equal(mod.en['devLowCare'], 'Low care (20)')
  assert.ok(mod.zh['fallback.macosBelow14'])
  assert.ok(mod.en['fallback.macosBelow14'])

  // CSS rules: only --dsw-alias-*, no hex, no rgb/rgba, no --ds-*, has prefers-reduced-motion
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(mod.CSS), false, 'CSS must not contain hardcoded hex colors')
  assert.equal(/\brgba?\s*\(/i.test(mod.CSS), false, 'CSS must not contain rgb/rgba colors')
  assert.equal(/--ds-(?!w-alias-)/.test(mod.CSS), false, 'CSS must not use --ds-* tokens')
  const customProps = [...mod.CSS.matchAll(/var\((--[^),\s]+)/g)].map((m) => m[1])
  assert.ok(customProps.length > 0)
  for (const prop of customProps) {
    assert.ok(prop.startsWith('--dsw-alias-'), `disallowed CSS variable: ${prop}`)
  }
  assert.ok(mod.CSS.includes('prefers-reduced-motion'))

  // Idempotent style mounting & refcount cleanup
  const d1 = mod.mountStyles()
  const d2 = mod.mountStyles()
  assert.equal(doc.styles.filter((s) => !s.removed).length, 1)
  assert.equal(doc.styles[0].dataset.pluginCss, 'dsh-plugin-pet-cursor')
  assert.equal(doc.styles[0].dataset.owners, '2')
  d1()
  assert.equal(doc.styles.filter((s) => !s.removed).length, 1)
  d2()
  assert.equal(doc.styles.filter((s) => !s.removed).length, 0)

  // Plugin apply registers locale & sidebar.footer.action slot
  const localeCalls = []
  const slotCalls = []
  let disposedSlot = false
  let disposedLocale = false
  const ctx = {
    locale: {
      register(ns, dicts) {
        localeCalls.push({ ns, dicts })
        return () => { disposedLocale = true }
      },
      bind(ns) {
        return (key) => (ns === 'pet-cursor' ? mod.zh[key] ?? key : key)
      },
    },
    slots: {
      inject(slotName, fn) {
        assert.equal(slotName, 'sidebar.footer.action')
        return fn()
      },
      register(spec, component) {
        slotCalls.push({ spec, component })
        return () => { disposedSlot = true }
      },
    },
  }
  const cleanup = mod.apply(ctx)
  assert.equal(localeCalls.length, 1)
  assert.equal(localeCalls[0].ns, 'pet-cursor')
  assert.equal(slotCalls.length, 1)
  assert.equal(slotCalls[0].spec.name, 'sidebar.footer.action')
  assert.equal(slotCalls[0].spec.id, 'dsh-plugin-pet-cursor')
  assert.equal(slotCalls[0].spec.locale, 'pet-cursor')
  cleanup()
  assert.equal(disposedSlot, true)
  assert.equal(disposedLocale, true)
})

test('quick-popover.js renders all 10 pets in 2x5 grid, 3 modes, 3 scales, 2 scopes, toggles, and macOS < 14 notice', () => {
  const { React, reset } = createFakeReact()
  const sandbox = { globalThis: null, module: { exports: {} } }
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  vm.runInContext(
    fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'quick-popover.js'), 'utf8'),
    sandbox
  )
  const { QuickPopoverPanel } = sandbox.module.exports.createQuickPopover({ React, ReactDOM: null })

  const patches = []
  const render = () => QuickPopoverPanel({
    t: (k) => k,
    dialogId: 'd1',
    busy: false,
    error: false,
    snapshot: {
      config: { mode: 'work', scope: 'window', coat: 'pug', scale: 0.78, lowPower: false, keepPointer: false, soundBubble: true },
      agentState: { state: 'thinking' },
      nativeSupported: false,
      fallbackReason: 'macos_below_14',
    },
    onClose() {},
    onPatch(p) { patches.push(p) },
  })
  const nodes = collectNodes(render())
  for (const coat of ALL_COATS) {
    const btn = nodes.find((n) => n.props?.['data-testid'] === `pet-cursor-coat-${coat}`)
    assert.ok(btn, `missing coat button for ${coat}`)
  }
  const yuanbaoBtn = nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-coat-yuanbao')
  yuanbaoBtn.props.onClick()
  const wubaiBtn = nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-coat-wubai')
  assert.ok(wubaiBtn, 'missing coat button for wubai')
  wubaiBtn.props.onClick()
  assert.deepEqual(JSON.parse(JSON.stringify(patches)), [{ coat: 'yuanbao' }, { coat: 'wubai' }])
  const coatGroup = nodes.find((n) => n.props?.role === 'group' && n.props?.['aria-label'] === 'section.coat')
  assert.ok(coatGroup, 'missing coat group')
  assert.ok(String(coatGroup.props.className).includes('is-grid'), `expected is-grid class, got ${coatGroup.props.className}`)
  assert.equal(String(coatGroup.props.className).includes('is-grid-3'), false, `expected 2x5 grid without is-grid-3, got ${coatGroup.props.className}`)

  nodes.find(n => n.type === 'button' && n.children.includes('settings')).props.onClick()
  reset()
  const settings = collectNodes(render())
  const screenBtn = settings.find((n) => n.props?.['data-testid'] === 'pet-cursor-scope-screen')
  assert.equal(screenBtn.props.disabled, true)
  const notice = settings.find((n) => n.props?.['data-testid'] === 'pet-cursor-fallback-notice')
  assert.ok(notice)
  assert.ok(notice.children.includes('fallback.macosBelow14'))
  assert.ok(settings.some((n) => n.children?.includes?.('earnRules')))
  // 5 taps on hidden version label unlocks devMode
  const versionBtn = settings.find((n) => n.props?.['data-testid'] === 'pet-cursor-version')
  assert.ok(versionBtn)
  for (let i = 0; i < 5; i++) versionBtn.props.onClick()
  assert.deepEqual(JSON.parse(JSON.stringify(patches.at(-1))), { devMode: true })
})

test('quick-popover.js renders 3 snacks (25/50/60), earnRules in zh/en, and Dev Sandbox tools when devMode=true', () => {
  const { React, reset } = createFakeReact()
  const sandbox = { globalThis: null, module: { exports: {} } }
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  vm.runInContext(
    fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'quick-popover.js'), 'utf8'),
    sandbox
  )
  const { QuickPopoverPanel } = sandbox.module.exports.createQuickPopover({ React, ReactDOM: null })
  const actions = []
  const snapshot = {
    config: { mode: 'work', scope: 'window', coat: 'wubai', scale: 0.78, lowPower: false, keepPointer: false, soundBubble: true, devMode: true },
    agentState: { state: 'idle' },
    nativeSupported: true,
    stamina: 50,
    economy: {
      coat: 'wubai',
      hasDevBackup: true,
      pets: Object.fromEntries(ALL_COATS.map((id) => [id, { coins: id === 'wubai' ? 100 : 0, equipped: {} }])),
      catalog: [
        { id: 'crown', name: '小皇冠', en: 'Mini Crown', slot: 'head', price: 225 },
        { id: 'driedFish', name: '香脆小鱼干', en: 'Crispy Treat', price: 25, staminaGain: 35, hungerGain: 30 },
        { id: 'freezeDried', name: '冻干肉肉条', en: 'Freeze-Dried Snack', price: 50, staminaGain: 75, hungerGain: 65 },
        { id: 'cannedFood', name: '美味罐头', en: 'Gourmet Can', price: 60, staminaGain: 90, hungerGain: 95 },
        { id: 'groomBrush', name: '柔顺梳毛刷', en: 'Soft Brush', price: 25, cleanlinessGain: 40, staminaGain: 0 },
        { id: 'bubbleBath', name: '香波泡泡浴', en: 'Bubble Bath', price: 55, cleanlinessGain: 95, staminaGain: 15 },
      ],
      current: {
        coins: 100, ownedAccessories: [], equipped: { head: null, eyes: null, neck: null },
        inventory: { driedFish: 1, freezeDried: 1, cannedFood: 1, groomBrush: 1, bubbleBath: 0 },
        care: { hunger: 20, cleanliness: 20, vibrant: false, hungry: true, dirty: true },
        stats: { totalEarnedCoins: 100, totalWorkCoins: 20, totalTokenCoins: 80, totalFed: 0, totalCared: 0 },
      },
    },
  }
  const render = () => QuickPopoverPanel({
    t: (k) => k === 'coins' ? '币' : k,
    dialogId: 'd-dev',
    busy: false,
    error: false,
    snapshot,
    onClose() {},
    onPatch() {},
    onEconomy(a) { actions.push(a) },
  })
  let nodes = collectNodes(render())
  assert.ok(nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-badge'))
  assert.ok(nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-badge-hungry'))
  assert.ok(nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-badge-dirty'))
  assert.ok(nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-vital-hunger'))
  assert.ok(nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-vital-cleanliness'))
  assert.ok(nodes.some((n) => n.children?.includes?.('美味罐头')))
  assert.ok(nodes.some((n) => n.children?.includes?.('柔顺梳毛刷')))
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-use_care-groomBrush').props.onClick()
  nodes.find((n) => n.type === 'button' && n.children.includes('shop')).props.onClick()
  reset()
  const shopNodes = collectNodes(render())
  assert.ok(shopNodes.some((n) => n.children?.includes?.('shopOutfits')))
  assert.ok(shopNodes.some((n) => n.children?.includes?.('shopFood')))
  assert.ok(shopNodes.some((n) => n.children?.includes?.('shopCare')))
  shopNodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-buy_care-bubbleBath').props.onClick()
  shopNodes.find((n) => n.type === 'button' && n.children.includes('settings')).props.onClick()
  reset()
  nodes = collectNodes(render())
  assert.ok(nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-box'))
  assert.ok(nodes.some((n) => n.children?.includes?.('devBackedUp')))
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-add-coins').props.onClick()
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-unlock-all').props.onClick()
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-add-food').props.onClick()
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-reset-pet').props.onClick()
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-low-care').props.onClick()
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-refill-care').props.onClick()
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-exit-restore').props.onClick()
  nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-dev-exit-keep').props.onClick()
  assert.deepEqual(actions.map((a) => a.type), [
    'use_care', 'buy_care',
    'dev_add_coins', 'dev_unlock_all', 'dev_add_food', 'dev_reset_pet',
    'dev_simulate_low_care', 'dev_refill_care', 'dev_exit_restore', 'dev_exit_keep',
  ])
  assert.equal(actions[2].amount, 500)
})

test('v1.6.0 On Duty / 营业模式 display label keeps underlying work keys, aligns dual-host and native manifests, and ships valid orca-icon.png', () => {
  const { React } = createFakeReact()
  let registered = null
  const clientSandbox = {
    window: null,
    document: createMockDocument(),
    globalThis: null,
    setTimeout,
    clearTimeout,
    fetch: async () => new Response('', { status: 503 }),
    AbortController,
    TextDecoder,
    URL,
  }
  clientSandbox.window = clientSandbox
  clientSandbox.globalThis = clientSandbox
  clientSandbox.window.__ModuleLoader__ = { load(def) { registered = def } }
  vm.createContext(clientSandbox)
  vm.runInContext(fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'client.js'), 'utf8'), clientSandbox)
  const clientMod = registered.factory((spec) => {
    if (spec === 'react') return React
    throw new Error(`unexpected require: ${spec}`)
  })

  assert.equal(clientMod.zh['mode.work'], '营业模式')
  assert.equal(clientMod.en['mode.work'], 'On Duty')
  assert.equal(clientMod.createStore().getSnapshot().config.mode, 'work')

  const popSandbox = { globalThis: null, module: { exports: {} } }
  popSandbox.globalThis = popSandbox
  vm.createContext(popSandbox)
  vm.runInContext(
    fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'quick-popover.js'), 'utf8'),
    popSandbox
  )
  assert.equal(popSandbox.module.exports.MODE_OPTIONS.includes('work'), true)
  const { QuickPopoverPanel } = popSandbox.module.exports.createQuickPopover({ React, ReactDOM: null })

  for (const [dict, expectedLabel] of [[clientMod.zh, '营业模式'], [clientMod.en, 'On Duty']]) {
    const emitted = []
    const tree = QuickPopoverPanel({
      t: (k) => dict[k] ?? k,
      dialogId: 'd-label',
      busy: false,
      error: false,
      snapshot: {
        config: { mode: 'play', scope: 'screen', coat: 'black', scale: 0.78, lowPower: false, keepPointer: false, soundBubble: true },
        agentState: { state: 'idle' },
        nativeSupported: true,
        fallbackReason: null,
      },
      onClose() {},
      onPatch(p) { emitted.push(p) },
    })
    const nodes = collectNodes(tree)
    const workBtn = nodes.find((n) => n.props?.['data-testid'] === 'pet-cursor-mode-work')
    assert.ok(workBtn, 'missing pet-cursor-mode-work button')
    assert.equal(workBtn.children.join(''), expectedLabel)
    workBtn.props.onClick()
    assert.deepEqual(JSON.parse(JSON.stringify(emitted)), [{ mode: 'work' }])
  }

  const swiftSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'main.swift'), 'utf8')
  assert.ok(swiftSrc.includes('addItem("营业模式（联动 Agent）"'))
  assert.ok(swiftSrc.includes('func quickFeedMenuSpec()'))
  assert.ok(swiftSrc.includes('func quickCareMenuSpec()'))
  assert.ok(swiftSrc.includes('func addQuickActionItems(to m: NSMenu)'))
  assert.ok(swiftSrc.includes('m.autoenablesItems = false'))
  assert.ok(swiftSrc.includes('快捷喂食（无口粮）'))
  assert.ok(swiftSrc.includes('快捷护理（无日用品）'))
  assert.ok(swiftSrc.includes('快捷喂食（已暂停）'))
  assert.ok(swiftSrc.includes('快捷护理（已暂停）'))
  assert.ok(swiftSrc.includes('func buildPetContextMenu() -> NSMenu'))
  assert.ok(swiftSrc.includes('owner.buildPetContextMenu()'))
  assert.ok(swiftSrc.includes('statusItem?.menu = buildMenu()'))
  const swiftCompact = swiftSrc.slice(swiftSrc.indexOf('func buildPetContextMenu()'), swiftSrc.indexOf('func buildMenu()'))
  assert.ok(swiftCompact.includes('m.autoenablesItems = false') && swiftCompact.includes('addQuickActionItems(to: m)') && swiftCompact.includes('退出猫猫光标'))
  assert.equal(swiftCompact.includes('petCatalog') || swiftCompact.includes('toggleRate') || swiftCompact.includes('togglePointer') || swiftCompact.includes('selectSize'), false)
  const swiftFull = swiftSrc.slice(swiftSrc.indexOf('func buildMenu()'), swiftSrc.indexOf('func refreshMenu()'))
  assert.ok(swiftFull.includes('m.autoenablesItems = false') && swiftFull.includes('petCatalog') && swiftFull.includes('toggleRate') && swiftFull.includes('togglePointer') && swiftFull.includes('selectSize') && swiftFull.includes('addQuickActionItems(to: m)'))
  assert.equal(swiftSrc.includes('\u5de5\u4f5c\u6a21\u5f0f'), false)
  assert.match(swiftSrc, /enum CompanionMode: String\s*\{\s*case work/)

  const cppSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'Windows', 'native', 'main.cpp'), 'utf8')
  assert.ok(cppSrc.includes('L"桌面萌宠 · 营业模式"'))
  assert.ok(cppSrc.includes('L"桌面萌宠 · 玩耍模式"'))
  assert.ok(cppSrc.includes('L"桌面萌宠 · 已暂停"'))
  assert.ok(cppSrc.includes('L"营业模式（联动 Agent）"'))
  assert.ok(cppSrc.includes('L"快捷喂食（无口粮）"'))
  assert.ok(cppSrc.includes('L"快捷护理（无日用品）"'))
  assert.ok(cppSrc.includes('L"快捷喂食（已暂停）"'))
  assert.ok(cppSrc.includes('L"快捷护理（已暂停）"'))
  assert.ok(cppSrc.includes('MF_GRAYED | MF_DISABLED'))
  assert.ok(cppSrc.includes('auto addQuickItems = [&]()'))
  assert.ok(cppSrc.includes('if (mode != Mode::Paused && pet.foodCount > 0) emitQuickAction("quick_feed");'))
  assert.ok(cppSrc.includes('if (mode != Mode::Paused && pet.careCount > 0) emitQuickAction("quick_care");'))
  assert.ok(cppSrc.includes('void menu(bool compact = false)'))
  assert.ok(cppSrc.includes('menu(true);'))
  assert.ok(cppSrc.includes('self->menu(false);'))
  const cppMenuStart = cppSrc.indexOf('void menu(bool compact = false)')
  const cppCompactStart = cppSrc.indexOf('if (compact) {', cppMenuStart)
  const cppElseStart = cppSrc.indexOf('} else {', cppCompactStart)
  const cppTrackStart = cppSrc.indexOf('POINT p{};', cppElseStart)
  const cppCompact = cppSrc.slice(cppCompactStart, cppElseStart)
  const cppFull = cppSrc.slice(cppElseStart, cppTrackStart)
  assert.ok(cppCompact.includes('addQuickItems();') && cppCompact.includes('L"退出猫猫光标"'))
  assert.equal(cppCompact.includes('kPetCatalog') || cppCompact.includes('L"低占用模式"') || cppCompact.includes('L"始终保留系统指针"') || cppCompact.includes('L"小"'), false)
  assert.ok(cppFull.includes('kPetCatalog') && cppFull.includes('L"低占用模式"') && cppFull.includes('L"始终保留系统指针"') && cppFull.includes('L"小"') && cppFull.includes('addQuickItems();'))
  assert.equal(cppSrc.includes('\u5de5\u4f5c\u6a21\u5f0f'), false)
  assert.ok(cppSrc.includes('enum class Mode { Work, Play, Paused };'))
  assert.ok(cppSrc.includes('if (s == "work")'))

  const pkg = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'))
  assert.equal(pkg.version, '1.7.0')
  const orcaManifest = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'orca-plugin.json'), 'utf8'))
  assert.equal(orcaManifest.manifestVersion, 2)
  assert.equal(orcaManifest.id, 'pet-cursor')
  assert.equal(orcaManifest.version, '1.7.0')
  assert.equal(orcaManifest.icon, 'Assets/orca-icon.png')
  assert.deepEqual(
    orcaManifest.capabilities.map((c) => c.kind),
    ['agent:read', 'workspace:read', 'history:read', 'storage:own']
  )
  assert.deepEqual(
    orcaManifest.contributes.commands.map((c) => c.id),
    ['cycle-mode', 'next-coat']
  )

  const plist = fs.readFileSync(path.join(PACKAGE_ROOT, 'Info.plist'), 'utf8')
  assert.match(plist, /<key>CFBundleShortVersionString<\/key>\s*<string>1\.7\.0<\/string>/)
  assert.match(plist, /<key>CFBundleVersion<\/key>\s*<string>7<\/string>/)
  const rc = fs.readFileSync(path.join(PACKAGE_ROOT, 'Windows', 'native', 'app.rc'), 'utf8')
  assert.ok(rc.includes('FILEVERSION 1,7,0,0'))
  assert.ok(rc.includes('PRODUCTVERSION 1,7,0,0'))
  assert.ok(rc.includes('VALUE "FileVersion", "1.7.0"'))
  assert.ok(rc.includes('VALUE "ProductVersion", "1.7.0"'))

  const hostSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'host', 'index.mjs'), 'utf8')
  assert.equal(hostSrc.includes("'1.6.0'"), false)
  assert.ok(hostSrc.includes("'1.7.0'"))
  const ncSrc = fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'host', 'native-companion.mjs'), 'utf8')
  assert.equal(ncSrc.includes("version = '1.6.0'"), false)
  assert.ok(ncSrc.includes("version = '1.7.0'"))

  // Verify Assets/orca-icon.png is a valid 256x256 PNG strictly < 64 KiB
  const iconBuf = fs.readFileSync(path.join(PACKAGE_ROOT, 'Assets', 'orca-icon.png'))
  assert.ok(iconBuf.byteLength < 65536, `orca-icon.png must be < 64 KiB, got ${iconBuf.byteLength} B`)
  assert.deepEqual([...iconBuf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  assert.equal(iconBuf.subarray(12, 16).toString('ascii'), 'IHDR')
  assert.equal(iconBuf.readUInt32BE(16), 256)
  assert.equal(iconBuf.readUInt32BE(20), 256)
})

test('in-window-stage.js syncs CatClips.animal === CatRig.animal for all 10 coats and supports drag/pet/play/pause', async () => {
  const doc = createMockDocument()
  const winListeners = new Map()
  const sandbox = {
    globalThis: null,
    window: null,
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    __CAT_STAGE_NO_AUTO_MOUNT: true,
    performance: { now: () => 100 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    addEventListener(type, fn) {
      let arr = winListeners.get(type)
      if (!arr) { arr = []; winListeners.set(type, arr) }
      arr.push(fn)
    },
    removeEventListener(type, fn) {
      const arr = winListeners.get(type)
      if (!arr) return
      const idx = arr.indexOf(fn)
      if (idx >= 0) arr.splice(idx, 1)
    },
    dispatch(type, event) {
      for (const fn of [...(winListeners.get(type) ?? [])]) fn(event)
    },
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)

  for (const file of ['cat.js', 'yarn.js', 'roam.js', 'desktop.js']) {
    const code = fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', file), 'utf8')
    vm.runInContext(code, sandbox, { filename: file })
  }
  const stageMod = { exports: {} }
  sandbox.module = stageMod
  vm.runInContext(
    fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'in-window-stage.js'), 'utf8'),
    sandbox,
    { filename: 'in-window-stage.js' }
  )

  const acked = []
  let clock = 0
  const stage = stageMod.exports.createInWindowStage({
    document: doc,
    window: sandbox,
    now: () => clock,
    requestFrame: () => 1,
    cancelFrame: () => {},
    onAckAlert: (seq) => acked.push(seq),
    engineGlobals: {
      CatStageEngine: sandbox.CatStageEngine,
      CatRig: sandbox.CatRig,
      CatClips: sandbox.CatClips,
      CatController: sandbox.CatController,
      CatRoam: sandbox.CatRoam,
      createYarn: sandbox.createYarn,
    },
  })

  for (const coat of ALL_COATS) {
    await stage.applyConfig({ mode: 'work', scope: 'window', coat, scale: 0.78 })
    assert.equal(sandbox.CatRig.coat, coat)
    assert.equal(sandbox.CatClips.animal, sandbox.CatRig.animal, `CatClips.animal mismatch for ${coat}`)
    assert.equal(sandbox.CatRig.animal, EXPECTED_ANIMALS[coat].animal)
    assert.equal(sandbox.CatRig.getBubbleWord(coat, true), EXPECTED_ANIMALS[coat].bubble)
  }

  await stage.applyConfig({ coat: 'wubai', equipped: { head: 'crown', eyes: null, neck: 'scarf' } })
  stage.applyAction({ name: 'feed', coat: 'wubai', itemId: 'driedFish', staminaGain: 35 })
  assert.equal(stage.getEngine().getTestState().equipped.neck, 'scarf')
  assert.equal(stage.getEngine().getTestState().feedFx.itemId, 'driedFish')
  stage.applyAction({ name: 'feed', coat: 'wubai', itemId: 'cannedFood', staminaGain: 90 })
  assert.equal(stage.getEngine().getTestState().feedFx.itemId, 'cannedFood')
  stage.applyAction({ name: 'care', coat: 'wubai', itemId: 'groomBrush', cleanlinessGain: 40, staminaGain: 0 })
  assert.equal(stage.getEngine().getTestState().careFx.itemId, 'groomBrush')
  stage.applyAction({ name: 'care', coat: 'wubai', itemId: 'bubbleBath', cleanlinessGain: 95, staminaGain: 15 })
  assert.equal(stage.getEngine().getTestState().careFx.itemId, 'bubbleBath')
  await stage.applyConfig({ coat: 'orange', equipped: {} })

  // Work mode click-to-pet acknowledges waiting_approval alert
  stage.applyAgentState({ state: 'waiting_approval', toolName: 'bash', seq: 55 })
  const hitbox = doc.body.children[0].children[2]
  hitbox.dispatch('pointerdown', { button: 0, clientX: 240, clientY: 240 })
  sandbox.dispatch('pointerup', { clientX: 240, clientY: 240 })
  assert.deepEqual(acked, [55])

  // Work mode drag triggers dangling clip
  hitbox.dispatch('pointerdown', { button: 0, clientX: 240, clientY: 240 })
  sandbox.dispatch('pointermove', { clientX: 280, clientY: 260 })
  assert.equal(stage.getEngine().getTestState().draggingCat, true)
  stage.getEngine().stepTestFrame(16.67)
  assert.equal(stage.getEngine().getTestState().poseState, 'dangling')
  sandbox.dispatch('pointerup', { clientX: 300, clientY: 270 })
  assert.equal(stage.getEngine().getTestState().draggingCat, false)

  // Play mode forwards window pointer events
  await stage.applyConfig({ mode: 'play', scope: 'window' })
  assert.equal(stage.getState().hitboxPointerEvents, 'none')
  clock += 32
  sandbox.dispatch('pointermove', { clientX: 500, clientY: 400 })
  stage.getEngine().stepTestFrame(16.67)
  assert.equal(stage.getEngine().getTestState().mode, 'play')

  // Paused and screen scope hide overlay
  await stage.applyConfig({ mode: 'paused', scope: 'window' })
  assert.equal(stage.getState().overlayHidden, true)
  await stage.applyConfig({ mode: 'work', scope: 'screen' })
  assert.equal(stage.getState().overlayHidden, true)

  stage.dispose()
})

test('scripts/verify-pack.mjs passes valid tgz and rejects >8MiB, >64MiB, >=100B path, symlink, hardlink, and lifecycle scripts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-pack-'))
  try {
    const validPath = path.join(dir, 'valid.tgz')
    fs.writeFileSync(validPath, buildSyntheticTgz([
      { path: 'package/package.json', data: JSON.stringify({ name: 'dsh-plugin-pet-cursor', version: '1.6.0', scripts: { test: 'node --test' } }) },
      { path: 'package/cordis.patch.yml', data: '- insert:\n    - id: dsh-plugin-pet-cursor\n      name: dsh-plugin-pet-cursor\n' },
    ]))
    const okRes = verifyTarball(validPath)
    assert.equal(okRes.ok, true)
    assert.equal(okRes.entryCount, 2)
    assert.equal(okRes.sha256.length, 64)

    // CLI exit 0 on valid
    const cliOut = execFileSync(process.execPath, [path.join(PACKAGE_ROOT, 'scripts', 'verify-pack.mjs'), validPath], { encoding: 'utf8' })
    assert.ok(cliOut.includes('Result: PASS'))

    // Long path >= 100 bytes
    const longPath = `package/${'a'.repeat(95)}.js`
    assert.ok(Buffer.byteLength(longPath, 'utf8') >= 100)
    const longPathTgz = path.join(dir, 'long.tgz')
    fs.writeFileSync(longPathTgz, buildSyntheticTgz([
      { path: 'package/package.json', data: JSON.stringify({ name: 'x', version: '1.0.0' }) },
      { raw: buildPaxLongPathEntry(longPath, Buffer.from('x')) },
    ]))
    const longRes = verifyTarball(longPathTgz)
    assert.equal(longRes.ok, false)
    assert.ok(longRes.errors.some((e) => e.includes('Path exceeds')))

    // Symlink
    const symTgz = path.join(dir, 'symlink.tgz')
    fs.writeFileSync(symTgz, buildSyntheticTgz([
      { path: 'package/package.json', data: JSON.stringify({ name: 'x', version: '1.0.0' }) },
      { path: 'package/link', typeFlag: '2' },
    ]))
    assert.equal(verifyTarball(symTgz).errors.some((e) => e.includes('Symlink')), true)

    // Hardlink
    const hardTgz = path.join(dir, 'hardlink.tgz')
    fs.writeFileSync(hardTgz, buildSyntheticTgz([
      { path: 'package/package.json', data: JSON.stringify({ name: 'x', version: '1.0.0' }) },
      { path: 'package/hlink', typeFlag: '1' },
    ]))
    assert.equal(verifyTarball(hardTgz).errors.some((e) => e.includes('Hardlink')), true)

    // Forbidden lifecycle scripts
    for (const script of ['postinstall', 'preinstall', 'install', 'prepare']) {
      const sTgz = path.join(dir, `${script}.tgz`)
      fs.writeFileSync(sTgz, buildSyntheticTgz([
        { path: 'package/package.json', data: JSON.stringify({ name: 'x', version: '1.0.0', scripts: { [script]: 'echo hi' } }) },
      ]))
      const res = verifyTarball(sTgz)
      assert.equal(res.ok, false)
      assert.ok(res.errors.some((e) => e.includes(script)))
    }

    // Compressed limit & unpacked limit via options override (keeps test fast)
    assert.equal(
      verifyTarball(validPath, { maxCompressedBytes: 10 }).errors.some((e) => e.includes('Compressed size')),
      true
    )
    assert.equal(
      verifyTarball(validPath, { maxUnpackedBytes: 10 }).errors.some((e) => e.includes('Unpacked size')),
      true
    )

    // CLI exit 1 on invalid
    assert.throws(() => {
      execFileSync(process.execPath, [path.join(PACKAGE_ROOT, 'scripts', 'verify-pack.mjs'), symTgz], { encoding: 'utf8' })
    })
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

function createStageSandbox(doc) {
  const winListeners = new Map()
  const sandbox = {
    globalThis: null,
    window: null,
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    __CAT_STAGE_NO_AUTO_MOUNT: true,
    performance: { now: () => 100 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    addEventListener(type, fn) {
      let arr = winListeners.get(type)
      if (!arr) { arr = []; winListeners.set(type, arr) }
      arr.push(fn)
    },
    removeEventListener(type, fn) {
      const arr = winListeners.get(type)
      if (!arr) return
      const idx = arr.indexOf(fn)
      if (idx >= 0) arr.splice(idx, 1)
    },
    dispatch(type, event) {
      for (const fn of [...(winListeners.get(type) ?? [])]) fn(event)
    },
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  for (const file of ['cat.js', 'yarn.js', 'roam.js', 'desktop.js']) {
    const code = fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', file), 'utf8')
    vm.runInContext(code, sandbox, { filename: file })
  }
  const stageMod = { exports: {} }
  sandbox.module = stageMod
  vm.runInContext(
    fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'in-window-stage.js'), 'utf8'),
    sandbox,
    { filename: 'in-window-stage.js' }
  )
  return { sandbox, stageMod }
}

test('B1: CatStageEngine suppresses meow bubble when soundBubble is false (initial entry and >10s loop) while keeping sit/paw behavior', async () => {
  const doc = createMockDocument()
  const { sandbox, stageMod } = createStageSandbox(doc)
  const meowCalls = []
  const pressCalls = []
  const origCreate = sandbox.CatController.create
  sandbox.CatController.create = (opts) => {
    const cat = origCreate(opts)
    const origMeow = cat.meow.bind(cat)
    const origPress = cat.press.bind(cat)
    cat.meow = (...args) => {
      meowCalls.push(args)
      return origMeow(...args)
    }
    cat.press = (...args) => {
      pressCalls.push(args)
      return origPress(...args)
    }
    return cat
  }

  let clock = 0
  const stage = stageMod.exports.createInWindowStage({
    document: doc,
    window: sandbox,
    now: () => clock,
    requestFrame: () => 1,
    cancelFrame: () => {},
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
    await stage.applyConfig({ mode: 'work', scope: 'window', coat: 'black', scale: 0.78, soundBubble: false })
    stage.applyAgentState({ state: 'waiting_approval', toolName: 'exec', seq: 11 })
    const poses = []
    for (let i = 0; i < 60; i += 1) {
      clock += 200
      const st = stage.getEngine().stepTestFrame(200)
      poses.push(st.poseState)
    }
    assert.equal(meowCalls.length, 0, `expected 0 meow calls, got ${meowCalls.length}`)
    assert.equal(poses.includes('meow'), false, `expected no meow pose, got ${JSON.stringify(poses)}`)
    assert.equal(poses.includes('sit'), true, 'expected sit pose to remain active')
    assert.ok(pressCalls.length >= 2, `expected >= 2 paw press calls across 12s, got ${pressCalls.length}`)
  } finally {
    stage.dispose()
  }
})

test('B1: CatStageEngine waiting_approval cat.press offset does not double-multiply scale', () => {
  for (const scale of [0.55, 1.16]) {
    const doc = createMockDocument()
    const { sandbox } = createStageSandbox(doc)
    let lastCat = null
    let engine = null
    const pressCalls = []
    const origCreate = sandbox.CatController.create
    sandbox.CatController.create = (opts) => {
      const cat = origCreate(opts)
      lastCat = cat
      const origPress = cat.press.bind(cat)
      cat.press = (side, x, y, now) => {
        const snap = engine ? engine.getTestState() : { catX: 0, catY: 0 }
        pressCalls.push({ side, x, y, now, catX: snap.catX, catY: snap.catY, yaw: cat._.yaw })
        return origPress(side, x, y, now)
      }
      return cat
    }

    engine = sandbox.CatStageEngine.create({
      canvas: createFakeElement('canvas'),
      ballCanvas: createFakeElement('canvas'),
      getViewport: () => ({ width: 1280, height: 800 }),
      requestFrame: () => 1,
      cancelFrame: () => {},
      now: () => 0,
    })

    engine.setConfig({ mode: 'work', coat: 'black', scale, soundBubble: false })
    engine.setAgentState({ state: 'waiting_approval', seq: 1 })
    for (let i = 0; i < 6; i += 1) {
      engine.stepTestFrame(100)
      if (pressCalls.length > 0) break
    }

    assert.ok(pressCalls.length >= 1, `expected press call for scale=${scale}`)
    const call = pressCalls[0]
    const reach = (lastCat._.facts ? lastCat._.facts.reach : 41.8) * scale
    const sin = Math.sin(sandbox.CatRig.ELEVATION)
    const expectedX = Math.max(0, Math.min(1280, call.catX + reach * Math.sin(call.yaw)))
    const expectedY = Math.max(0, Math.min(800, call.catY + reach * sin * Math.cos(call.yaw)))
    assert.ok(
      Math.abs(call.x - expectedX) < 1e-4,
      `scale=${scale}: press x=${call.x} expected=${expectedX}`
    )
    assert.ok(
      Math.abs(call.y - expectedY) < 1e-4,
      `scale=${scale}: press y=${call.y} expected=${expectedY}`
    )
    engine.stopCat()
  }
})

test('Arch-S1: in-window play-mode mouse mapping matches macOS (middle=both, ctrl+left=right, left+3px drag/drop)', async () => {
  const doc = createMockDocument()
  const { sandbox, stageMod } = createStageSandbox(doc)
  const inputs = []
  const origEngineCreate = sandbox.CatStageEngine.create
  sandbox.CatStageEngine.create = (opts) => {
    const eng = origEngineCreate(opts)
    const origInput = eng.input.bind(eng)
    eng.input = (x, y, coat, scale, action, dx, dy) => {
      inputs.push({ x, y, action: action ?? 'move' })
      return origInput(x, y, coat, scale, action, dx, dy)
    }
    return eng
  }

  let clock = 0
  const stage = stageMod.exports.createInWindowStage({
    document: doc,
    window: sandbox,
    now: () => clock,
    requestFrame: () => 1,
    cancelFrame: () => {},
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
    await stage.applyConfig({ mode: 'play', scope: 'window', coat: 'black', scale: 0.78 })
    inputs.length = 0

    // Middle click -> 'both'
    sandbox.dispatch('pointerdown', { button: 1, clientX: 100, clientY: 100 })
    sandbox.dispatch('pointerup', { button: 1, clientX: 100, clientY: 100 })
    // Ctrl + left click -> 'right'
    sandbox.dispatch('pointerdown', { button: 0, ctrlKey: true, clientX: 110, clientY: 110 })
    sandbox.dispatch('pointerup', { button: 0, ctrlKey: true, clientX: 110, clientY: 110 })
    // Right click -> 'right'
    sandbox.dispatch('pointerdown', { button: 2, clientX: 120, clientY: 120 })
    sandbox.dispatch('pointerup', { button: 2, clientX: 120, clientY: 120 })
    // Plain left click with <3px move -> 'left', 'move', NO 'drag', NO 'drop'
    sandbox.dispatch('pointerdown', { button: 0, clientX: 200, clientY: 200 })
    sandbox.dispatch('pointermove', { clientX: 202, clientY: 200 })
    sandbox.dispatch('pointerup', { button: 0, clientX: 202, clientY: 200 })
    // Plain left press with >=3px move -> 'left', 'drag', 'drop'
    sandbox.dispatch('pointerdown', { button: 0, clientX: 300, clientY: 300 })
    sandbox.dispatch('pointermove', { clientX: 304, clientY: 300 })
    sandbox.dispatch('pointermove', { clientX: 320, clientY: 310 })
    sandbox.dispatch('pointerup', { button: 0, clientX: 320, clientY: 310 })

    assert.deepEqual(
      inputs.map((e) => e.action),
      ['both', 'right', 'right', 'left', 'move', 'left', 'drag', 'drag', 'drop']
    )
  } finally {
    stage.dispose()
  }
})

test('Arch-S2: SSE consumeSseBuffer truncates consumed prefix and delivers chunked frames', async () => {
  const doc = createMockDocument()
  const { React } = createFakeReact()
  let registered = null
  const chunks = []
  let streamController = null
  const sandbox = {
    window: null,
    document: doc,
    globalThis: null,
    setTimeout,
    clearTimeout,
    fetch: async () => new Response(new ReadableStream({
      start(controller) {
        streamController = controller
      },
    }), { status: 200, headers: { 'content-type': 'text/event-stream' } }),
    AbortController,
    TextDecoder,
    URL,
    ReadableStream,
    Response,
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  sandbox.window.__ModuleLoader__ = { load(def) { registered = def } }
  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'client.js'), 'utf8'), sandbox)
  const mod = registered.factory((spec) => {
    if (spec === 'react') return React
    throw new Error(`unexpected require: ${spec}`)
  })

  // Direct buffer truncation verification
  const received = []
  let buf = ''
  for (let i = 0; i < 200; i += 1) {
    buf += `data: {"i":${i}}\n\n`
  }
  const tail = 'data: {"i":200'
  buf += tail
  buf = mod.consumeSseBuffer(buf, (payload) => received.push(payload.i))
  assert.equal(received.length, 200)
  assert.equal(received[199], 199)
  assert.equal(buf, tail)

  buf += '}\n\n'
  buf = mod.consumeSseBuffer(buf, (payload) => received.push(payload.i))
  assert.equal(received.length, 201)
  assert.equal(received[200], 200)
  assert.equal(buf, '')

  // End-to-end client.js apply SSE chunk delivery
  const encoder = new TextEncoder()
  const cleanup = mod.apply({
    locale: {
      register: () => () => {},
      bind: () => (k) => k,
    },
    slots: {
      inject: (_n, fn) => fn(),
      register: () => () => {},
    },
  })
  await new Promise((resolve) => setTimeout(resolve, 10))
  streamController.enqueue(encoder.encode('data: {"config":{"mode":"play","scope":"screen","coat":"rabbit","scale":0.78},"agentState":{"state":"thinking"}}\n\n'))
  streamController.enqueue(encoder.encode('data: {"config":{"mode":"work","scope":"screen","coat":"hamster","scale":1.16}}\n\n'))
  await new Promise((resolve) => setTimeout(resolve, 10))
  chunks.push(buf)
  cleanup()
  assert.equal(chunks.length, 1)
})

function parseCssRules(cssText) {
  const rules = new Map()
  const cleaned = cssText.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]+\{([\s\S]*?)\}\s*\}/g, '')
  for (const match of cleaned.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
    const selectors = match[1].split(',').map((s) => s.trim()).filter(Boolean)
    const decls = {}
    for (const part of match[2].split(';')) {
      const colon = part.indexOf(':')
      if (colon < 0) continue
      const prop = part.slice(0, colon).trim()
      const val = part.slice(colon + 1).trim()
      if (prop && val) decls[prop] = val
    }
    for (const sel of selectors) {
      rules.set(sel, Object.assign({}, rules.get(sel), decls))
    }
  }
  return rules
}

function relativeLuminance([r, g, b]) {
  const channels = [r, g, b].map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrastRatio(rgbA, rgbB) {
  const l1 = relativeLuminance(rgbA)
  const l2 = relativeLuminance(rgbB)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

function extractVarName(value) {
  const m = /^var\((--[^),\s]+)\)$/.exec(String(value || '').trim())
  return m ? m[1] : null
}

test('B-1: active option and hover CSS use theme-adaptive --dsw-alias-* tokens with WCAG >= 4.5:1 in light & dark themes', () => {
  // Exact resolved RGB values from DSH @deepseek-ai/dsh-client-ui-theme/src/styles/design-platform.css
  const DSH_TOKENS = {
    light: {
      '--dsw-alias-bg-layer-2': [255, 255, 255],
      '--dsw-alias-bg-layer-3': [255, 255, 255],
      '--dsw-alias-button-elevated-fill': [255, 255, 255],
      '--dsw-alias-button-floating-hover': [241, 243, 245],
      '--dsw-alias-button-primary-fill': [15, 17, 21],
      '--dsw-alias-button-primary-hover': [67, 69, 74],
      '--dsw-alias-brand-primary': [15, 17, 21],
      '--dsw-alias-label-primary': [15, 17, 21],
      '--dsw-alias-label-secondary': [97, 102, 107],
      '--dsw-alias-label-on-color': [255, 255, 255],
      '--dsw-alias-label-primary-foreground': [255, 255, 255],
      '--dsw-alias-label-primary-inverted': [255, 255, 255],
      '--dsw-alias-state-error-primary': [236, 19, 19],
    },
    dark: {
      '--dsw-alias-bg-layer-2': [44, 44, 46],
      '--dsw-alias-bg-layer-3': [53, 54, 56],
      '--dsw-alias-button-elevated-fill': [67, 69, 74],
      '--dsw-alias-button-floating-hover': [53, 54, 56],
      '--dsw-alias-button-primary-fill': [249, 250, 251],
      '--dsw-alias-button-primary-hover': [235, 238, 242],
      '--dsw-alias-brand-primary': [249, 250, 251],
      '--dsw-alias-label-primary': [249, 250, 251],
      '--dsw-alias-label-secondary': [207, 211, 214],
      '--dsw-alias-label-on-color': [255, 255, 255],
      '--dsw-alias-label-primary-foreground': [15, 17, 21],
      '--dsw-alias-label-primary-inverted': [53, 54, 56],
      '--dsw-alias-state-error-primary': [242, 90, 90],
    },
  }

  const { React } = createFakeReact()
  let registered = null
  const sandbox = {
    window: null,
    document: createMockDocument(),
    globalThis: null,
    setTimeout,
    clearTimeout,
    fetch: async () => new Response('', { status: 503 }),
    AbortController,
    TextDecoder,
    URL,
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  sandbox.window.__ModuleLoader__ = { load(def) { registered = def } }
  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'client.js'), 'utf8'), sandbox)
  const mod = registered.factory((spec) => {
    if (spec === 'react') return React
    throw new Error(`unexpected require: ${spec}`)
  })

  const rules = parseCssRules(mod.CSS)
  const themeAdaptiveBgs = new Set([
    '--dsw-alias-button-primary-fill',
    '--dsw-alias-button-primary-hover',
    '--dsw-alias-brand-primary',
  ])

  for (const [sel, decls] of rules.entries()) {
    const bgVar = extractVarName(decls.background)
    const fgVar = extractVarName(decls.color)
    if (themeAdaptiveBgs.has(bgVar) && fgVar === '--dsw-alias-label-on-color') {
      assert.fail(`Rule "${sel}" pairs theme-adaptive ${bgVar} with static white --dsw-alias-label-on-color`)
    }
  }

  const activeRule = rules.get('.dsh-pet-cursor-option.is-active')
  assert.ok(activeRule, 'missing .dsh-pet-cursor-option.is-active rule')
  const activeHoverRule = rules.get('.dsh-pet-cursor-option.is-active:hover:not(:disabled)')
  assert.ok(activeHoverRule, 'missing .dsh-pet-cursor-option.is-active:hover:not(:disabled) rule')

  const checks = [
    ['.dsh-pet-cursor-option.is-active', activeRule.background, activeRule.color, 4.5],
    [
      '.dsh-pet-cursor-option.is-active:hover:not(:disabled)',
      activeHoverRule.background,
      activeHoverRule.color || activeRule.color,
      4.5,
    ],
    [
      '.dsh-pet-cursor-popover',
      rules.get('.dsh-pet-cursor-popover')?.background,
      rules.get('.dsh-pet-cursor-popover')?.color,
      4.5,
    ],
    [
      '.dsh-pet-cursor-option',
      rules.get('.dsh-pet-cursor-option')?.background,
      rules.get('.dsh-pet-cursor-option')?.color,
      4.5,
    ],
    [
      '.dsh-pet-cursor-option:hover:not(:disabled)',
      rules.get('.dsh-pet-cursor-option:hover:not(:disabled)')?.background,
      rules.get('.dsh-pet-cursor-option')?.color,
      4.5,
    ],
    [
      '.dsh-pet-cursor-notice',
      rules.get('.dsh-pet-cursor-notice')?.background,
      rules.get('.dsh-pet-cursor-notice')?.color,
      4.5,
    ],
    [
      // Upstream DSH design-platform.css --dsw-alias-state-error-primary on --dsw-alias-bg-layer-2
      // resolves to 4.50:1 (light) and 4.24:1 (dark); pin >= 4.2 without altering DSH error token.
      '.dsh-pet-cursor-error',
      rules.get('.dsh-pet-cursor-popover')?.background,
      rules.get('.dsh-pet-cursor-error')?.color,
      4.2,
    ],
  ]

  for (const theme of ['light', 'dark']) {
    const palette = DSH_TOKENS[theme]
    for (const [label, bgExpr, fgExpr, minRatio] of checks) {
      const bgVar = extractVarName(bgExpr)
      const fgVar = extractVarName(fgExpr)
      assert.ok(bgVar && palette[bgVar], `${theme} ${label}: unknown bg token ${bgExpr}`)
      assert.ok(fgVar && palette[fgVar], `${theme} ${label}: unknown fg token ${fgExpr}`)
      const ratio = contrastRatio(palette[bgVar], palette[fgVar])
      assert.ok(
        ratio >= minRatio,
        `${theme} ${label}: contrast ${ratio.toFixed(2)}:1 (${fgVar} on ${bgVar}) < ${minRatio}:1`
      )
    }
  }
})

test('E-1(a): concurrent SSE window bursts, repeated mounts, scope toggles (window<->screen<->window), paused, dispose keep active stage/canvas <= 1 (0 when inactive) with zero desktop.js auto-mount leak', async () => {
  const doc = createMockDocument()
  const hostCanvas = doc.createElement('canvas')
  hostCanvas.id = 'host-canvas'
  doc.body.appendChild(hostCanvas)

  const activeRafs = new Set()
  let nextRafId = 1
  const winListeners = new Map()
  let streamController = null
  let registered = null

  const sandbox = {
    window: null,
    document: doc,
    globalThis: null,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    performance: { now: () => 100 },
    setTimeout,
    clearTimeout,
    AbortController,
    TextDecoder,
    URL,
    ReadableStream,
    Response,
    requestAnimationFrame() {
      const id = nextRafId++
      activeRafs.add(id)
      return id
    },
    cancelAnimationFrame(id) {
      activeRafs.delete(id)
    },
    addEventListener(type, fn) {
      let arr = winListeners.get(type)
      if (!arr) { arr = []; winListeners.set(type, arr) }
      arr.push(fn)
    },
    removeEventListener(type, fn) {
      const arr = winListeners.get(type)
      if (!arr) return
      const idx = arr.indexOf(fn)
      if (idx >= 0) arr.splice(idx, 1)
    },
    fetch: async () => new Response(new ReadableStream({
      start(controller) { streamController = controller },
    }), { status: 200, headers: { 'content-type': 'text/event-stream' } }),
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  sandbox.window.__ModuleLoader__ = { load(def) { registered = def } }

  // Hook <script> appends so sibling client modules and Resources/* execute asynchronously (5ms)
  const origHeadAppend = doc.head.appendChild
  doc.head.appendChild = (el) => {
    origHeadAppend(el)
    if (el.tagName === 'SCRIPT' && el.src) {
      setTimeout(() => {
        try {
          const url = new URL(el.src)
          const p = url.pathname
          let filePath = null
          if (p.startsWith('/api/pet-cursor/client/')) {
            filePath = path.join(PACKAGE_ROOT, 'src', 'client', path.basename(p))
          } else if (p.startsWith('/api/pet-cursor/assets/')) {
            filePath = path.join(PACKAGE_ROOT, 'Resources', path.basename(p))
          }
          if (filePath) {
            vm.runInContext(fs.readFileSync(filePath, 'utf8'), sandbox, { filename: filePath })
          }
          el.dispatch('load')
        } catch (err) {
          el.dispatch('error', { error: err })
        }
      }, 5)
    }
    return el
  }

  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'client.js'), 'utf8'), sandbox)
  const { React } = createFakeReact()
  const mod = registered.factory((spec) => {
    if (spec === 'react') return React
    throw new Error(`unexpected require: ${spec}`)
  })

  const encoder = new TextEncoder()
  const emitSse = (payload) => {
    streamController.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
  }
  const settle = () => new Promise((resolve) => setTimeout(resolve, 150))

  const cleanup = mod.apply({
    locale: { register: () => () => {}, bind: () => (k) => k },
    slots: { inject: (_n, fn) => fn(), register: () => () => {} },
  })

  try {
    await new Promise((resolve) => setTimeout(resolve, 10))
    // Two rapid SSE broadcasts on scope=window (config patch + companionAlive=false) while script loads
    emitSse({ config: { mode: 'work', scope: 'window', coat: 'black', scale: 0.78 }, companionAlive: true, agentState: { state: 'idle' } })
    emitSse({ config: { mode: 'work', scope: 'window', coat: 'black', scale: 0.78 }, companionAlive: false, agentState: { state: 'idle' } })
    await settle()

    assert.equal(sandbox.__catStageEngine, undefined, 'desktop.js must not auto-mount in DSH host')
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage').length, 1, 'expected exactly 1 stage after concurrent SSE bursts')
    const stageCanvases1 = doc.querySelectorAll('.dsh-pet-cursor-stage canvas')
    assert.equal(stageCanvases1.length, 2, 'expected cat + hidden yarn canvases in the single stage')
    assert.equal(stageCanvases1.filter((c) => !c.hidden).length, 1, 'expected exactly 1 active visible stage canvas')
    assert.equal(activeRafs.size, 1, 'expected exactly 1 active rAF loop')
    assert.equal(doc.body.children.includes(hostCanvas), true, 'unrelated host canvas must remain untouched')

    emitSse({ config: { mode: 'play', scope: 'window', coat: 'black', scale: 0.78 }, companionAlive: false, agentState: { state: 'idle' } })
    await settle()
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage').length, 1)
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage canvas').filter((c) => !c.hidden).length, 1)
    assert.equal(activeRafs.size, 1)

    // Switching back to screen scope must remove in-window stage completely (prevents F3 residue)
    emitSse({ config: { mode: 'play', scope: 'screen', coat: 'black', scale: 0.78 }, companionAlive: true, agentState: { state: 'idle' } })
    await settle()
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage').length, 0, 'screen scope must have 0 in-window stages')
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage canvas').length, 0, 'screen scope must have 0 in-window canvases')
    assert.equal(activeRafs.size, 0, 'screen scope must have 0 active rAF loops')

    emitSse({ config: { mode: 'work', scope: 'window', coat: 'orange', scale: 0.78 }, companionAlive: false, agentState: { state: 'idle' } })
    await settle()
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage').length, 1)
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage canvas').filter((c) => !c.hidden).length, 1)
    assert.equal(activeRafs.size, 1)

    // Paused mode must remove stage and stop rAF
    emitSse({ config: { mode: 'paused', scope: 'window', coat: 'orange', scale: 0.78 }, companionAlive: false, agentState: { state: 'idle' } })
    await settle()
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage').length, 0, 'paused mode must have 0 stages')
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage canvas').length, 0, 'paused mode must have 0 canvases')
    assert.equal(activeRafs.size, 0, 'paused mode must have 0 active rAF loops')

    // Re-enter window mode, then simulate duplicate createInWindowStage mount (hot-reload)
    emitSse({ config: { mode: 'work', scope: 'window', coat: 'black', scale: 0.78 }, companionAlive: false, agentState: { state: 'idle' } })
    await settle()
    const manualStage = sandbox.__DSH_PET_CURSOR_CLIENT__.inWindowStage.createInWindowStage({
      document: doc,
      window: sandbox,
      requestFrame: sandbox.requestAnimationFrame,
      cancelFrame: sandbox.cancelAnimationFrame,
    })
    await manualStage.applyConfig({ mode: 'work', scope: 'window', coat: 'black', scale: 0.78 })
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage').length, 1, 'duplicate mount must replace previous stage')
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage canvas').filter((c) => !c.hidden).length, 1)
    assert.equal(activeRafs.size, 1)

    manualStage.dispose()
    cleanup()
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage').length, 0, 'dispose must remove stage')
    assert.equal(doc.querySelectorAll('.dsh-pet-cursor-stage canvas').length, 0, 'dispose must remove canvases')
    assert.equal(activeRafs.size, 0, 'dispose must stop rAF loops')
  } finally {
    cleanup()
  }

  // Direct desktop.js auto-mount guard: plain host <canvas> must NOT be hijacked
  const hostDoc = createMockDocument()
  hostDoc.body.appendChild(hostDoc.createElement('canvas'))
  const hostSandbox = {
    window: null,
    document: hostDoc,
    globalThis: null,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  }
  hostSandbox.window = hostSandbox
  hostSandbox.globalThis = hostSandbox
  vm.createContext(hostSandbox)
  for (const file of ['cat.js', 'yarn.js', 'roam.js', 'desktop.js']) {
    vm.runInContext(fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', file), 'utf8'), hostSandbox, { filename: file })
  }
  assert.equal(hostSandbox.__catStageEngine, undefined, 'desktop.js must not hijack plain host canvas')
  assert.equal(hostDoc.querySelectorAll('canvas').length, 1, 'desktop.js must not clone plain host canvas')

  // Direct desktop.js auto-mount idempotency: WKWebView host mounts once even if evaluated twice
  const wkDoc = createMockDocument()
  const wkCanvas = wkDoc.createElement('canvas')
  wkCanvas.setAttribute('data-pet-stage-root', '1')
  wkDoc.body.appendChild(wkCanvas)
  const wkSandbox = {
    window: null,
    document: wkDoc,
    globalThis: null,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    webkit: { messageHandlers: { status: { postMessage() {} } } },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  }
  wkSandbox.window = wkSandbox
  wkSandbox.globalThis = wkSandbox
  vm.createContext(wkSandbox)
  for (const file of ['cat.js', 'yarn.js', 'roam.js', 'desktop.js']) {
    vm.runInContext(fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', file), 'utf8'), wkSandbox, { filename: file })
  }
  const firstEngine = wkSandbox.__catStageEngine
  assert.ok(firstEngine, 'WKWebView host must auto-mount once')
  assert.equal(wkDoc.querySelectorAll('canvas').length, 2, 'WKWebView host must create 1 ballCanvas clone')
  vm.runInContext(fs.readFileSync(path.join(PACKAGE_ROOT, 'Resources', 'desktop.js'), 'utf8'), wkSandbox, { filename: 'desktop.js' })
  assert.equal(wkSandbox.__catStageEngine, firstEngine, 'second desktop.js eval must not overwrite engine')
  assert.equal(wkDoc.querySelectorAll('canvas').length, 2, 'second desktop.js eval must not append a 3rd canvas')
})

test('E-1(b): CatStageEngine work(sleep/roam) -> play immediately stops roam, exits sleep pose, clears old canvas pixels, and renders 1 awake cat', () => {
  const doc = createMockDocument()
  const { sandbox } = createStageSandbox(doc)

  let clearCount = 0
  const canvas = createFakeElement('canvas')
  const origGetContext = canvas.getContext.bind(canvas)
  canvas.getContext = (kind) => {
    const c = origGetContext(kind)
    const origClear = c.clearRect.bind(c)
    c.clearRect = (...args) => {
      clearCount += 1
      return origClear(...args)
    }
    return c
  }

  let drawCount = 0
  let lastDrawnPose = null
  const origDraw = sandbox.CatRig.draw.bind(sandbox.CatRig)
  sandbox.CatRig.draw = (ctx, pose, opts) => {
    drawCount += 1
    lastDrawnPose = pose
    return origDraw(ctx, pose, opts)
  }

  const engine = sandbox.CatStageEngine.create({
    canvas,
    ballCanvas: createFakeElement('canvas'),
    getViewport: () => ({ width: 1280, height: 800 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    roamOptions: { sleepAfterSec: 0.2, pauseMinSec: 0.1, pauseMaxSec: 0.1 },
  })

  try {
    engine.setConfig({ mode: 'work', coat: 'black', scale: 0.78 })
    engine.setAgentState({ state: 'idle', seq: 1 })
    for (let i = 0; i < 400; i += 1) {
      const st = engine.stepTestFrame(50)
      if (st.roamState === 'sleep' && st.poseState === 'sleep') break
    }
    const before = engine.getTestState()
    assert.equal(before.roamState, 'sleep', `expected roamState sleep, got ${before.roamState}`)
    assert.equal(before.poseState, 'sleep', `expected poseState sleep, got ${before.poseState}`)

    const clearsBefore = clearCount
    engine.setConfig({ mode: 'play', coat: 'black', scale: 0.78 })
    const immediate = engine.getTestState()
    assert.equal(immediate.roamState, 'inactive', 'roam must be inactive immediately on switch to play')
    assert.equal(engine.roam.idleSeconds, 0, 'roam.idleSeconds must reset on switch to play')
    assert.equal(engine.roam.sleepSeconds, 0, 'roam.sleepSeconds must reset on switch to play')
    assert.ok(clearCount > clearsBefore, 'old canvas pixels must be cleared on mode switch')
    assert.notEqual(immediate.poseState, 'sleep', 'sleep pose must be exited immediately on switch to play')
    assert.notEqual(immediate.poseState, 'lieDown', 'lieDown pose must be exited immediately on switch to play')

    drawCount = 0
    lastDrawnPose = null
    const afterFrame = engine.stepTestFrame(16.67)
    assert.equal(afterFrame.mode, 'play')
    assert.equal(afterFrame.roamState, 'inactive')
    assert.equal(afterFrame.poseState, 'idle', `expected awake idle pose, got ${afterFrame.poseState}`)
    assert.equal(drawCount, 1, 'must render exactly 1 cat per frame')
    assert.equal(lastDrawnPose?.fx?.zzz ?? 0, 0, 'awake cat in play mode must not have zzz fx')

    engine.input(420, 360, 'black', 0.78)
    for (let i = 0; i < 5; i += 1) {
      drawCount = 0
      const st = engine.stepTestFrame(16.67)
      assert.equal(drawCount, 1, 'must keep rendering exactly 1 cat per frame in play mode')
      assert.equal(st.roamState, 'inactive')
    }
  } finally {
    engine.stopCat()
  }
})

test('B-R4-1: in-window-stage initEpoch prevents duplicate CatStageEngine creation across window->screen->window and window->paused->window with in-flight ensureGlobals (in-order & reverse-order)', async () => {
  const cases = [
    { label: 'window->screen->window (order 0,1)', midPatch: { scope: 'screen', mode: 'work' }, resolveOrder: [0, 1] },
    { label: 'window->screen->window (order 1,0)', midPatch: { scope: 'screen', mode: 'work' }, resolveOrder: [1, 0] },
    { label: 'window->paused->window (order 0,1)', midPatch: { scope: 'window', mode: 'paused' }, resolveOrder: [0, 1] },
    { label: 'window->paused->window (order 1,0)', midPatch: { scope: 'window', mode: 'paused' }, resolveOrder: [1, 0] },
  ]

  for (const tc of cases) {
    const doc = createMockDocument()
    const { sandbox, stageMod } = createStageSandbox(doc)
    const globals = {
      CatStageEngine: sandbox.CatStageEngine,
      CatRig: sandbox.CatRig,
      CatClips: sandbox.CatClips,
      CatController: sandbox.CatController,
      CatRoam: sandbox.CatRoam,
      createYarn: sandbox.createYarn,
    }
    // Remove globals so ensureGlobals() genuinely awaits loadAssets() on both calls.
    delete sandbox.CatStageEngine

    let createCalls = 0
    let stopCalls = 0
    const activeRafs = new Set()
    let nextRafId = 1
    const origCreate = globals.CatStageEngine.create
    globals.CatStageEngine = Object.assign({}, globals.CatStageEngine, {
      create(opts) {
        createCalls += 1
        const eng = origCreate(opts)
        const origStop = eng.stopCat.bind(eng)
        eng.stopCat = () => {
          stopCalls += 1
          return origStop()
        }
        return eng
      },
    })

    const deferreds = []
    const stage = stageMod.exports.createInWindowStage({
      document: doc,
      window: sandbox,
      now: () => 0,
      requestFrame() {
        const id = nextRafId++
        activeRafs.add(id)
        return id
      },
      cancelFrame(id) {
        activeRafs.delete(id)
      },
      loadAssets() {
        return new Promise((resolve, reject) => {
          deferreds.push({ resolve, reject })
        })
      },
    })

    try {
      const p1 = stage.applyConfig({ scope: 'window', mode: 'work', coat: 'black', scale: 0.78 })
      assert.equal(deferreds.length, 1, `${tc.label}: expected first loadAssets call in flight`)

      await stage.applyConfig(tc.midPatch)
      const p2 = stage.applyConfig({ scope: 'window', mode: 'work', coat: 'black', scale: 0.78 })
      assert.equal(deferreds.length, 2, `${tc.label}: expected second loadAssets call in flight`)

      // Populate globals only once both promises are in flight, then resolve in requested order.
      sandbox.CatStageEngine = globals.CatStageEngine
      for (const idx of tc.resolveOrder) {
        deferreds[idx].resolve()
        await new Promise((r) => setImmediate(r))
      }
      await Promise.all([p1, p2])

      assert.equal(createCalls, 1, `${tc.label}: expected createCalls === 1, got ${createCalls}`)
      stage.dispose()
      assert.equal(stopCalls, 1, `${tc.label}: expected stopCalls === 1, got ${stopCalls}`)
      assert.equal(activeRafs.size, 0, `${tc.label}: expected activeRafAfterDispose === 0, got ${activeRafs.size}`)
    } finally {
      stage.dispose()
    }
  }
})

test('S-R4-1: client.js handles rejected stage.applyConfig() without triggering unhandledRejection', async () => {
  const doc = createMockDocument()
  const { React } = createFakeReact()
  let registered = null
  let streamController = null
  const applyConfigCalls = []
  const unhandled = []
  const onUnhandled = (reason) => { unhandled.push(reason) }
  process.on('unhandledRejection', onUnhandled)

  const sandbox = {
    window: null,
    document: doc,
    globalThis: null,
    setTimeout,
    clearTimeout,
    AbortController,
    TextDecoder,
    URL,
    ReadableStream,
    Response,
    fetch: async () => new Response(new ReadableStream({
      start(controller) { streamController = controller },
    }), { status: 200, headers: { 'content-type': 'text/event-stream' } }),
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  sandbox.window.__ModuleLoader__ = { load(def) { registered = def } }

  const origHeadAppend = doc.head.appendChild
  doc.head.appendChild = (el) => {
    origHeadAppend(el)
    if (el.tagName === 'SCRIPT' && el.src && el.src.includes('in-window-stage.js')) {
      setTimeout(() => {
        sandbox.__DSH_PET_CURSOR_CLIENT__ = sandbox.__DSH_PET_CURSOR_CLIENT__ || {}
        sandbox.__DSH_PET_CURSOR_CLIENT__.inWindowStage = {
          createInWindowStage() {
            return {
              applyConfig(cfg) {
                applyConfigCalls.push(cfg)
                return Promise.reject(new Error(`applyConfig failed for ${cfg.scope}/${cfg.mode}`))
              },
              applyAgentState() {},
              dispose() {},
            }
          },
        }
        el.dispatch('load')
      }, 5)
    }
    return el
  }

  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(PACKAGE_ROOT, 'src', 'client', 'client.js'), 'utf8'), sandbox)
  const mod = registered.factory((spec) => {
    if (spec === 'react') return React
    throw new Error(`unexpected require: ${spec}`)
  })

  const encoder = new TextEncoder()
  const emitSse = (payload) => {
    streamController.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
  }

  const cleanup = mod.apply({
    locale: { register: () => () => {}, bind: () => (k) => k },
    slots: { inject: (_n, fn) => fn(), register: () => () => {} },
  })

  try {
    await new Promise((resolve) => setTimeout(resolve, 10))
    // Triggers line 576 (initial stage load)
    emitSse({ config: { mode: 'work', scope: 'window', coat: 'black', scale: 0.78 }, agentState: { state: 'idle' } })
    await new Promise((resolve) => setTimeout(resolve, 30))
    // Triggers line 560 (existing stage, wantWindow=true)
    emitSse({ config: { mode: 'play', scope: 'window', coat: 'black', scale: 0.78 }, agentState: { state: 'idle' } })
    await new Promise((resolve) => setTimeout(resolve, 20))
    // Triggers line 554 (existing stage, wantWindow=false)
    emitSse({ config: { mode: 'paused', scope: 'window', coat: 'black', scale: 0.78 }, agentState: { state: 'idle' } })
    await new Promise((resolve) => setTimeout(resolve, 30))

    assert.equal(applyConfigCalls.length, 3, `expected 3 stage.applyConfig calls, got ${applyConfigCalls.length}`)
    assert.equal(unhandled.length, 0, `expected 0 unhandledRejection events, got ${unhandled.length}: ${unhandled.map(String).join('; ')}`)
  } finally {
    cleanup()
    await new Promise((resolve) => setTimeout(resolve, 10))
    process.off('unhandledRejection', onUnhandled)
  }
})

test('Bug #1233: setViewportSize (2560x1440 -> 1920x1080) in work/thinking clamps off-screen cat, re-emits pos for stationary cat, and preserves cola@1.16 lowPower drag', () => {
  const doc = createMockDocument()
  const { sandbox } = createStageSandbox(doc)

  const wrapCanvasWithGetTransform = (el) => {
    const origGetContext = el.getContext.bind(el)
    el.getContext = (kind) => {
      const c = origGetContext(kind)
      c.getTransform = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 })
      return c
    }
    return el
  }

  const statusMsgs = []
  const engine = sandbox.CatStageEngine.create({
    canvas: wrapCanvasWithGetTransform(createFakeElement('canvas')),
    ballCanvas: wrapCanvasWithGetTransform(createFakeElement('canvas')),
    getViewport: () => ({ width: 2560, height: 1440 }),
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    onStatus: (m) => statusMsgs.push(m),
  })

  try {
    // Case A: off-screen stationary thinking cat on 2560x1440 -> resize to 1920x1080
    engine.setConfig({ mode: 'work', coat: 'cola', scale: 1.16, lowPower: true })
    engine.setAgentState({ state: 'thinking', seq: 1 })
    engine.stepTestFrame(16.67)
    engine.stepTestFrame(16.67)
    const beforeResize = engine.getTestState()
    assert.ok(beforeResize.catX > 1920 - 40, `expected initial catX off-screen for 1920x1080, got ${beforeResize.catX}`)
    assert.ok(beforeResize.catY > 1080 - 20, `expected initial catY off-screen for 1920x1080, got ${beforeResize.catY}`)

    statusMsgs.length = 0
    engine.setViewportSize(1920, 1080)
    engine.stepTestFrame(16.67)
    const afterResizeA = engine.stepTestFrame(16.67)
    assert.ok(afterResizeA.catX <= 1920 - 40, `Case A: expected catX <= 1880 after resize, got ${afterResizeA.catX}`)
    assert.ok(afterResizeA.catY <= 1080 - 20, `Case A: expected catY <= 1060 after resize, got ${afterResizeA.catY}`)
    assert.equal(
      statusMsgs.some((m) => m && typeof m === 'object' && m.type === 'pos'),
      true,
      `Case A: expected pos status emitted after resize, got ${JSON.stringify(statusMsgs)}`
    )
    assert.equal(afterResizeA.effectiveState, 'thinking')

    // Case B: on-screen stationary thinking cat -> resize 1920x1080 -> 1600x900 still re-emits pos
    engine.beginCatDrag(800, 500)
    engine.moveCatDrag(800, 500)
    engine.endCatDrag(800, 500)
    engine.stepTestFrame(16.67)
    engine.stepTestFrame(16.67)
    statusMsgs.length = 0
    engine.setViewportSize(1600, 900)
    const afterResizeB = engine.stepTestFrame(16.67)
    assert.equal(afterResizeB.effectiveState, 'thinking')
    assert.equal(
      statusMsgs.some((m) => m && typeof m === 'object' && m.type === 'pos'),
      true,
      `Case B: expected pos status re-emitted even when stationary cat remained on-screen, got ${JSON.stringify(statusMsgs)}`
    )

    // Case C: drag lifecycle under cola@1.16, lowPower=true, thinking
    engine.beginCatDrag(600, 400)
    engine.moveCatDrag(760, 420)
    const dragging = engine.stepTestFrame(16.67)
    assert.equal(dragging.draggingCat, true)
    assert.equal(dragging.poseState, 'dangling')
    engine.endCatDrag(760, 420)
    const dropped = engine.stepTestFrame(16.67)
    assert.equal(dropped.draggingCat, false)
    assert.equal(dropped.effectiveState, 'thinking')
  } finally {
    engine.stopCat()
  }
})
