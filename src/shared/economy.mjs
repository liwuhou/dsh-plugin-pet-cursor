import { COATS, resolveSharedConfigPath } from './shared-config.mjs'
import path from 'node:path'

export const ACCESSORIES = Object.freeze([
  { id: 'santaHat', name: '圣诞帽', en: 'Santa Hat', slot: 'head', price: 150 },
  { id: 'crown', name: '小皇冠', en: 'Mini Crown', slot: 'head', price: 225 },
  { id: 'sunglasses', name: '酷墨镜', en: 'Cool Shades', slot: 'eyes', price: 125 },
  { id: 'bowtie', name: '小领结', en: 'Bow Tie', slot: 'neck', price: 100 },
  { id: 'scarf', name: '温暖围巾', en: 'Cozy Scarf', slot: 'neck', price: 188 },
].map(Object.freeze))
export const FOOD_ITEMS = Object.freeze([
  { id: 'driedFish', name: '香脆小鱼干', en: 'Crispy Treat', price: 25, staminaGain: 35, hungerGain: 30 },
  { id: 'freezeDried', name: '冻干肉肉条', en: 'Freeze-Dried Snack', price: 50, staminaGain: 75, hungerGain: 65 },
  { id: 'cannedFood', name: '美味罐头', en: 'Gourmet Can', price: 60, staminaGain: 90, hungerGain: 95 },
].map(Object.freeze))
export const CARE_ITEMS = Object.freeze([
  { id: 'groomBrush', name: '柔顺梳毛刷', en: 'Soft Brush', price: 25, cleanlinessGain: 40, staminaGain: 0 },
  { id: 'bubbleBath', name: '香波泡泡浴', en: 'Bubble Bath', price: 55, cleanlinessGain: 95, staminaGain: 15 },
].map(Object.freeze))
export const CARE_DEFAULTS = Object.freeze({
  hungerDecayPerHour: 4.5,
  cleanlinessDecayPerHour: 3.0,
  offlineThresholdSec: 120,
  slowDecayFactor: 0.25,
  offlineFloor: 20,
  vibrantThreshold: 70,
  alertThreshold: 30,
  vibrantMultiplier: 1.2,
})
export const SHOP_CATALOG = Object.freeze([...ACCESSORIES, ...FOOD_ITEMS, ...CARE_ITEMS])
const SLOTS = ['head', 'eyes', 'neck']
const SHOP = [
  'buy_accessory', 'buy_food', 'buy_care',
  'equip_accessory', 'unequip_slot', 'unequip_all',
  'feed_pet', 'use_care', 'quick_feed', 'quick_care',
]
const DEV_ACTIONS = [
  'dev_add_coins', 'dev_unlock_all', 'dev_add_food', 'dev_add_supplies',
  'dev_simulate_low_care', 'dev_refill_care', 'dev_reset_pet',
  'dev_exit_restore', 'dev_exit_keep',
]
export const isShopAction = action => SHOP.includes(action?.type)
export const isDevAction = action => DEV_ACTIONS.includes(action?.type)
export const isClientEconomyAction = action => isShopAction(action) || isDevAction(action)
export const resolveDevBackupPath = economyPath => `${economyPath}.real.bak.json`
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0
const roundCare = n => Math.round(Math.max(0, Math.min(100, n)) * 100000) / 100000
const careValue = (n, fallback = 100) => typeof n === 'number' && Number.isFinite(n) ? roundCare(n) : fallback
const validId = key => typeof key === 'string' && key.length > 0 && key.length <= 256
const bounded = (obj, n) => Object.fromEntries(Object.entries(obj)
  .sort((a, b) => a[1].updatedAt - b[1].updatedAt).slice(-n))

