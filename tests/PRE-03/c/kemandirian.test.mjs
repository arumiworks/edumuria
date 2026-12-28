import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  blockingFindings,
  scanHistoricalQuote,
  scanRepo,
  scanRequiredExample,
  scanText,
} from './scan-local-paths.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

test('pemindai menandai jalur lokal absolut yang wajib saat eksekusi', () => {
  const example = 'const dataRoot = "/Users/contoh/edumuria-data/siswa.json"\n'
  const hits = scanRequiredExample(example)
  assert.equal(hits.length, 1)
  assert.equal(hits[0].blocking, true)
  assert.match(hits[0].hit, /\/Users\/contoh\/edumuria-data\/siswa\.json/)
})

test('pemindai tidak menandai kutipan historis', () => {
  const quote = 'Audit lama membaca folder `/Users/contoh/OPENCODE` sebagai sumber historis.\n'
  const hits = scanHistoricalQuote(quote)
  assert.equal(hits.length, 0)
  const classified = scanText('docs/rencana-agen/temuan.md', quote)
  assert.equal(classified.length, 1)
  assert.equal(classified[0].blocking, false)
  assert.equal(classified[0].kind, 'historical')
})

test('paket file: pada konfigurasi aktif memblokir kemandirian', () => {
  const hits = scanText('package.json', '    "alat-lokal": "file:../alat-lokal"\n').filter((item) => item.blocking)
  assert.equal(hits.length, 1)
})

test('build dan tes tidak menjalankan scripts/migrate', () => {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
  for (const name of ['build', 'test', 'verify', 'lint', 'check:worker']) {
    assert.equal(String(pkg.scripts[name] || '').includes('scripts/migrate'), false, name)
  }
  assert.equal(JSON.stringify(pkg.dependencies).includes('file:'), false)
  assert.equal(JSON.stringify(pkg.devDependencies).includes('file:'), false)
  const lock = readFileSync(resolve(root, 'package-lock.json'), 'utf8')
  assert.equal(lock.includes('"file:'), false)
})

test('jalur aktif repo tidak memuat paket file: atau jalur absolut wajib pada build', () => {
  const findings = blockingFindings(scanRepo(root))
  const buildFiles = findings.filter((item) =>
    ['package.json', 'package-lock.json', 'vite.config.ts', 'wrangler.toml'].includes(item.path)
    || item.path.startsWith('src/')
    || item.path.startsWith('worker/'),
  )
  assert.deepEqual(buildFiles, [])
})
