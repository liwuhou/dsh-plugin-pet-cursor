import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

export const MAX_COMPRESSED_BYTES = 8 * 1024 * 1024
export const MAX_UNPACKED_BYTES = 64 * 1024 * 1024
export const MAX_PATH_BYTES = 100
export const FORBIDDEN_SCRIPTS = Object.freeze([
  'postinstall',
  'preinstall',
  'install',
  'prepare',
])

function readString(buf, start, length) {
  const slice = buf.subarray(start, start + length)
  const nul = slice.indexOf(0)
  return (nul >= 0 ? slice.subarray(0, nul) : slice).toString('utf8')
}

function readOctal(buf, start, length) {
  const raw = readString(buf, start, length).trim()
  if (!raw) return 0
  return Number.parseInt(raw, 8)
}

function isZeroBlock(buf, offset) {
  for (let i = 0; i < 512; i += 1) {
    if (buf[offset + i] !== 0) return false
  }
  return true
}

function parsePaxRecords(data) {
  const out = {}
  let pos = 0
  while (pos < data.length) {
    const space = data.indexOf(0x20, pos)
    if (space < 0) break
    const len = Number.parseInt(data.subarray(pos, space).toString('ascii'), 10)
    if (!Number.isFinite(len) || len <= 0 || pos + len > data.length) break
    const record = data.subarray(space + 1, pos + len - 1).toString('utf8')
    const eq = record.indexOf('=')
    if (eq > 0) {
      out[record.slice(0, eq)] = record.slice(eq + 1)
    }
    pos += len
  }
  return out
}

export function parseTarBuffer(tarBuf) {
  const entries = []
  let offset = 0
  let paxPath = null
  let gnuLongPath = null

  while (offset + 512 <= tarBuf.length) {
    if (isZeroBlock(tarBuf, offset)) break
    const header = tarBuf.subarray(offset, offset + 512)
    const name = readString(header, 0, 100)
    const prefix = readString(header, 345, 155)
    const size = readOctal(header, 124, 12)
    const typeFlag = header[156] === 0 ? '0' : String.fromCharCode(header[156])
    const dataStart = offset + 512
    const dataEnd = dataStart + size
    const paddedSize = Math.ceil(size / 512) * 512

    if (dataEnd > tarBuf.length) {
      throw new Error(`Truncated tar entry: ${name}`)
    }

    const data = tarBuf.subarray(dataStart, dataEnd)
    offset = dataStart + paddedSize

    if (typeFlag === 'x') {
      const pax = parsePaxRecords(data)
      if (pax.path) paxPath = pax.path
      continue
    }
    if (typeFlag === 'g') {
      continue
    }
    if (typeFlag === 'L') {
      gnuLongPath = readString(data, 0, data.length)
      continue
    }

    let entryPath = paxPath ?? gnuLongPath ?? (prefix ? `${prefix}/${name}` : name)
    paxPath = null
    gnuLongPath = null

    if (entryPath.startsWith('./')) {
      entryPath = entryPath.slice(2)
    }

    entries.push({
      path: entryPath,
      pathBytes: Buffer.byteLength(entryPath, 'utf8'),
      typeFlag,
      size,
      data: typeFlag === '0' ? data : null,
    })
  }

  return entries
}