export function computeCareState(care) {
  const hunger = careValue(care?.hunger, 100)
  const cleanliness = careValue(care?.cleanliness, 100)
  return {
    hunger: Math.round(hunger * 100) / 100,
    cleanliness: Math.round(cleanliness * 100) / 100,
    vibrant: hunger >= CARE_DEFAULTS.vibrantThreshold && cleanliness >= CARE_DEFAULTS.vibrantThreshold,
    hungry: hunger < CARE_DEFAULTS.alertThreshold,
    dirty: cleanliness < CARE_DEFAULTS.alertThreshold,
  }
}

export function computeSuppliesSummary(inventory) {
  const foodCount = FOOD_ITEMS.reduce((sum, item) => sum + count(inventory?.[item.id]), 0)
  const careCount = CARE_ITEMS.reduce((sum, item) => sum + count(inventory?.[item.id]), 0)
  return { foodCount, careCount }
}

export function resolveSharedEconomyPath({ economyPath, env = process.env, homeDir } = {}) {
  const file = economyPath || env.PET_CURSOR_ECONOMY_PATH
  if (file) return resolveSharedConfigPath({ configPath: file, homeDir, env: {} })
  return path.join(path.dirname(resolveSharedConfigPath({ homeDir, env: {} })), 'economy.json')
}

function wallet(raw, now) {
  const ownedAccessories = ACCESSORIES.filter(a => Array.isArray(raw?.ownedAccessories)
    && raw.ownedAccessories.includes(a.id)).map(a => a.id)
  const equipped = {}
  for (const slot of SLOTS) {
    const id = raw?.equipped?.[slot]
    equipped[slot] = ACCESSORIES.some(a => a.id === id && a.slot === slot && ownedAccessories.includes(id)) ? id : null
  }
  const stats = {}
  for (const key of ['totalEarnedCoins', 'totalTokenCoins', 'totalWorkCoins', 'totalFed', 'totalCared']) {
    stats[key] = count(raw?.stats?.[key])
  }
  const care = { updatedAt: count(raw?.care?.updatedAt) || now }
  for (const key of ['hunger', 'cleanliness']) care[key] = careValue(raw?.care?.[key], 100)
  const rawActivityCarry = typeof raw?.activityCarry === 'number' && Number.isFinite(raw.activityCarry) ? raw.activityCarry : 0
  return {
    coins: count(raw?.coins), tokenCarry: count(Math.round(raw?.tokenCarry * 10)) % 100000 / 10,
    orcaCarry: count(raw?.orcaCarry) % 100000, workCarrySec: count(Math.round(raw?.workCarrySec * 1000)) % 300000 / 1000,
    activityCarry: count(Math.round(rawActivityCarry * 5)) % 5 / 5,
    ownedAccessories, equipped, stats, care,
    inventory: Object.fromEntries([...FOOD_ITEMS, ...CARE_ITEMS].map(f => [f.id, count(raw?.inventory?.[f.id])])),
  }
}

export function createEconomy(raw = null, now = Date.now()) {
  const marks = Object.entries(raw?.orcaTokenWatermarks ?? {}).filter(([id, v]) => validId(id)
    && Number.isSafeInteger(v?.totalTokens) && v.totalTokens >= 0)
    .map(([id, v]) => [id, { totalTokens: v.totalTokens, updatedAt: count(v.updatedAt) }])
  return {
    version: 1, updatedAt: count(raw?.updatedAt) || now,
    pets: Object.fromEntries(COATS.map(coat => [coat, wallet(raw?.pets?.[coat], now)])),
    recentEventKeys: Array.isArray(raw?.recentEventKeys) ? raw.recentEventKeys.filter(k => typeof k === 'string' && k.length <= 512).slice(-512) : [],
    orcaTokenWatermarks: bounded(Object.fromEntries(marks), 200),
    realUsage: bounded(Object.fromEntries(Object.entries(raw?.realUsage ?? {}).filter(([id, v]) =>
      validId(id) && Number.isSafeInteger(v?.updatedAt)).map(([id, v]) => [id, { updatedAt: v.updatedAt }])), 200),
    lastActivity: Number.isSafeInteger(raw?.lastActivity) ? raw.lastActivity : null,
  }
}

