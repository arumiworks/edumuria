import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { rebrandText, sanitizeDocId } from './firebase-rest.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const WORKSPACE_ROOT = path.resolve(ROOT, '..')
const DATA_ROOT = path.join(WORKSPACE_ROOT, 'edunexa-clone-data', 'data')
const MAP_PATH = path.join(WORKSPACE_ROOT, 'institution-npsn-map.json')
const CHECKPOINT_PATH = path.join(WORKSPACE_ROOT, 'r2-upload-checkpoint.json')

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const LOGOS_ONLY = args.includes('--logos-only')
const INDEX_ONLY = args.includes('--index-only')
const MODULS_ONLY = args.includes('--moduls-only')
const BUCKET = args.find((a) => a.startsWith('--bucket='))?.slice('--bucket='.length) || 'edumuria-assets'
const ACCOUNT_ID =
  args.find((a) => a.startsWith('--account='))?.slice('--account='.length) ||
  process.env.CLOUDFLARE_ACCOUNT_ID ||
  '2fa468b852e6e4e75dc39efecc4638d9'
const CONCURRENCY = Number(args.find((a) => a.startsWith('--concurrency='))?.split('=')[1] || 32)
const LIMIT = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1] || Infinity)

let currentToken = ''
let refreshingPromise = null

function readWranglerOAuthToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN
  const candidates = [
    path.join(os.homedir(), 'AppData', 'Roaming', 'xdg.config', '.wrangler', 'config', 'default.toml'),
    path.join(os.homedir(), '.config', '.wrangler', 'config', 'default.toml'),
  ]
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue
    const txt = fs.readFileSync(p, 'utf8')
    const m = txt.match(/oauth_token\s*=\s*"([^"]+)"/)
    if (m) return m[1]
  }
  throw new Error('Tidak menemukan CLOUDFLARE_API_TOKEN atau token Wrangler lokal. Jalankan npx wrangler login dulu.')
}

async function refreshWranglerToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN
  if (!refreshingPromise) {
    refreshingPromise = Promise.resolve().then(() => {
      try {
        execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['wrangler', 'whoami'], {
          cwd: ROOT,
          stdio: 'ignore',
        })
      } catch {
        // ignore
      }
      currentToken = readWranglerOAuthToken()
      refreshingPromise = null
      return currentToken
    })
  }
  return refreshingPromise
}

function walkFiles(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...walkFiles(p))
    else out.push(p)
  }
  return out
}

function parseDataUrl(dataUrl) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/)
  if (!m) return null
  return { contentType: m[1], buffer: Buffer.from(m[2], 'base64') }
}

async function putR2Object(objectKey, buffer, contentType, maxRetries = 5) {
  const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/')
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${encodeURIComponent(BUCKET)}/objects/${encodedKey}`
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${currentToken}`,
        'Content-Type': contentType,
      },
      body: buffer,
    })
    if (res.ok) return true
    if (res.status === 401 && attempt < maxRetries) {
      await refreshWranglerToken()
      continue
    }
    if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, Math.min(15000, 800 * 2 ** attempt)))
      continue
    }
    const errTxt = await res.text().catch(() => '')
    throw new Error(`R2 PUT ${res.status} (${objectKey}): ${errTxt.slice(0, 250)}`)
  }
  return false
}

function buildSchoolModuleIndexes(instMap) {
  const moduls = JSON.parse(
    fs.readFileSync(path.join(DATA_ROOT, 'firestore', 'modul_konten.json'), 'utf8'),
  )
  const byNpsn = new Map()
  for (const m of moduls) {
    const school = instMap[m.institutionId]
    if (!school) continue
    const npsn = school.npsn
    const storagePath = String(m.storagePath || '').trim()
    if (!storagePath) continue
    const kind = m.kind === 'soal' || String(m._id || '').includes('__soal__') ? 'soal' : 'rpm'
    const entry = {
      id: sanitizeDocId(m._id),
      kind,
      title: rebrandText(String(m.title || (kind === 'soal' ? 'Bank Soal' : 'Modul Ajar'))),
      mapel: rebrandText(String(m.mapel || 'Umum')),
      kelas: String(m.className || m.classId || 'Kelas 1').trim(),
      academicYear: String(m.academicYear || '2026/2027'),
      academicDate: String(m.academicDate || ''),
      createdBy: String(m.createdBy || ''),
      updatedAt: String(m.updatedAt || m._updateTime || ''),
      storagePath,
      bytes: Number(m.bytes || m.size || 0),
    }
    if (!byNpsn.has(npsn)) byNpsn.set(npsn, [])
    byNpsn.get(npsn).push(entry)
  }

  const jobs = []
  for (const [npsn, items] of byNpsn.entries()) {
    items.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    jobs.push({
      key: `modul_index/${sanitizeDocId(npsn)}.json`,
      contentType: 'application/json; charset=utf-8',
      buffer: Buffer.from(
        JSON.stringify({ npsn, count: items.length, items }),
        'utf8',
      ),
    })
  }
  return jobs
}

