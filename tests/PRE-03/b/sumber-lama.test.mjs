import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { installProductionBlock } from './blokir-produksi.mjs'

installProductionBlock()

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const migrateScripts = [
  'scripts/migrate/import-firestore.mjs',
  'scripts/migrate/import-users.mjs',
  'scripts/migrate/import-auth-users.mjs',
  'scripts/migrate/upload-r2.mjs',
  'scripts/migrate/upload-storage.mjs',
  'scripts/migrate/build-and-upload-school-bundles.mjs',
]

function jalankanGuard(env) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', "import './scripts/migrate/legacy-input.mjs'"], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  })
}

test('jalur sumber lama yang hilang gagal tanpa menjalankan skrip migrasi', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'pre03-b-rekaan-'))
  const missing = join(scratch, 'sumber-lama-tidak-ada')
  writeFileSync(join(scratch, 'catatan.txt'), 'data rekaan PRE-03-B\n')

  try {
    assert.equal(existsSync(missing), false)
    assert.throws(() => readFileSync(join(missing, 'data', 'contoh.json')), { code: 'ENOENT' })

    const tanpaJalur = jalankanGuard({ CI: '1', EDUMURIA_LEGACY_ROOT: '' })
    assert.notEqual(tanpaJalur.status, 0)
    assert.match(tanpaJalur.stderr, /Migrasi lama nonaktif/)

    const jalurRelatif = jalankanGuard({ CI: '', EDUMURIA_LEGACY_ROOT: 'sumber-lama-tidak-ada' })
    assert.notEqual(jalurRelatif.status, 0)
    assert.match(jalurRelatif.stderr, /Migrasi lama nonaktif/)

    const jalurHilangSaatCi = jalankanGuard({ CI: '1', EDUMURIA_LEGACY_ROOT: missing })
    assert.notEqual(jalurHilangSaatCi.status, 0)
    assert.match(jalurHilangSaatCi.stderr, /Migrasi lama nonaktif/)

    for (const script of migrateScripts) {
      assert.equal(existsSync(resolve(root, script)), true, script)
      const source = readFileSync(resolve(root, script), 'utf8')
      assert.match(source, /legacy-input\.mjs/)
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
})

test('perintah tes dan verify tidak memanggil skrip migrasi', () => {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
  for (const name of ['test', 'build', 'verify', 'lint', 'check:worker', 'plan']) {
    assert.equal(String(pkg.scripts[name]).includes('scripts/migrate'), false, name)
  }
  assert.match(pkg.scripts.verify, /wrangler deploy --dry-run/)
  assert.equal(pkg.scripts.verify.includes('wrangler deploy --dry-run'), true)
  assert.equal(/wrangler deploy(?! --dry-run)/.test(pkg.scripts.verify), false)
})