// Keep session identifiers, usage history and passive timing out of UI snapshots.
export function economySnapshot(state, coat, { hasDevBackup = false } = {}) {
  const pets = Object.fromEntries(COATS.map(id => [id, { coins: state.pets[id].coins, equipped: { ...state.pets[id].equipped } }]))
  const p = state.pets[coat]
  return { coat, hasDevBackup: Boolean(hasDevBackup), pets, catalog: SHOP_CATALOG, current: { ...pets[coat],
    ownedAccessories: [...p.ownedAccessories], inventory: { ...p.inventory }, stats: { ...p.stats },
    care: computeCareState(p.care) } }
}

function credit(p, coins, source = 'totalTokenCoins') {
  const amount = Math.min(coins, Number.MAX_SAFE_INTEGER - p.stats.totalEarnedCoins, Number.MAX_SAFE_INTEGER - p.coins)
  p.coins += amount
  p.stats.totalEarnedCoins += amount
  p.stats[source] += amount
}

function pickBestItem(items, inventory, gainKey, deficit) {
  const available = items.filter(it => inventory[it.id] > 0)
  if (!available.length) return null
  const covering = available.filter(it => it[gainKey] >= deficit).sort((a, b) => a[gainKey] - b[gainKey])
  if (covering.length) return covering[0]
  return [...available].sort((a, b) => b[gainKey] - a[gainKey])[0]
}

