import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WORKFLOW_PATH = path.join(PACKAGE_ROOT, '.github', 'workflows', 'publish-npm.yml')
const PACKAGE_JSON_PATH = path.join(PACKAGE_ROOT, 'package.json')

function extractRunBlocks(yamlText) {
  const lines = yamlText.split(/\r?\n/)
  const blocks = []

  for (let i = 0; i < lines.length; i += 1) {
    const match = /^(\s*)run:\s*(.*)$/.exec(lines[i])
    if (!match) continue

    const baseIndent = match[1].length
    const rest = match[2].trim()

    if (/^[|>][+-]?\d*$/.test(rest)) {
      const body = []
      for (let j = i + 1; j < lines.length; j += 1) {
        const line = lines[j]
        if (line.trim() === '') {
          body.push('')
          continue
        }
        const indent = /^(\s*)/.exec(line)[1].length
        if (indent <= baseIndent) {
          i = j - 1
          break
        }
        body.push(line)
        if (j === lines.length - 1) {
          i = j
        }
      }
      blocks.push({ line: match.index ?? i + 1, startLine: i + 1, content: body.join('\n') })
    } else {
      blocks.push({ startLine: i + 1, content: rest })
    }
  }

  return blocks
}

test('publish-npm.yml satisfies OIDC trusted publishing, security, and npmmirror sync contracts', () => {
  assert.equal(fs.existsSync(WORKFLOW_PATH), true, 'Expected .github/workflows/publish-npm.yml to exist')
  const yaml = fs.readFileSync(WORKFLOW_PATH, 'utf8')

  // Triggers and release guard
  assert.match(yaml, /release:\s*\n\s*types:\s*\[published\]/)
  assert.match(yaml, /workflow_dispatch:/)
  assert.match(yaml, /!github\.event\.release\.draft/)
  assert.match(yaml, /!github\.event\.release\.prerelease/)
  assert.match(yaml, /\btag:\s*\n/)
  assert.match(yaml, /\bdry_run:\s*\n/)

  // OIDC permissions and concurrency
  assert.match(yaml, /contents:\s*read/)
  assert.match(yaml, /id-token:\s*write/)
  assert.match(yaml, /concurrency:/)
  assert.match(yaml, /cancel-in-progress:\s*false/)

  // Forbidden token/environment/registry settings that break Trusted Publishing OIDC
  assert.equal(/\bNPM_TOKEN\b/.test(yaml), false, 'Workflow must not declare NPM_TOKEN')
  assert.equal(/\bNODE_AUTH_TOKEN\b/.test(yaml), false, 'Workflow must not declare NODE_AUTH_TOKEN')
  assert.equal(/registry-url/.test(yaml), false, 'Workflow must not set setup-node registry-url')
  assert.equal(/^\s*environment\s*:/m.test(yaml), false, 'Workflow must not declare a GitHub environment')

  // Runtime, verification, and publish requirements
  assert.match(yaml, /actions\/setup-node@v4/)
  assert.match(yaml, /node-version:\s*['"]?24['"]?/)
  assert.match(yaml, /npm install -g npm@latest/)
  assert.match(yaml, /11\.5\.1/)
  assert.match(yaml, /verify-pack\.mjs/)
  assert.match(yaml, /--provenance/)
  assert.match(yaml, /--dry-run/)
  assert.match(yaml, /registry\.npmjs\.org/)
  assert.match(yaml, /maxAttempts = 60/)
  assert.match(yaml, /intervalMs = 15000/)
  assert.match(yaml, /\/\-\/\$\{pkgName\}-\$\{pkgVersion\}\.tgz/)
  assert.match(yaml, /checkTarballReady/)

  // npmmirror sync requirements
  assert.match(yaml, /registry-direct\.npmmirror\.com/)
  assert.match(yaml, /sync_upstream=true/)
  assert.match(yaml, /syncs\//)
  assert.match(yaml, /registry\.npmmirror\.com/)
  assert.match(yaml, /\blogId\b/)
  assert.match(yaml, /\bsyncDone\b/)

  // Job summary
  assert.match(yaml, /GITHUB_STEP_SUMMARY/)

  // Prevent shell command injection via direct expression interpolation in run blocks
  const runBlocks = extractRunBlocks(yaml)
  assert.ok(runBlocks.length >= 6, `Expected at least 6 run blocks, found ${runBlocks.length}`)
  for (const block of runBlocks) {
    assert.equal(
      block.content.includes('${{ inputs.'),
      false,
      `run block must not interpolate inputs directly: ${block.content.slice(0, 120)}`
    )
    assert.equal(
      block.content.includes('${{ github.event.'),
      false,
      `run block must not interpolate github.event directly: ${block.content.slice(0, 120)}`
    )
  }
})

test('package.json repository.url points to liwuhou/dsh-plugin-pet-cursor', () => {
  const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON_PATH, 'utf8'))
  assert.equal(pkg.repository?.url, 'https://github.com/liwuhou/dsh-plugin-pet-cursor.git')
})

test('.github/ is excluded from npm pack tarball', () => {
  const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON_PATH, 'utf8'))
  assert.ok(Array.isArray(pkg.files), 'package.json must declare a files allowlist')
  assert.equal(
    pkg.files.some((entry) => entry === '.github' || entry.startsWith('.github/')),
    false,
    'package.json files allowlist must not include .github'
  )

  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const raw = execFileSync(npmBin, ['pack', '--dry-run', '--json'], {
    cwd: PACKAGE_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const packed = JSON.parse(raw)
  assert.ok(Array.isArray(packed) && packed.length === 1, 'Expected single package result from npm pack --dry-run --json')
  const filePaths = packed[0].files.map((f) => f.path)
  assert.equal(filePaths.includes('package.json'), true, 'Packed tarball must contain package.json')
  assert.equal(
    filePaths.some((p) => p.startsWith('.github/') || p.startsWith('package/.github/')),
    false,
    'Packed tarball must not contain any .github/ files'
  )
})
