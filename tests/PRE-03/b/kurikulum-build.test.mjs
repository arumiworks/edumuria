import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { installProductionBlock } from './blokir-produksi.mjs'

installProductionBlock()

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const files = ['data_kurikulum_dengan_cp.json', 'struktur_alokasi_sd.json']

function folderKurikulum() {
  const dist = resolve(root, 'dist')
  if (files.every(name => existsSync(resolve(dist, name)))) return dist
  return resolve(root, 'public')
}

function bacaJson(folder, name) {
  const path = resolve(folder, name)
  assert.equal(existsSync(path), true, path)
  return JSON.parse(readFileSync(path, 'utf8'))
}

function digest(folder, name) {
  return createHash('sha256').update(readFileSync(resolve(folder, name))).digest('hex')
}

test('dua berkas kurikulum terbuka dari hasil build atau folder public', () => {
  const folder = folderKurikulum()
  const katalog = bacaJson(folder, 'data_kurikulum_dengan_cp.json')
  const alokasi = bacaJson(folder, 'struktur_alokasi_sd.json')

  assert.equal(Array.isArray(katalog), true)
  assert.equal(katalog.length, 581)
  const ids = katalog.map(item => item.ID_Kurikulum)
  assert.equal(ids.every(id => typeof id === 'string' && id.length > 0), true)
  assert.equal(new Set(ids).size, 581)
  assert.equal(katalog.every(item => item.Versi_Kurikulum === 'KM-SD-2026-R2'), true)

  assert.equal(alokasi.versi, 'KM-SD-2026-R2')
  assert.equal(alokasi.jp_menit, 35)
  assert.equal(Array.isArray(alokasi.alokasi), true)
  assert.equal(alokasi.alokasi.length, 58)
})

test('hasil build menyalin kedua JSON kurikulum tanpa mengubah isi', { skip: !existsSync(resolve(root, 'dist/data_kurikulum_dengan_cp.json')) }, () => {
  for (const name of files) {
    assert.equal(existsSync(resolve(root, 'dist', name)), true, name)
    assert.equal(digest(resolve(root, 'public'), name), digest(resolve(root, 'dist'), name))
  }
})

test('layanan kurikulum membaca jalur publik relatif', () => {
  const source = readFileSync(resolve(root, 'src/services/kurikulum.ts'), 'utf8')
  assert.match(source, /fetch\('\/data_kurikulum_dengan_cp\.json'\)/)
  assert.match(source, /fetch\('\/struktur_alokasi_sd\.json'\)/)
  assert.equal(source.includes('OPENCODE'), false)
  assert.equal(/\/Users\/|\/home\//.test(source), false)
})
