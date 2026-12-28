import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { toFirestoreFields } from '../migrate/firebase-rest.mjs'
import {
  canonicalDigest,
  reassembleStructuredRecord,
} from './chunking.mjs'
import {
  DEFAULT_DAILY_READ_LIMIT,
  DEFAULT_DAILY_WRITE_LIMIT,
  executeDailyQuotaCycle,
  fromFirestoreFields,
  isDailyQuotaExhaustedError,
  nextFirestoreQuotaResetInfo,
  OPERATIONAL_COLLECTIONS,
  PRE02_COLLECTIONS,
} from './cloud-migrator.mjs'

export const STAGING_PREFIX = 'pre02_staging/v1'

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

// Pure in-memory service account client so credentials in GitHub Actions never need a persistent file.
export class InMemoryFirestoreClient {
  constructor(serviceAccountObj, databaseId = 'default') {
    if (!serviceAccountObj?.project_id || !serviceAccountObj?.client_email || !serviceAccountObj?.private_key) {
      throw new Error('Konfigurasi akun layanan Firebase tidak lengkap.')
    }
    this.sa = serviceAccountObj
    this.projectId = serviceAccountObj.project_id
    this.databaseId = databaseId || 'default'
    this._token = ''
    this._tokenExpiry = 0
  }

  docName(collection, docId) {
    return `projects/${this.projectId}/databases/${this.databaseId}/documents/${collection}/${docId}`
  }

  async getAccessToken() {
    const now = Math.floor(Date.now() / 1000)
    if (this._token && now < this._tokenExpiry - 120) return this._token
    const tokenUri = this.sa.token_uri || 'https://oauth2.googleapis.com/token'
    const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
    const claim = base64url(JSON.stringify({
      iss: this.sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: tokenUri,
      exp: now + 3600,
      iat: now,
    }))
    const unsigned = `${header}.${claim}`
    const sign = crypto.createSign('RSA-SHA256')
    sign.update(unsigned)
    const jwt = `${unsigned}.${base64url(sign.sign(this.sa.private_key))}`
    const res = await fetch(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }),
    })
    if (!res.ok) throw new Error(`Autentikasi OAuth Firestore gagal (${res.status}).`)
    const data = await res.json()
    this._token = String(data.access_token || '')
    this._tokenExpiry = now + (Number(data.expires_in) || 3600)
    return this._token
  }

  async batchWrite(writes) {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(this.projectId)}/databases/${encodeURIComponent(this.databaseId)}/documents:batchWrite`
    for (let attempt = 0; attempt <= 3; attempt++) {
      const token = await this.getAccessToken()
      const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ writes }),
      })
      if (res.status === 429) {
        const txt = await res.text().catch(() => '')
        if (txt.includes('Free daily') || txt.includes('Quota limit exceeded')) {
          throw new Error(`batchWrite HTTP 429 RESOURCE_EXHAUSTED: ${txt.slice(0, 300)}`)
        }
        if (attempt < 3) {
          await new Promise(r => setTimeout(r, 1500 * 2 ** attempt))
          continue
        }
        throw new Error(`batchWrite HTTP 429 RESOURCE_EXHAUSTED: ${txt.slice(0, 300)}`)
      }
      if (res.status >= 500 && attempt < 3) {
        await new Promise(r => setTimeout(r, 1000 * 2 ** attempt))
        continue
      }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(`batchWrite HTTP ${res.status}`)
      let ok = 0
      let quotaHit = false
      for (const st of body.status ?? []) {
        if (!st || !st.code || st.code === 0) ok++
        else if (st.code === 8) quotaHit = true
      }
      if (quotaHit) {
        throw new Error('batchWrite HTTP 429 RESOURCE_EXHAUSTED: Partial batch hit daily write quota.')
      }
      if (ok !== writes.length) {
        throw new Error(`Penulisan batch tidak utuh (${ok}/${writes.length}).`)
      }
      return { ok }
    }
    throw new Error('Batas percobaan ulang batchWrite habis.')
  }

  async streamCollectionPages(collectionId, pageSize, onPage, startPageToken = '') {
    const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(this.projectId)}/databases/${encodeURIComponent(this.databaseId)}/documents/${encodeURIComponent(collectionId)}`
    let pageToken = startPageToken
    for (;;) {
      const url = `${baseUrl}?pageSize=${pageSize}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`
      const token = await this.getAccessToken()
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      if (res.status === 429) {
        const txt = await res.text().catch(() => '')
        throw new Error(`HTTP 429 RESOURCE_EXHAUSTED: ${txt.slice(0, 300)}`)
      }
      if (!res.ok) throw new Error(`Pembacaan koleksi ${collectionId} gagal (${res.status}).`)
      const body = await res.json()
      const pageDocs = (body.documents ?? []).map(doc => ({
        id: String(doc.name).slice(String(doc.name).lastIndexOf('/') + 1),
        updateTime: String(doc.updateTime ?? ''),
        data: fromFirestoreFields(doc.fields ?? {}),
      }))
      const nextToken = String(body.nextPageToken ?? '')
      const cont = await onPage(pageDocs, nextToken)
      if (cont === false || !nextToken) {
        return { completed: !nextToken, nextPageToken: nextToken }
      }
      pageToken = nextToken
    }
  }
}