async function runPool(items, concurrency, fn) {
  let idx = 0
  async function worker() {
    while (idx < items.length) {
      const i = idx++
      await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length || 1) }, () => worker()))
}

async function main() {
  const instMap = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'))
  const rtdbInst = JSON.parse(
    fs.readFileSync(path.join(DATA_ROOT, 'rtdb', 'rtdb_institutions.json'), 'utf8'),
  )

  const logoJobs = []
  if (!MODULS_ONLY && !INDEX_ONLY) {
    for (const [instId, raw] of Object.entries(rtdbInst)) {
      const m = instMap[instId]
      const dataUrl = raw?.schoolProfile?.logoSekolah
      if (!m || !dataUrl) continue
      const parsed = parseDataUrl(dataUrl)
      if (!parsed) continue
      logoJobs.push({
        key: `school_logos/${sanitizeDocId(m.npsn)}.png`,
        contentType: parsed.contentType,
        buffer: parsed.buffer,
      })
    }
  }

  const indexJobs = !LOGOS_ONLY && !MODULS_ONLY ? buildSchoolModuleIndexes(instMap) : []
  const modulDir = path.join(DATA_ROOT, 'modul_konten')
  const allModulFiles = LOGOS_ONLY || INDEX_ONLY ? [] : walkFiles(modulDir)
  const modulFiles = allModulFiles.slice(0, LIMIT)

  console.log(
    JSON.stringify(
      {
        mode: APPLY ? 'APPLY (LIVE UPLOAD KE R2)' : 'DRY-RUN (NO UPLOADS)',
        accountId: ACCOUNT_ID,
        bucket: BUCKET,
        logoCount: logoJobs.length,
        schoolIndexCount: indexJobs.length,
        modulBinCount: modulFiles.length,
        concurrency: CONCURRENCY,
      },
      null,
      2,
    ),
  )

  if (!APPLY) {
    console.log('\nDry-run selesai. Jalankan dengan --apply untuk mengunggah ke Cloudflare R2.')
    return
  }

  currentToken = readWranglerOAuthToken()
  const doneSet = new Set(
    fs.existsSync(CHECKPOINT_PATH) ? JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8')) : [],
  )
  const saveCheckpoint = () => {
    fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(Array.from(doneSet)), 'utf8')
  }

  // 1. Upload logos
  let logosUploaded = 0
  if (logoJobs.length) {
    await runPool(logoJobs, 16, async (job) => {
      if (doneSet.has(job.key)) return
      await putR2Object(job.key, job.buffer, job.contentType)
      doneSet.add(job.key)
      logosUploaded++
    })
    if (logosUploaded > 0) saveCheckpoint()
    console.log(`[R2] Logo sekolah terunggah: ${logosUploaded} (total: ${logoJobs.length})`)
  }

  // 2. Upload per-school module indexes (always overwrite to keep fresh)
  let indexesUploaded = 0
  if (indexJobs.length) {
    await runPool(indexJobs, 16, async (job) => {
      await putR2Object(job.key, job.buffer, job.contentType)
      indexesUploaded++
    })
    console.log(`[R2] Indeks modul per sekolah terunggah: ${indexesUploaded}/${indexJobs.length}`)
  }

  // 3. Upload all real .bin files
  let uploaded = 0
  let skipped = 0
  let failed = 0
  const startTime = Date.now()
  if (modulFiles.length) {
    await runPool(modulFiles, CONCURRENCY, async (filePath) => {
      const relKey = path.relative(DATA_ROOT, filePath).replace(/\\/g, '/')
      if (doneSet.has(relKey)) {
        skipped++
        return
      }
      try {
        const buf = fs.readFileSync(filePath)
        await putR2Object(relKey, buf, 'application/gzip')
        doneSet.add(relKey)
        uploaded++
        if (uploaded % 500 === 0) {
          saveCheckpoint()
          const elapsedSec = Math.max(1, Math.round((Date.now() - startTime) / 1000))
          const rate = (uploaded / elapsedSec).toFixed(1)
          console.log(
            `[R2] modul uploaded=${uploaded} skipped=${skipped} failed=${failed} total=${uploaded + skipped}/${modulFiles.length} (${rate} files/s)`,
          )
        }
      } catch (err) {
        failed++
        console.error(`[R2] Gagal ${relKey}:`, err.message)
      }
    })
    saveCheckpoint()
  }

  console.log(
    `Upload R2 selesai! logos=${logosUploaded}, indexes=${indexesUploaded}, moduls=${uploaded}, skipped=${skipped}, failed=${failed}`,
  )
}

main().catch((err) => {
  console.error('ERROR:', err.message)
  process.exit(1)
})