export function verifyTarball(tgzPath, options = {}) {
  const limits = {
    maxCompressedBytes: options.maxCompressedBytes ?? MAX_COMPRESSED_BYTES,
    maxUnpackedBytes: options.maxUnpackedBytes ?? MAX_UNPACKED_BYTES,
    maxPathBytes: options.maxPathBytes ?? MAX_PATH_BYTES,
  }

  const absPath = path.resolve(tgzPath)
  const compressedBuf = fs.readFileSync(absPath)
  const compressedBytes = compressedBuf.byteLength
  const sha256 = createHash('sha256').update(compressedBuf).digest('hex')

  const tarBuf = zlib.gunzipSync(compressedBuf)
  const entries = parseTarBuffer(tarBuf)

  const errors = []
  let unpackedBytes = 0
  let maxPathBytes = 0
  let pkgJsonEntry = null

  if (compressedBytes >= limits.maxCompressedBytes) {
    errors.push(
      `Compressed size ${compressedBytes} B (${(compressedBytes / (1024 * 1024)).toFixed(2)} MiB) must be < ${limits.maxCompressedBytes} B (8 MiB).`
    )
  }

  for (const entry of entries) {
    if (entry.pathBytes > maxPathBytes) maxPathBytes = entry.pathBytes
    if (entry.pathBytes >= limits.maxPathBytes) {
      errors.push(`Path exceeds < ${limits.maxPathBytes} UTF-8 bytes (${entry.pathBytes} B): ${entry.path}`)
    }
    if (entry.typeFlag === '2') {
      errors.push(`Symlink entry forbidden: ${entry.path}`)
    } else if (entry.typeFlag === '1') {
      errors.push(`Hardlink entry forbidden: ${entry.path}`)
    } else if (entry.typeFlag !== '0' && entry.typeFlag !== '5') {
      errors.push(`Unsupported tar entry type '${entry.typeFlag}': ${entry.path}`)
    }
    if (entry.typeFlag === '0') {
      unpackedBytes += entry.size
      if (entry.path === 'package/package.json') {
        pkgJsonEntry = entry
      }
    }
  }

  if (unpackedBytes >= limits.maxUnpackedBytes) {
    errors.push(
      `Unpacked size ${unpackedBytes} B (${(unpackedBytes / (1024 * 1024)).toFixed(2)} MiB) must be < ${limits.maxUnpackedBytes} B (64 MiB).`
    )
  }

  if (!pkgJsonEntry || !pkgJsonEntry.data) {
    errors.push('Missing package/package.json in archive.')
  } else {
    let manifest
    try {
      manifest = JSON.parse(pkgJsonEntry.data.toString('utf8'))
    } catch {
      errors.push('Invalid JSON in package/package.json.')
    }
    if (manifest?.scripts && typeof manifest.scripts === 'object') {
      for (const scriptName of FORBIDDEN_SCRIPTS) {
        if (Object.hasOwn(manifest.scripts, scriptName) && manifest.scripts[scriptName] !== undefined) {
          errors.push(`Forbidden lifecycle script in package.json: ${scriptName}`)
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    path: absPath,
    compressedBytes,
    compressedMiB: Number((compressedBytes / (1024 * 1024)).toFixed(3)),
    unpackedBytes,
    unpackedMiB: Number((unpackedBytes / (1024 * 1024)).toFixed(3)),
    maxPathBytes,
    entryCount: entries.length,
    sha256,
    errors,
  }
}

export function formatReport(result) {
  const lines = [
    `Archive: ${result.path}`,
    `Compressed: ${result.compressedBytes} B (${result.compressedMiB.toFixed(3)} MiB)`,
    `Unpacked: ${result.unpackedBytes} B (${result.unpackedMiB.toFixed(3)} MiB)`,
    `Max path UTF-8 bytes: ${result.maxPathBytes}`,
    `Entries: ${result.entryCount}`,
    `SHA-256: ${result.sha256}`,
    `Result: ${result.ok ? 'PASS' : 'FAIL'}`,
  ]
  for (const error of result.errors) {
    lines.push(`ERROR: ${error}`)
  }
  return lines.join('\n')
}

function isMainModule() {
  if (!process.argv[1]) return false
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
}

if (isMainModule()) {
  const target = process.argv[2]
  if (!target) {
    console.error('Usage: node scripts/verify-pack.mjs <path-to-tarball.tgz>')
    process.exit(1)
  }
  try {
    const result = verifyTarball(target)
    console.log(formatReport(result))
    process.exit(result.ok ? 0 : 1)
  } catch (error) {
    console.error(`FAIL: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