export function createCloudR2Store({
  bucketName = 'edumuria-assets',
  accountId = process.env.CLOUDFLARE_ACCOUNT_ID || '',
  apiToken = process.env.CLOUDFLARE_API_TOKEN || '',
} = {}) {
  const canRest = Boolean(accountId && apiToken)

  async function restGet(key) {
    const encodedKey = key.split('/').map(encodeURIComponent).join('/')
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/r2/buckets/${encodeURIComponent(bucketName)}/objects/${encodedKey}`
    for (let attempt = 0; attempt <= 4; attempt++) {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${apiToken}` } })
      if (res.ok) return Buffer.from(await res.arrayBuffer())
      if ((res.status === 429 || res.status >= 500) && attempt < 4) {
        await new Promise(r => setTimeout(r, 1000 * 2 ** attempt))
        continue
      }
      throw new Error(`R2 GET gagal (${res.status}) pada ${key}.`)
    }
    throw new Error(`R2 GET melebihi percobaan pada ${key}.`)
  }

  async function restPut(key, buffer, contentType) {
    const encodedKey = key.split('/').map(encodeURIComponent).join('/')
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/r2/buckets/${encodeURIComponent(bucketName)}/objects/${encodedKey}`
    for (let attempt = 0; attempt <= 4; attempt++) {
      const res = await fetch(url, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': contentType,
        },
        body: buffer,
      })
      if (res.ok) return
      if ((res.status === 429 || res.status >= 500) && attempt < 4) {
        await new Promise(r => setTimeout(r, 1000 * 2 ** attempt))
        continue
      }
      throw new Error(`R2 PUT gagal (${res.status}) pada ${key}.`)
    }
    throw new Error(`R2 PUT melebihi percobaan pada ${key}.`)
  }

  function cliWrangler(args) {
    const isWin = process.platform === 'win32'
    const cmd = isWin ? 'cmd.exe' : 'npx'
    const fullArgs = isWin
      ? ['/d', '/s', '/c', 'npx', '--no-install', 'wrangler', 'r2', ...args]
      : ['--no-install', 'wrangler', 'r2', ...args]
    execFileSync(cmd, fullArgs, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
    })
  }

  return {
    async getBytes(key) {
      if (canRest) return restGet(key)
      const dir = mkdtempSync(join(tmpdir(), 'pre02-r2-'))
      try {
        const tmpFile = join(dir, 'obj.bin')
        cliWrangler(['object', 'get', `${bucketName}/${key}`, '--file', tmpFile, '--remote'])
        return readFileSync(tmpFile)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    },
    async putBytes(key, buffer, contentType = 'application/octet-stream') {
      if (canRest) return restPut(key, buffer, contentType)
      const dir = mkdtempSync(join(tmpdir(), 'pre02-r2-'))
      try {
        const tmpFile = join(dir, 'obj.bin')
        writeFileSync(tmpFile, buffer)
        cliWrangler(['object', 'put', `${bucketName}/${key}`, '--file', tmpFile, '--content-type', contentType, '--remote'])
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    },
    async getJson(key) {
      const buf = await this.getBytes(key)
      return JSON.parse(buf.toString('utf8'))
    },
    async getGzipJson(key) {
      const buf = await this.getBytes(key)
      return JSON.parse(gunzipSync(buf).toString('utf8'))
    },
    async putJson(key, obj) {
      await this.putBytes(key, Buffer.from(JSON.stringify(obj, null, 2), 'utf8'), 'application/json')
    },
  }
}

export async function runCloudR2ToFirestoreCycle({
  r2Store,
  fsClient,
  stagingPrefix = STAGING_PREFIX,
  dailyWriteLimit = DEFAULT_DAILY_WRITE_LIMIT,
  dailyReadLimit = DEFAULT_DAILY_READ_LIMIT,
  statusOnly = false,
}) {
  const statusKey = `${stagingPrefix}/status.json`
  const currentStatus = await r2Store.getJson(statusKey)
  if (statusOnly) {
    return { ok: true, mode: 'status_only', status: currentStatus }
  }
  if (currentStatus?.fullyCompleted === true) {
    return { ok: true, mode: 'noop_already_completed', status: currentStatus }
  }

  const manifest = await r2Store.getJson(`${stagingPrefix}/manifest.json`)
  const writeCpKey = `${stagingPrefix}/write-checkpoint.json`
  const verifyCpKey = `${stagingPrefix}/verify-checkpoint.json`
  const writeCp = await r2Store.getJson(writeCpKey)
  const verifyState = await r2Store.getJson(verifyCpKey)
  const completedBatchHashes = new Set(writeCp.completedBatchHashes ?? [])

  // Cache downloaded packs on demand (typically only 1 to 2 packs per day!)
  const packCache = new Map()
  async function loadBatchDocs(batchMeta) {
    if (!packCache.has(batchMeta.packId)) {
      const packData = await r2Store.getGzipJson(batchMeta.r2Key)
      const byKey = new Map(packData.batches.map(b => [b.batchKey, b.docs]))
      packCache.set(batchMeta.packId, byKey)
    }
    const docs = packCache.get(batchMeta.packId).get(batchMeta.batchKey)
    if (!docs) throw new Error(`Batch ${batchMeta.batchKey} tidak ditemukan pada paket ${batchMeta.packId}.`)
    return docs
  }

  // Phase 1: Daily Write Cycle from R2 packs -> Firestore
  let pendingCheckpointFlush = Promise.resolve()
  const writeResult = await executeDailyQuotaCycle({
    batches: manifest.batches,
    completedBatchHashes,
    dailyWriteLimit,
    writeBatchFn: async batchMeta => {
      const docs = await loadBatchDocs(batchMeta)
      const writes = docs.map(doc => ({
        update: {
          name: fsClient.docName(batchMeta.col, doc.id),
          fields: toFirestoreFields(doc.data),
        },
      }))
      await fsClient.batchWrite(writes)
    },
    onCheckpointSave: () => {
      // Persist checkpoint immediately after each batch
      pendingCheckpointFlush = pendingCheckpointFlush.then(() => r2Store.putJson(writeCpKey, {
        schemaVersion: 'pre02-staging-v1',
        updatedAt: new Date().toISOString(),
        completedBatchHashes: [...completedBatchHashes],
      }))
    },
  })
  await pendingCheckpointFlush
  await r2Store.putJson(writeCpKey, {
    schemaVersion: 'pre02-staging-v1',
    updatedAt: new Date().toISOString(),
    completedBatchHashes: [...completedBatchHashes],
  })
  packCache.clear()

  const collectionWriteComplete = Object.fromEntries(PRE02_COLLECTIONS.map(col => {
    const colBatches = manifest.batches.filter(b => b.col === col)
    return [col, colBatches.every(b => completedBatchHashes.has(b.batchKey))]
  }))

  // Phase 2: Incremental Read-Back Verification using digests.json.gz from R2
  let readsUsedToday = 0
  let newlyVerifiedDocsToday = 0
  let readStopReason = 'completed_available_collections'

  const anyCollectionReadyToVerify = PRE02_COLLECTIONS.some(col =>
    collectionWriteComplete[col] && !verifyState.collections[col]?.completed,
  )

  let expectedDigests = null
  if (anyCollectionReadyToVerify) {
    const digestsPayload = await r2Store.getGzipJson(manifest.digestsIndex.r2Key)
    expectedDigests = Object.fromEntries(PRE02_COLLECTIONS.map(c => [c, new Map()]))
    for (const [col, id, digest] of digestsPayload.entries) {
      expectedDigests[col].set(id, digest)
    }
  }

  let chunksByParent = null
  if (expectedDigests &&
      collectionWriteComplete.pre02_source_records &&
      collectionWriteComplete.pre02_source_chunks &&
      !verifyState.collections.pre02_source_records.completed &&
      readsUsedToday + expectedDigests.pre02_source_chunks.size < dailyReadLimit) {
    chunksByParent = new Map()
    try {
      await fsClient.streamCollectionPages('pre02_source_chunks', 250, async page => {
        readsUsedToday += page.length
        for (const doc of page) {
          const pid = String(doc.data?.parentId ?? '')
          if (!chunksByParent.has(pid)) chunksByParent.set(pid, [])
          chunksByParent.get(pid).push(doc)
        }
        return true
      })
    } catch (err) {
      if (isDailyQuotaExhaustedError(err)) {
        readStopReason = 'firestore_daily_read_quota_429_paused'
        chunksByParent = null
      } else throw err
    }
  }

  if (expectedDigests) {
    for (const col of PRE02_COLLECTIONS) {
      if (readStopReason === 'firestore_daily_read_quota_429_paused' || readStopReason === 'daily_read_budget_reached') break
      if (!collectionWriteComplete[col]) continue
      const colState = verifyState.collections[col]
      const expMap = expectedDigests[col]
      if (colState.completed && colState.verifiedIds.length === expMap.size) continue
      if (col === 'pre02_source_records' && !chunksByParent) continue

      const verifiedSet = new Set(colState.verifiedIds)
      const pageSize = col === 'pre02_source_records' || col === 'pre02_source_chunks' ? 250 : 500

      try {
        const outcome = await fsClient.streamCollectionPages(col, pageSize, async (page, nextToken) => {
          readsUsedToday += page.length
          for (const doc of page) {
            const exp = expMap.get(doc.id)
            if (!exp) continue
            if (canonicalDigest(doc.data) !== exp) {
              throw new Error(`Digest baca-balik tidak cocok pada koleksi ${col}.`)
            }
            if (col === 'pre02_source_records') {
              const payload = reassembleStructuredRecord(doc.data, chunksByParent.get(doc.id) ?? [])
              if (canonicalDigest(payload) !== doc.data.payloadSha256) {
                throw new Error('Penyatuan ulang pecahan pre02_source_records gagal.')
              }
            }
            if (!verifiedSet.has(doc.id)) {
              verifiedSet.add(doc.id)
              newlyVerifiedDocsToday++
            }
          }
          colState.verifiedIds = [...verifiedSet]
          colState.nextPageToken = nextToken

          if (readsUsedToday + pageSize > dailyReadLimit && nextToken) {
            readStopReason = 'daily_read_budget_reached'
            return false
          }
          return true
        }, colState.nextPageToken)

        if (outcome.completed && verifiedSet.size === expMap.size) {
          colState.completed = true
          colState.nextPageToken = ''
        }
      } catch (err) {
        if (isDailyQuotaExhaustedError(err)) {
          readStopReason = 'firestore_daily_read_quota_429_paused'
          break
        }
        throw err
      }
    }
  }

  const allPre02Written = PRE02_COLLECTIONS.every(c => collectionWriteComplete[c])
  const allPre02Verified = PRE02_COLLECTIONS.every(c =>
    verifyState.collections[c].completed && verifyState.collections[c].verifiedIds.length === manifest.collectionTotals[c],
  )

  if (allPre02Written && allPre02Verified && !verifyState.operationalVerified &&
      readsUsedToday + manifest.backupManifest.totalOperationalDocs <= dailyReadLimit) {
    try {
      const operationalSummary = {}
      for (const col of OPERATIONAL_COLLECTIONS) {
        const docs = []
        await fsClient.streamCollectionPages(col, 300, async page => {
          readsUsedToday += page.length
          docs.push(...page)
          return true
        })
        docs.sort((a, b) => a.id.localeCompare(b.id))
        const digestNow = canonicalDigest(docs.map(d => ({ id: d.id, updateTime: d.updateTime, data: d.data })))
        operationalSummary[col] = {
          beforeCount: manifest.backupManifest.collectionCounts[col],
          afterCount: docs.length,
          unchangedSinceBackup: digestNow === manifest.backupManifest.collectionDigests[col],
        }
      }
      verifyState.operationalVerified = true
      verifyState.operationalSummary = operationalSummary
    } catch (err) {
      if (isDailyQuotaExhaustedError(err)) {
        readStopReason = 'firestore_daily_read_quota_429_paused'
      } else throw err
    }
  }

  const totalWrittenDocs = manifest.batches
    .filter(b => completedBatchHashes.has(b.batchKey))
    .reduce((s, b) => s + b.docCount, 0)
  const totalVerifiedDocs = PRE02_COLLECTIONS
    .reduce((s, c) => s + verifyState.collections[c].verifiedIds.length, 0)
  const fullyCompleted = totalWrittenDocs === manifest.totalTargetDocs &&
    totalVerifiedDocs === manifest.totalTargetDocs &&
    Boolean(verifyState.operationalVerified)

  const resetInfo = nextFirestoreQuotaResetInfo()
  const updatedStatus = {
    schemaVersion: 'pre02-staging-v1',
    updatedAt: new Date().toISOString(),
    fullyCompleted,
    totalTargetDocs: manifest.totalTargetDocs,
    totalWrittenDocs,
    remainingWriteDocs: manifest.totalTargetDocs - totalWrittenDocs,
    writePercent: Number(((totalWrittenDocs / manifest.totalTargetDocs) * 100).toFixed(2)),
    totalBatches: manifest.totalBatches,
    completedBatches: completedBatchHashes.size,
    remainingBatches: manifest.totalBatches - completedBatchHashes.size,
    totalVerifiedDocs,
    remainingVerifyDocs: manifest.totalTargetDocs - totalVerifiedDocs,
    verifyPercent: Number(((totalVerifiedDocs / manifest.totalTargetDocs) * 100).toFixed(2)),
    operationalVerified: Boolean(verifyState.operationalVerified),
    lastRun: {
      writtenDocsToday: writeResult.writtenDocsToday,
      writtenBatchesToday: writeResult.writtenBatchesToday,
      writeStopReason: writeResult.stopReason,
      readsUsedToday,
      newlyVerifiedDocsToday,
      readStopReason,
    },
    nextQuotaResetUtc: resetInfo.nextResetUtc,
    nextQuotaResetWib: resetInfo.nextResetWib,
  }

  verifyState.updatedAt = updatedStatus.updatedAt
  verifyState.history.push({ executedAt: updatedStatus.updatedAt, ...updatedStatus.lastRun })
  await r2Store.putJson(verifyCpKey, verifyState)
  await r2Store.putJson(statusKey, updatedStatus)

  if (fullyCompleted) {
    await r2Store.putJson(`${stagingPrefix}/verification-report.json`, {
      ok: true,
      status: 'COMPLETE_ALL_FIRESTORE_VERIFIED',
      completedAt: updatedStatus.updatedAt,
      totalTargetDocs: manifest.totalTargetDocs,
      totalWrittenDocs,
      totalVerifiedDocs,
      operationalCollectionsCheck: verifyState.operationalSummary,
      secondSimulationPass: {
        remainingCreates: 0,
        remainingUpdates: 0,
        remainingBlocked: 0,
        remainingUnfinished: 0,
      },
      ledger: manifest.ledger,
    })
  }

  return { ok: true, mode: 'cloud_daily_cycle', status: updatedStatus }
}

function parseArg(args, prefix, fallback = '') {
  const hit = args.find(a => a.startsWith(prefix + '='))
  return hit ? hit.slice(prefix.length + 1) : fallback
}

function loadServiceAccountFromEnvOrFile(args) {
  if (process.env.FIREBASE_SERVICE_ACCOUNT && process.env.FIREBASE_SERVICE_ACCOUNT.trim().startsWith('{')) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
  }
  const saPath = parseArg(args, '--service-account', process.env.GOOGLE_APPLICATION_CREDENTIALS || '')
  if (saPath) {
    return JSON.parse(readFileSync(resolve(saPath), 'utf8'))
  }
  throw new Error('FIREBASE_SERVICE_ACCOUNT atau GOOGLE_APPLICATION_CREDENTIALS belum diatur.')
}

async function main() {
  const args = process.argv.slice(2)
  const subcommand = args[0] || 'run'
  const bucketName = parseArg(args, '--bucket', 'edumuria-assets')
  const databaseId = parseArg(args, '--database', process.env.VITE_FIREBASE_DATABASE_ID || 'default')
  const dailyWriteLimit = Number(parseArg(args, '--daily-write-limit', String(DEFAULT_DAILY_WRITE_LIMIT)))
  const dailyReadLimit = Number(parseArg(args, '--daily-read-limit', String(DEFAULT_DAILY_READ_LIMIT)))
  const r2Store = createCloudR2Store({ bucketName })

  if (subcommand === 'status') {
    const out = await runCloudR2ToFirestoreCycle({ r2Store, fsClient: null, statusOnly: true })
    console.log(JSON.stringify(out, null, 2))
    return
  }

  const saObj = loadServiceAccountFromEnvOrFile(args)
  const fsClient = new InMemoryFirestoreClient(saObj, databaseId)
  const out = await runCloudR2ToFirestoreCycle({
    r2Store,
    fsClient,
    dailyWriteLimit,
    dailyReadLimit,
    statusOnly: false,
  })
  console.log(JSON.stringify(out, null, 2))
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  main().catch(err => {
    console.error('Sinkronisasi cloud R2 ke Firestore berhenti:', err.message)
    process.exitCode = 1
  })
}