const fail = error => ({ ok: false, error })
export function applyEconomyAction(state, action, { coat, mode, devMode = false }, now) {
  if (!COATS.includes(coat) || !action || (action.coat != null && action.coat !== coat)) return fail('stale_pet')
  const work = mode === 'work'
  const p = structuredClone(state.pets[coat])
  const next = { ...state, updatedAt: now, pets: { ...state.pets, [coat]: p } }
  const item = SHOP_CATALOG.find(a => a.id === action.itemId)
  const vibrant = p.care.hunger >= CARE_DEFAULTS.vibrantThreshold
    && p.care.cleanliness >= CARE_DEFAULTS.vibrantThreshold
  let petAction
  if (isShopAction(action) && mode === 'paused') return fail('paused')
  switch (action.type) {
    case 'care_tick': {
      let dtSec
      if (action.dt != null) {
        if (!Number.isFinite(action.dt) || action.dt < 0) return fail('invalid_dt')
        dtSec = action.dt
      } else {
        dtSec = Math.max(0, (now - p.care.updatedAt) / 1000)
      }
      p.care.updatedAt = now
      if (dtSec > 0) {
        const slow = mode === 'paused' || dtSec > CARE_DEFAULTS.offlineThresholdSec
        const factor = slow ? CARE_DEFAULTS.slowDecayFactor : 1
        const dHunger = (CARE_DEFAULTS.hungerDecayPerHour / 3600) * factor * dtSec
        const dClean = (CARE_DEFAULTS.cleanlinessDecayPerHour / 3600) * factor * dtSec
        const floorH = slow ? Math.min(p.care.hunger, CARE_DEFAULTS.offlineFloor) : 0
        const floorC = slow ? Math.min(p.care.cleanliness, CARE_DEFAULTS.offlineFloor) : 0
        p.care.hunger = roundCare(Math.max(floorH, p.care.hunger - dHunger))
        p.care.cleanliness = roundCare(Math.max(floorC, p.care.cleanliness - dClean))
      }
      break
    }
    case 'work_tick': {
      if (!work || !Number.isFinite(action.dt) || action.dt <= 0) return fail('inactive')
      const effMs = Math.round(Math.min(action.dt, 60) * (vibrant ? 1200 : 1000))
      const ms = Math.round(p.workCarrySec * 1000) + effMs
      p.workCarrySec = (ms % 300000) / 1000
      credit(p, Math.floor(ms / 300000), 'totalWorkCoins')
      break
    }
    case 'earn_dsh_usage': {
      const { key, usage: u } = action
      if (!u || typeof key !== 'string' || !key.startsWith('dsh:') || key.length > 512) return fail('invalid_usage')
      if (state.recentEventKeys.includes(key)) return fail('duplicate')
      // Integer tenths avoid floating point drift on cache reads.
      const rawUnits = count(u.inputTokens) * 10 + count(u.outputTokens) * 30 + count(u.reasoningTokens) * 20
        + count(u.cacheWriteTokens) * 5 + count(u.cacheReadTokens)
      if (!Number.isSafeInteger(rawUnits) || !rawUnits) return fail('invalid_usage')
      next.recentEventKeys = [...state.recentEventKeys.slice(-511), key]
      if (work) {
        const scaledUnits = vibrant ? Math.round(rawUnits * 6 / 5) : rawUnits
        const total = Math.round(p.tokenCarry * 10) + scaledUnits
        credit(p, Math.min(5, Math.floor(total / 100000)))
        p.tokenCarry = (total % 100000) / 10
      }
      break
    }
    case 'earn_orca_tokens': {
      if (!Array.isArray(action.sessions)) return fail('invalid_usage')
      const marks = new Map(Object.entries(state.orcaTokenWatermarks))
      const recent = new Map(Object.entries(state.realUsage))
      for (const s of action.sessions.slice(0, 50)) {
        if (!validId(s?.sessionId) || !Number.isSafeInteger(s.totalTokens) || s.totalTokens < 0) continue
        const last = marks.get(s.sessionId)?.totalTokens
        // Keep the high-water mark even for stale, out-of-order poll results.
        marks.delete(s.sessionId)
        marks.set(s.sessionId, { totalTokens: Math.max(last ?? 0, s.totalTokens), updatedAt: now })
        if (last == null || s.totalTokens <= last) continue
        recent.set(validId(s.workspaceId) ? s.workspaceId : '*', { updatedAt: now })
        if (work && action.eligible !== false) {
          const delta = s.totalTokens - last
          const scaledDelta = vibrant ? Math.round(delta * 6 / 5) : delta
          const total = scaledDelta + p.orcaCarry
          credit(p, Math.min(8, Math.floor(total / 100000)))
          p.orcaCarry = total % 100000
        }
      }
      next.orcaTokenWatermarks = bounded(Object.fromEntries(marks), 200)
      next.realUsage = bounded(Object.fromEntries(recent), 200)
      break
    }
    case 'earn_orca_activity': {
      const id = validId(action.workspaceId) ? action.workspaceId : '*'
      const recent = id === '*'
        ? Math.max(...Object.values(state.realUsage).map(v => v.updatedAt))
        : Math.max(state.realUsage[id]?.updatedAt ?? -Infinity, state.realUsage['*']?.updatedAt ?? -Infinity)
      if (!work || now - recent < 30000 || (state.lastActivity != null && now - state.lastActivity < 60000)) return fail('throttled')
      next.lastActivity = now
      const fifths = Math.round((p.activityCarry || 0) * 5) + (vibrant ? 6 : 5)
      credit(p, Math.floor(fifths / 5))
      p.activityCarry = (fifths % 5) / 5
      break
    }
    case 'buy_accessory':
    case 'buy_food':
    case 'buy_care': {
      const valid = action.type === 'buy_accessory'
        ? Boolean(item?.slot)
        : (action.type === 'buy_food' ? Boolean(item?.hungerGain) : Boolean(item?.cleanlinessGain))
      if (!item || !valid) return fail('invalid_item')
      if (action.type === 'buy_accessory' && p.ownedAccessories.includes(item.id)) return fail('already_owned')
      if (p.coins < item.price) return fail('insufficient_coins')
      p.coins -= item.price
      if (item.slot) p.ownedAccessories.push(item.id)
      else p.inventory[item.id]++
      break
    }
    case 'equip_accessory':
      if (!item?.slot || !p.ownedAccessories.includes(item.id)) return fail('not_owned')
      p.equipped[item.slot] = item.id
      break
    case 'unequip_slot':
      if (!SLOTS.includes(action.slot)) return fail('invalid_slot')
      p.equipped[action.slot] = null
      break
    case 'unequip_all':
      for (const slot of SLOTS) p.equipped[slot] = null
      break
    case 'feed_pet':
      if (!item?.hungerGain || !p.inventory[item.id]) return fail('empty_inventory')
      p.inventory[item.id]--
      p.stats.totalFed++
      p.care.hunger = roundCare(Math.min(100, p.care.hunger + item.hungerGain))
      p.care.updatedAt = now
      petAction = { name: 'feed', coat, itemId: item.id, staminaGain: item.staminaGain, hungerGain: item.hungerGain }
      break
    case 'use_care':
      if (!item?.cleanlinessGain || !p.inventory[item.id]) return fail('empty_inventory')
      p.inventory[item.id]--
      p.stats.totalCared++
      p.care.cleanliness = roundCare(Math.min(100, p.care.cleanliness + item.cleanlinessGain))
      p.care.updatedAt = now
      petAction = { name: 'care', coat, itemId: item.id, cleanlinessGain: item.cleanlinessGain, staminaGain: item.staminaGain }
      break
    case 'quick_feed': {
      const picked = pickBestItem(FOOD_ITEMS, p.inventory, 'hungerGain', Math.max(0, 100 - p.care.hunger))
      if (!picked) return fail('empty_inventory')
      p.inventory[picked.id]--
      p.stats.totalFed++
      p.care.hunger = roundCare(Math.min(100, p.care.hunger + picked.hungerGain))
      p.care.updatedAt = now
      petAction = { name: 'feed', coat, itemId: picked.id, staminaGain: picked.staminaGain, hungerGain: picked.hungerGain }
      break
    }
    case 'quick_care': {
      const picked = pickBestItem(CARE_ITEMS, p.inventory, 'cleanlinessGain', Math.max(0, 100 - p.care.cleanliness))
      if (!picked) return fail('empty_inventory')
      p.inventory[picked.id]--
      p.stats.totalCared++
      p.care.cleanliness = roundCare(Math.min(100, p.care.cleanliness + picked.cleanlinessGain))
      p.care.updatedAt = now
      petAction = { name: 'care', coat, itemId: picked.id, cleanlinessGain: picked.cleanlinessGain, staminaGain: picked.staminaGain }
      break
    }
    case 'dev_add_coins': {
      if (!devMode) return fail('dev_mode_disabled')
      const amount = action.amount == null ? 500 : action.amount
      if (!Number.isSafeInteger(amount) || amount <= 0) return fail('invalid_amount')
      p.coins += Math.min(amount, 100000, Number.MAX_SAFE_INTEGER - p.coins)
      break
    }
    case 'dev_unlock_all':
      if (!devMode) return fail('dev_mode_disabled')
      p.ownedAccessories = ACCESSORIES.map(a => a.id)
      break
    case 'dev_add_food':
    case 'dev_add_supplies':
      if (!devMode) return fail('dev_mode_disabled')
      for (const f of [...FOOD_ITEMS, ...CARE_ITEMS]) p.inventory[f.id] = Math.min(999, count(p.inventory[f.id]) + 3)
      break
    case 'dev_simulate_low_care':
      if (!devMode) return fail('dev_mode_disabled')
      p.care = { hunger: 20, cleanliness: 20, updatedAt: now }
      break
    case 'dev_refill_care':
      if (!devMode) return fail('dev_mode_disabled')
      p.care = { hunger: 100, cleanliness: 100, updatedAt: now }
      break
    case 'dev_reset_pet':
      if (!devMode) return fail('dev_mode_disabled')
      next.pets[coat] = wallet(null, now)
      break
    default: return fail('invalid_action')
  }
  return { ok: true, state: next, petAction }
}
