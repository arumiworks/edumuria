import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createTestHarness } from 'wrangler'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(resolve(root, file), 'utf8')

function tomlString(toml, key) {
  const match = toml.match(new RegExp(`^${key}\\s*=\\s*"([^"]+)"`, 'm'))
  return match ? match[1] : ''
}

function tomlFlags(toml) {
  const match = toml.match(/^compatibility_flags\s*=\s*\[([^\]]*)\]/m)
  if (!match) return []
  return [...match[1].matchAll(/"([^"]+)"/g)].map(item => item[1])
}

test('Worker OAuth, Firestore and Gemini keep redirect error', () => {
  for (const file of ['worker/auth.ts', 'worker/firestore.ts', 'worker/gemini.ts']) {
    assert.match(read(file), /redirect:\s*'error'/, file)
  }
})

test('Worker runtime accepts fetch redirect error used by OAuth and Firestore', async () => {
  const wrangler = read('wrangler.toml')
  const date = tomlString(wrangler, 'compatibility_date')
  const flags = tomlFlags(wrangler)
  assert.ok(date, 'wrangler.toml harus memuat compatibility_date')

  const dir = mkdtempSync(join(tmpdir(), 'edumuria-redirect-'))
  writeFileSync(join(dir, 'worker.js'), `export default { // pragma: allowlist secret
    async fetch() {
      try {
        await fetch('https://example.com/', { redirect: 'error' })
        return new Response('accepted')
      } catch (error) {
        return new Response(String(error && error.message || error), { status: 599 })
      }
    }
  }
`)
  const flagLine = flags.length ? `compatibility_flags = [${flags.map(flag => `"${flag}"`).join(', ')}]\n` : ''
  writeFileSync(join(dir, 'wrangler.toml'), `name = "edumuria-redirect-probe"
main = "worker.js"
compatibility_date = "${date}"
${flagLine}`)

  const server = createTestHarness({
    root: dir,
    workers: [{ configPath: './wrangler.toml' }],
  })
  try {
    await server.listen()
    const response = await server.fetch('/')
    const body = await response.text()
    assert.doesNotMatch(body, /Invalid redirect value/)
    assert.doesNotMatch(body, /fetch_redirect_error/)
    if (response.status === 599) {
      assert.doesNotMatch(body, /redirect/i, body)
    }
  } finally {
    await server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
