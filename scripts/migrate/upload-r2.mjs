import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { sanitizeDocId } from './firebase-rest.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const WORKSPACE_ROOT = path.resolve(ROOT, '..')
const DATA_ROOT = path.join(WORKSPACE_ROOT, 'edunexa-clone-data', 'data')
const MAP_PATH = path.join(WORKSPACE_ROOT, 'institution-npsn-map.json')
const CHECKPOINT_PATH = path.join(WORKSPACE_ROOT, 'r2-upload-checkpoint.json')

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const LOGOS_ONLY = args.includes('--logos-only')
const MODULS_ONLY = args.includes('--moduls-only')
const BUCKET = args.find((a) => a.startsWith('--bucket='))?.slice('--bucket='.length) || 'edumuria-assets'
const ACCOUNT_ID =
  args.find((a) => a.startsWith('--account='))?.slice('--account='.length) ||
  process.env.CLOUDFLARE_ACCOUNT_ID ||
  '2fa468b852e6e4e75dc39efecc4638d9'
const CONCURRENCY = Number(args.find((a) => a.startsWith('--concurrency='))?.split('=')[1] || 16)
const LIMIT = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1] || Infinity)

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

async function putR2Object(token, objectKey, buffer, contentType, maxRetries = 4) {
  const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/')
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${encodeURIComponent(BUCKET)}/objects/${encodedKey}`
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': contentType,
      },
      body: buffer,
    })
    if (res.ok) return true
    if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt))
      continue
    }
    const errTxt = await res.text().catch(() => '')
    throw new Error(`R2 PUT ${res.status} (${objectKey}): ${errTxt.slice(0, 250)}`)
  }
  return false
}

async function main() {
  const instMap = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'))
  const rtdbInst = JSON.parse(
    fs.readFileSync(path.join(DATA_ROOT, 'rtdb', 'rtdb_institutions.json'), 'utf8'),
  )

  const logoJobs = []
  if (!MODULS_ONLY) {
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

  const modulDir = path.join(DATA_ROOT, 'modul_konten')
  const allModulFiles = LOGOS_ONLY ? [] : walkFiles(modulDir)
  const modulFiles = allModulFiles.slice(0, LIMIT)

  console.log(
    JSON.stringify(
      {
        mode: APPLY ? 'APPLY (LIVE UPLOAD KE R2)' : 'DRY-RUN (NO UPLOADS)',
        accountId: ACCOUNT_ID,
        bucket: BUCKET,
        logoCount: logoJobs.length,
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

  const token = readWranglerOAuthToken()
  const doneSet = new Set(
    fs.existsSync(CHECKPOINT_PATH) ? JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8')) : [],
  )
  const saveCheckpoint = () => {
    fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(Array.from(doneSet)), 'utf8')
  }

  // 1. Upload logos
  let logosUploaded = 0
  for (const job of logoJobs) {
    if (doneSet.has(job.key)) continue
    await putR2Object(token, job.key, job.buffer, job.contentType)
    doneSet.add(job.key)
    logosUploaded++
  }
  if (logosUploaded > 0) saveCheckpoint()
  console.log(`[R2] Logo sekolah terunggah: ${logosUploaded} (total done: ${logoJobs.length})`)

  // 2. Upload modul .bin files
  let idx = 0
  let uploaded = 0
  let failed = 0
  async function worker() {
    while (idx < modulFiles.length) {
      const filePath = modulFiles[idx++]
      const relKey = path.relative(DATA_ROOT, filePath).replace(/\\/g, '/')
      if (doneSet.has(relKey)) continue
      try {
        const buf = fs.readFileSync(filePath)
        await putR2Object(token, relKey, buf, 'application/gzip')
        doneSet.add(relKey)
        uploaded++
        if (uploaded % 200 === 0) {
          saveCheckpoint()
          console.log(`[R2] modul uploaded=${uploaded} failed=${failed} totalDone=${doneSet.size}`)
        }
      } catch (err) {
        failed++
        console.error(`[R2] Gagal ${relKey}:`, err.message)
      }
    }
  }

  if (modulFiles.length > 0) {
    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()))
    saveCheckpoint()
  }
  console.log(`Upload R2 selesai! logos=${logosUploaded}, moduls=${uploaded}, failed=${failed}`)
}

main().catch((err) => {
  console.error('ERROR:', err.message)
  process.exit(1)
})
