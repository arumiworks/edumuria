import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { installProductionBlock } from './blokir-produksi.mjs'

installProductionBlock()

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const wajib = [
  'docs/rencana-agen/sesi/PRE-03.md',
  'docs/rencana-agen/bukti/PRE-01.md',
  'docs/rencana-agen/bukti/PRE-02.md',
  'docs/rencana-agen/bukti/S00.md',
  '.agents/skills/simple-indonesia/SKILL.md',
  'public/data_kurikulum_dengan_cp.json',
  'public/struktur_alokasi_sd.json',
  'AGENTS.md',
]

function git(args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

test('kartu, bukti, skill dan kurikulum terbuka dari Git', () => {
  for (const file of wajib) {
    git(['cat-file', '-e', `HEAD:${file}`])
    const tracked = git(['ls-files', '--', file]).trim()
    assert.equal(tracked, file)
    assert.equal(existsSync(resolve(root, file)), true, file)
    assert.ok(readFileSync(resolve(root, file)).length > 0, file)
  }
})

test('build dan tes tidak membutuhkan jalur komputer asal', () => {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
  const lock = readFileSync(resolve(root, 'package-lock.json'), 'utf8')
  assert.equal(JSON.stringify(pkg).includes('file:'), false)
  assert.equal(lock.includes('"file:'), false)
  assert.equal(existsSync(resolve(root, '.env.local')), false)

  const kurikulum = readFileSync(resolve(root, 'src/services/kurikulum.ts'), 'utf8')
  assert.equal(/OPENCODE|\/Users\/|edunexa-clone-data/.test(kurikulum), false)
})

test('verify hanya menyimulasikan pengemasan Worker', () => {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
  assert.equal(pkg.scripts.verify.endsWith('wrangler deploy --dry-run'), true)
  assert.equal(pkg.scripts['worker:deploy'].includes('--dry-run'), false)
})
