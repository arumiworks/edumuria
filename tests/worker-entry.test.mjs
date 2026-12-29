import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(resolve(root, file), 'utf8')

test('Worker entry is Hono, not leftover Pages functions', () => {
  const wrangler = read('wrangler.toml')
  assert.match(wrangler, /^main = "worker\/index\.ts"$/m)
  assert.match(wrangler, /not_found_handling = "single-page-application"/)
  assert.match(wrangler, /run_worker_first = \["\/api", "\/api\/\*"\]/)
  assert.match(wrangler, /workers_dev = false/)
  assert.match(wrangler, /preview_urls = false/)
  assert.match(wrangler, /pattern = "edumuria\.spensada\.web\.id",\s*custom_domain = true/)
  assert.equal(existsSync(resolve(root, 'public/_redirects')), false)
  assert.equal(existsSync(resolve(root, 'functions/api/push.ts')), false)
  assert.equal(existsSync(resolve(root, 'functions/api/storage/[[path]].ts')), false)
})

test('camera policy stays on this origin and hashed assets stay immutable', () => {
  const headers = read('public/_headers')
  assert.match(headers, /Permissions-Policy: camera=\(self\), microphone=\(\), geolocation=\(\)/)
  assert.match(headers, /X-Frame-Options: DENY/)
  assert.match(headers, /\/assets\/\*/)
  assert.match(headers, /Cache-Control: public, max-age=31536000, immutable/)
})

test('service worker skips API routes and falls back to SPA shell', () => {
  const sw = read('public/sw.js')
  assert.match(sw, /url\.pathname\.startsWith\('\/api\/'\)/)
  assert.match(sw, /request\.mode === 'navigate'/)
  assert.match(sw, /caches\.match\('\/index\.html'\)/)
  const manifest = JSON.parse(read('public/manifest.json'))
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.display, 'standalone')
})
