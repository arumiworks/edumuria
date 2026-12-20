import fs from 'node:fs'
import path from 'node:path'
import { FirebaseRestClient, sanitizeDocId } from './firebase-rest.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const WORKSPACE_ROOT = path.resolve(ROOT, '..')
const DATA_ROOT = path.join(WORKSPACE_ROOT, 'edunexa-clone-data', 'data')
const MAP_PATH = path.join(WORKSPACE_ROOT, 'institution-npsn-map.json')
const CHECKPOINT_PATH = path.join(WORKSPACE_ROOT, 'storage-upload-checkpoint.json')
const DEFAULT_SA_PATH = path.join(
  WORKSPACE_ROOT,
  'edumuriaapp-firebase-adminsdk-fbsvc-c4fce34174.json',
)

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const LOGOS_ONLY = args.includes('--logos-only')
const MODULS_ONLY = args.includes('--moduls-only')
const BUCKET_ARG = args.find((a) => a.startsWith('--bucket='))
const CONCURRENCY = Number(args.find((a) => a.startsWith('--concurrency='))?.split('=')[1] || 12)
const SA_PATH = args.find((a) => a.startsWith('--sa='))?.slice('--sa='.length) || DEFAULT_SA_PATH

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
        objectPath: `school_logos/${sanitizeDocId(m.npsn)}.png`,
        contentType: parsed.contentType,
        buffer: parsed.buffer,
      })
    }
  }

  const modulDir = path.join(DATA_ROOT, 'modul_konten')
  const modulFiles = LOGOS_ONLY ? [] : walkFiles(modulDir)

  console.log(
    JSON.stringify(
      {
        mode: APPLY ? 'APPLY (LIVE UPLOAD)' : 'DRY-RUN (NO UPLOADS)',
        logoCount: logoJobs.length,
        modulBinCount: modulFiles.length,
        concurrency: CONCURRENCY,
      },
      null,
      2,
    ),
  )

  if (!APPLY) {
    console.log('\nDry-run selesai. Jalankan dengan --apply --bucket=<nama-bucket> untuk upload.')
    return
  }

  const client = new FirebaseRestClient(SA_PATH)
  let bucketName = BUCKET_ARG ? BUCKET_ARG.slice('--bucket='.length) : ''
  if (!bucketName) {
    const buckets = await client.listBuckets()
    if (!buckets.length) {
      throw new Error(
        `Belum ada Firebase Storage bucket di proyek ${client.projectId}! Aktifkan Storage di Firebase Console terlebih dahulu.`,
      )
    }
    bucketName = buckets[0].name
  }
  console.log('Target bucket:', bucketName)

  const doneSet = new Set(
    fs.existsSync(CHECKPOINT_PATH) ? JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8')) : [],
  )

  const saveCheckpoint = () => {
    fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(Array.from(doneSet)), 'utf8')
  }

  // Upload logos first
  for (const job of logoJobs) {
    if (doneSet.has(job.objectPath)) continue
    await client.uploadStorageObject(bucketName, job.objectPath, job.buffer, job.contentType)
    doneSet.add(job.objectPath)
  }
  saveCheckpoint()
  console.log(`Logo sekolah terupload: ${logoJobs.length}`)

  // Upload modul .bin files with concurrency & checkpointing
  let idx = 0
  let uploaded = 0
  let failed = 0
  async function worker() {
    while (idx < modulFiles.length) {
      const current = modulFiles[idx++]
      const rel = path.relative(DATA_ROOT, current).replace(/\\/g, '/')
      if (doneSet.has(rel)) continue
      try {
        const buf = fs.readFileSync(current)
        await client.uploadStorageObject(bucketName, rel, buf, 'application/gzip')
        doneSet.add(rel)
        uploaded++
        if (uploaded % 200 === 0) {
          saveCheckpoint()
          console.log(`[Storage] uploaded=${uploaded} failed=${failed} totalDone=${doneSet.size}/${modulFiles.length}`)
        }
      } catch (err) {
        failed++
        console.error(`Gagal upload ${rel}:`, err.message)
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()))
  saveCheckpoint()
  console.log(`Upload Storage selesai! uploaded=${uploaded}, failed=${failed}`)
}

main().catch((err) => {
  console.error('ERROR:', err.message)
  process.exit(1)
})
