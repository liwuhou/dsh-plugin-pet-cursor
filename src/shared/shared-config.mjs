import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const COATS = Object.freeze([
  'black',
  'orange',
  'dog',
  'pug',
  'dachshund',
  'hamster',
  'rabbit',
  'cola',
  'yuanbao',
  'wubai',
])

export const MODES = Object.freeze(['work', 'play', 'paused'])
export const SCOPES = Object.freeze(['screen', 'window'])
export const SCALES = Object.freeze([0.55, 0.78, 1.16])
export const SYNCED_CONFIG_KEYS = Object.freeze([
  'mode',
  'coat',
  'scale',
  'lowPower',
  'keepPointer',
  'soundBubble',
  'devMode',
])

export const DEFAULT_CONFIG = Object.freeze({
  mode: 'work',
  scope: 'screen',
  coat: 'black',
  scale: 0.78,
  lowPower: false,
  keepPointer: false,
  soundBubble: true,
  devMode: false,
})

export const isEnvDevMode = (env = process.env) => env?.PET_CURSOR_DEV_MODE === '1'

const COAT_SET = new Set(COATS)
const MODE_SET = new Set(MODES)
const SCOPE_SET = new Set(SCOPES)

function expandHome(rawPath, homeDir) {
  const baseHome = typeof homeDir === 'string' && homeDir.trim() ? homeDir.trim() : os.homedir()
  if (rawPath === '~') return baseHome
  if (rawPath.startsWith('~/') || rawPath.startsWith('~\\')) {
    return path.join(baseHome, rawPath.slice(2))
  }
  return path.resolve(rawPath)
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function snapScale(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  for (const candidate of SCALES) {
    if (Math.abs(value - candidate) < 1e-3) return candidate
  }
  return null
}

export function normalizeStoredConfig(raw, nativeSupported = true) {
  const input = isPlainObject(raw) ? raw : {}
  const mode = MODE_SET.has(input.mode) ? input.mode : DEFAULT_CONFIG.mode
  const rawScope = SCOPE_SET.has(input.scope) ? input.scope : DEFAULT_CONFIG.scope
  const scope = nativeSupported ? rawScope : 'window'
  const coat = COAT_SET.has(input.coat) ? input.coat : DEFAULT_CONFIG.coat
  const scale = snapScale(input.scale) ?? DEFAULT_CONFIG.scale
  const lowPower = typeof input.lowPower === 'boolean' ? input.lowPower : DEFAULT_CONFIG.lowPower
  const keepPointer = typeof input.keepPointer === 'boolean' ? input.keepPointer : DEFAULT_CONFIG.keepPointer
  const soundBubble = typeof input.soundBubble === 'boolean' ? input.soundBubble : DEFAULT_CONFIG.soundBubble
  const devMode = typeof input.devMode === 'boolean' ? input.devMode : DEFAULT_CONFIG.devMode
  return { mode, scope, coat, scale, lowPower, keepPointer, soundBubble, devMode }
}

export function validateConfigPatch(input) {
  if (!isPlainObject(input)) {
    return { ok: false, error: 'Request body must be a JSON object.' }
  }
  const patch = {}
  if (Object.hasOwn(input, 'mode')) {
    if (!MODE_SET.has(input.mode)) {
      return { ok: false, error: `Invalid mode: ${JSON.stringify(input.mode)}.` }
    }
    patch.mode = input.mode
  }
  if (Object.hasOwn(input, 'scope')) {
    if (!SCOPE_SET.has(input.scope)) {
      return { ok: false, error: `Invalid scope: ${JSON.stringify(input.scope)}.` }
    }
    patch.scope = input.scope
  }
  if (Object.hasOwn(input, 'coat')) {
    if (!COAT_SET.has(input.coat)) {
      return { ok: false, error: `Invalid coat: ${JSON.stringify(input.coat)}.` }
    }
    patch.coat = input.coat
  }
  if (Object.hasOwn(input, 'scale')) {
    const snapped = snapScale(input.scale)
    if (snapped === null) {
      return { ok: false, error: `Invalid scale: ${JSON.stringify(input.scale)}.` }
    }
    patch.scale = snapped
  }
  for (const key of ['lowPower', 'keepPointer', 'soundBubble', 'devMode']) {
    if (Object.hasOwn(input, key)) {
      if (typeof input[key] !== 'boolean') {
        return { ok: false, error: `Invalid ${key}: expected boolean.` }
      }
      patch[key] = input[key]
    }
  }
  return { ok: true, patch }
}

export function pickSyncedConfig(config) {
  const normalized = normalizeStoredConfig(config, true)
  return {
    mode: normalized.mode,
    coat: normalized.coat,
    scale: normalized.scale,
    lowPower: normalized.lowPower,
    keepPointer: normalized.keepPointer,
    soundBubble: normalized.soundBubble,
    devMode: normalized.devMode,
  }
}

export function resolveSharedConfigPath({ configPath, env = process.env, homeDir } = {}) {
  const baseHome = typeof homeDir === 'string' && homeDir.trim() ? homeDir.trim() : os.homedir()
  if (typeof configPath === 'string' && configPath.trim()) {
    return expandHome(configPath.trim(), baseHome)
  }
  if (typeof env?.PET_CURSOR_CONFIG_PATH === 'string' && env.PET_CURSOR_CONFIG_PATH.trim()) {
    return expandHome(env.PET_CURSOR_CONFIG_PATH.trim(), baseHome)
  }
  return path.join(baseHome, '.pet-cursor', 'config.json')
}

export function resolveLegacyDshConfigPath({ dshHome, env = process.env, homeDir } = {}) {
  const baseHome = typeof homeDir === 'string' && homeDir.trim() ? homeDir.trim() : os.homedir()
  const resolvedHome = typeof dshHome === 'string' && dshHome.trim()
    ? expandHome(dshHome.trim(), baseHome)
    : (typeof env?.DSH_HOME === 'string' && env.DSH_HOME.trim()
      ? expandHome(env.DSH_HOME.trim(), baseHome)
      : path.join(baseHome, '.dsh'))
  return path.join(resolvedHome, 'pet-cursor.json')
}

export function readJsonFile(filePath, fsImpl = fs) {
  try {
    return JSON.parse(fsImpl.readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

export function writeJsonAtomic(filePath, value, fsImpl = fs) {
  const dir = path.dirname(filePath)
  fsImpl.mkdirSync(dir, { recursive: true })
  const suffix = `${process.pid}-${Date.now()}-${randomBytes(4).toString('hex')}`
  const tmpPath = `${filePath}.tmp-${suffix}`
  try {
    fsImpl.writeFileSync(tmpPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    fsImpl.renameSync(tmpPath, filePath)
  } catch (error) {
    try {
      if (fsImpl.existsSync(tmpPath)) fsImpl.unlinkSync(tmpPath)
    } catch {
      // Ignore temp file cleanup failure.
    }
    throw error
  }
}

export function loadSharedConfig(options = {}) {
  const {
    configPath,
    legacyPath,
    legacyConfig,
    dshHome,
    env = process.env,
    homeDir,
    nativeSupported = true,
    fsImpl = fs,
    persistMigrated = true,
  } = options

  const sharedPath = resolveSharedConfigPath({ configPath, env, homeDir })

  if (fsImpl.existsSync(sharedPath)) {
    const parsed = readJsonFile(sharedPath, fsImpl)
    const normalized = normalizeStoredConfig(isPlainObject(parsed) ? parsed : null, nativeSupported)
    return {
      config: isEnvDevMode(env) ? { ...normalized, devMode: true } : normalized,
      path: sharedPath,
      migratedFrom: null,
    }
  }

  let migratedFrom = null
  let candidate = null

  if (typeof legacyPath === 'string' && legacyPath.trim() && fsImpl.existsSync(legacyPath)) {
    const parsed = readJsonFile(legacyPath, fsImpl)
    if (isPlainObject(parsed)) {
      candidate = parsed
      migratedFrom = legacyPath
    }
  }

  if (!candidate && legacyPath !== null) {
    const dshLegacyPath = resolveLegacyDshConfigPath({ dshHome, env, homeDir })
    if (dshLegacyPath !== legacyPath && fsImpl.existsSync(dshLegacyPath)) {
      const parsed = readJsonFile(dshLegacyPath, fsImpl)
      if (isPlainObject(parsed)) {
        candidate = parsed
        migratedFrom = dshLegacyPath
      }
    }
  }

  if (!candidate && isPlainObject(legacyConfig)) {
    candidate = legacyConfig
    migratedFrom = 'legacyConfig'
  }

  const normalized = normalizeStoredConfig(candidate, nativeSupported)

  if (migratedFrom !== null && persistMigrated) {
    try {
      writeJsonAtomic(sharedPath, normalized, fsImpl)
    } catch {
      // Keep running with normalized in-memory config when disk is read-only.
    }
  }

  return {
    config: isEnvDevMode(env) ? { ...normalized, devMode: true } : normalized,
    path: sharedPath,
    migratedFrom,
  }
}

export function saveSharedConfig(config, options = {}) {
  const {
    configPath,
    mirrorPath,
    env = process.env,
    homeDir,
    nativeSupported = true,
    fsImpl = fs,
  } = options

  const sharedPath = resolveSharedConfigPath({ configPath, env, homeDir })
  const normalized = normalizeStoredConfig(config, nativeSupported)
  writeJsonAtomic(sharedPath, normalized, fsImpl)

  if (typeof mirrorPath === 'string' && mirrorPath.trim()) {
    const resolvedMirror = expandHome(mirrorPath.trim(), homeDir)
    if (path.resolve(resolvedMirror) !== path.resolve(sharedPath)) {
      try {
        writeJsonAtomic(resolvedMirror, normalized, fsImpl)
      } catch {
        // Mirror write is best-effort for legacy readers.
      }
    }
  }

  return { config: normalized, path: sharedPath }
}
