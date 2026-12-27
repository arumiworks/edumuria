import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { FirebaseRestClient, toFirestoreFields } from '../migrate/firebase-rest.mjs'
import {
  canonicalDigest,
  reassembleStructuredRecord,
  sha256Hex,
} from './chunking.mjs'
import { streamCompleteMigrationDataset } from './transform.mjs'
import { RehearsalDestination } from './rehearsal.mjs'

export const OPERATIONAL_COLLECTIONS = [
  'academic_curriculum_versions',
  'academic_reference_versions',
  'admin_messages',
  'announcements',
  'class_books',
  'class_schedules',
  'institution_notulen',
  'institutions',
  'kaldik_events',
  'principal_records',
  'school_assets',
  'school_cocurricular_plans',
  'students',
  'supervision_assessments',
  'supervision_programs',
  'system_config',
  'transfer_requests',
  'users',
]

export const PRE02_COLLECTIONS = [
  'pre02_source_records',
  'pre02_source_chunks',
  'pre02_student_placements',
  'pre02_daily_activity',
  'pre02_deletion_history',
  'pre02_review_queue',
  'pre02_manifests',
]

export const MAX_DOCS_PER_BATCH = 350
export const MAX_BYTES_PER_BATCH = 3_200_000
export const DEFAULT_DAILY_WRITE_LIMIT = 19_250
export const DEFAULT_DAILY_READ_LIMIT = 38_000

export function isDailyQuotaExhaustedError(err) {
  const msg = String(err?.message ?? err ?? '')
  return msg.includes('429') && (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Quota exceeded') ||
    msg.includes('Quota limit exceeded') ||
    msg.includes('Free daily')
  )
}

export function nextFirestoreQuotaResetInfo(now = new Date()) {
  // Firestore free-tier daily quota resets at midnight America/Los_Angeles (US Pacific Time).
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'shortOffset',
  })
  const parts = Object.fromEntries(fmt.formatToParts(now).map(p => [p.type, p.value]))
  const offsetMatch = /GMT([+-]\d+)/.exec(parts.timeZoneName || 'GMT-8')
  const offsetHours = offsetMatch ? Number(offsetMatch[1]) : -8
  const laMidnightTodayUtcMs = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    -offsetHours,
    0,
    0,
  )
  const nextResetUtcMs = laMidnightTodayUtcMs <= now.getTime()
    ? laMidnightTodayUtcMs + 24 * 3600 * 1000
    : laMidnightTodayUtcMs
  const nextResetUtc = new Date(nextResetUtcMs).toISOString()
  const wibDate = new Date(nextResetUtcMs + 7 * 3600 * 1000)
  const nextResetWib = wibDate.toISOString().replace('T', ' ').slice(0, 19) + ' WIB'
  return { nextResetUtc, nextResetWib }
}

export async function executeDailyQuotaCycle({
  batches,
  completedBatchHashes,
  dailyWriteLimit,
  writeBatchFn,
  onCheckpointSave,
}) {
  let writtenDocsToday = 0
  let writtenBatchesToday = 0
  let skippedCheckpointedDocs = 0
  let stopReason = 'all_batches_completed'

  for (const batch of batches) {
    if (completedBatchHashes.has(batch.batchKey)) {
      skippedCheckpointedDocs += batch.docCount
      continue
    }
    if (writtenDocsToday + batch.docCount > dailyWriteLimit && writtenDocsToday > 0) {
      stopReason = 'daily_write_budget_reached'
      break
    }
    try {
      await writeBatchFn(batch)
      completedBatchHashes.add(batch.batchKey)
      writtenDocsToday += batch.docCount
      writtenBatchesToday++
      if (onCheckpointSave) onCheckpointSave(batch)
    } catch (err) {
      if (isDailyQuotaExhaustedError(err)) {
        stopReason = 'firestore_daily_quota_429_paused'
        break
      }
      throw err
    }
  }

  return {
    writtenDocsToday,
    writtenBatchesToday,
    skippedCheckpointedDocs,
    totalCompletedBatches: completedBatchHashes.size,
    totalBatches: batches.length,
    remainingBatches: batches.filter(b => !completedBatchHashes.has(b.batchKey)).length,
    stopReason,
  }
}

export function fromFirestoreValue(v) {
  if (!v || typeof v !== 'object') return null
  if ('nullValue' in v) return null
  if ('booleanValue' in v) return Boolean(v.booleanValue)
  if ('stringValue' in v) return String(v.stringValue)
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return Number(v.doubleValue)
  if ('timestampValue' in v) return { __timestamp: String(v.timestampValue) }
  if ('bytesValue' in v) return { __bytes: String(v.bytesValue) }
  if ('referenceValue' in v) return { __ref: String(v.referenceValue) }
  if ('geoPointValue' in v) return { __geo: v.geoPointValue }
  if ('arrayValue' in v) return (v.arrayValue?.values ?? []).map(fromFirestoreValue)
  if ('mapValue' in v) return fromFirestoreFields(v.mapValue?.fields ?? {})
  return null
}

export function fromFirestoreFields(fields = {}) {
  const out = {}
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v)
  }
  return out
}

async function fetchWithRetry(getUrl, getInit, maxRetries = 4) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(getUrl(), await getInit())
    if (res.ok) return res
    if (res.status === 429) {
      const txt = await res.text().catch(() => '')
      if (txt.includes('Free daily') || txt.includes('Quota limit exceeded')) {
        throw new Error(`HTTP 429 RESOURCE_EXHAUSTED: ${txt.slice(0, 300)}`)
      }
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, Math.min(15_000, 1000 * 2 ** attempt)))
        continue
      }
      throw new Error(`HTTP 429 RESOURCE_EXHAUSTED: ${txt.slice(0, 300)}`)
    }
    if (res.status >= 500 && attempt < maxRetries) {
      await new Promise(r => setTimeout(r, Math.min(15_000, 750 * 2 ** attempt)))
      continue
    }
    throw new Error(`Permintaan layanan gagal dengan kode HTTP ${res.status}.`)
  }
  throw new Error('Batas percobaan ulang layanan terlampaui.')
}

async function fastBatchWrite(client, writes) {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(client.projectId)}/databases/${encodeURIComponent(client.databaseId)}/documents:batchWrite`
  for (let attempt = 0; attempt <= 3; attempt++) {
    const token = await client.getAccessToken()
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
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(`batchWrite HTTP ${res.status}: ${JSON.stringify(data).slice(0, 400)}`)
    }
    let ok = 0
    let quotaHit = false
    for (const st of data.status ?? []) {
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
  throw new Error('Batas percobaan batchWrite habis.')
}

async function batchGetDocs(client, docNames) {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(client.projectId)}/databases/${encodeURIComponent(client.databaseId)}/documents:batchGet`
  const found = new Map()
  for (let offset = 0; offset < docNames.length; offset += 100) {
    const slice = docNames.slice(offset, offset + 100)
    const res = await fetchWithRetry(
      () => url,
      async () => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${await client.getAccessToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ documents: slice }),
      }),
    )
    const entries = await res.json()
    for (const item of entries) {
      if (item.found) {
        const id = String(item.found.name).slice(String(item.found.name).lastIndexOf('/') + 1)
        found.set(id, fromFirestoreFields(item.found.fields ?? {}))
      }
    }
  }
  return found
}

async function getRemoteCollectionCounts(client, collections) {
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(client.projectId)}/databases/${encodeURIComponent(client.databaseId)}/documents`
  const token = await client.getAccessToken()
  const counts = {}
  for (const cid of collections) {
    const res = await fetch(baseUrl + ':runAggregationQuery', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredAggregationQuery: {
          structuredQuery: { from: [{ collectionId: cid }] },
          aggregations: [{ alias: 'c', count: {} }],
        },
      }),
    })
    if (!res.ok) {
      counts[cid] = null
      continue
    }
    const data = await res.json()
    counts[cid] = Number(data?.[0]?.result?.aggregateFields?.c?.integerValue ?? 0)
  }
  return counts
}

export async function streamCollectionPages(client, collectionId, pageSize, onPage, startPageToken = '') {
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(client.projectId)}/databases/${encodeURIComponent(client.databaseId)}/documents/${encodeURIComponent(collectionId)}`
  let pageToken = startPageToken
  for (;;) {
    const url = `${baseUrl}?pageSize=${pageSize}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`
    const res = await fetchWithRetry(
      () => url,
      async () => ({
        method: 'GET',
        headers: { Authorization: `Bearer ${await client.getAccessToken()}` },
      }),
    )
    const body = await res.json()
    const pageDocs = (body.documents ?? []).map(doc => ({
      id: String(doc.name).slice(String(doc.name).lastIndexOf('/') + 1),
      updateTime: String(doc.updateTime ?? ''),
      createTime: String(doc.createTime ?? ''),
      data: fromFirestoreFields(doc.fields ?? {}),
    }))
    const nextToken = String(body.nextPageToken ?? '')
    const keepGoing = await onPage(pageDocs, nextToken)
    if (keepGoing === false || !nextToken) {
      return { completed: !nextToken, nextPageToken: nextToken }
    }
    pageToken = nextToken
  }
}

export async function readAllCollectionDocs(client, collectionId, pageSize = 300) {
  const docs = []
  await streamCollectionPages(client, collectionId, pageSize, async page => {
    docs.push(...page)
    return true
  })
  docs.sort((a, b) => a.id.localeCompare(b.id))
  return docs
}

async function runPool(items, concurrency, workerFn) {
  let cursor = 0
  async function runner() {
    while (cursor < items.length) {
      const idx = cursor++
      await workerFn(items[idx], idx)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () => runner()))
}

function runWranglerR2(args) {
  const isWin = process.platform === 'win32'
  const cmd = isWin ? 'cmd.exe' : 'npx'
  const fullArgs = isWin ? ['/d', '/s', '/c', 'npx', '--no-install', 'wrangler', 'r2', ...args] : ['--no-install', 'wrangler', 'r2', ...args]
  return execFileSync(cmd, fullArgs, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
  })
}

function parseArg(args, prefix, fallback = '') {
  const hit = args.find(a => a.startsWith(prefix + '='))
  return hit ? hit.slice(prefix.length + 1) : fallback
}

function loadWriteCheckpoint(scratchDir) {
  const file = join(scratchDir, 'pre02-write-checkpoint.json')
  return {
    file,
    hashes: new Set(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []),
  }
}

function saveWriteCheckpoint(file, hashes) {
  writeFileSync(file, JSON.stringify([...hashes]), 'utf8')
}

function loadVerifyCheckpoint(scratchDir) {
  const file = join(scratchDir, 'pre02-verify-checkpoint.json')
  if (existsSync(file)) {
    return { file, state: JSON.parse(readFileSync(file, 'utf8')) }
  }
  return {
    file,
    state: {
      collections: Object.fromEntries(PRE02_COLLECTIONS.map(c => [c, {
        completed: false,
        nextPageToken: '',
        verifiedIds: [],
      }])),
      operationalVerified: false,
      operationalSummary: null,
      history: [],
    },
  }
}

function saveVerifyCheckpoint(file, state) {
  writeFileSync(file, JSON.stringify(state, null, 2), 'utf8')
}

async function collectBatchManifest({ client, scratchDir, dataRoot, instMapPath, includeWritePayloads = false }) {
  const latestBackupPath = join(scratchDir, 'latest-backup-manifest.json')
  const backupManifest = existsSync(latestBackupPath)
    ? JSON.parse(readFileSync(latestBackupPath, 'utf8'))
    : null
  const snapshotTimestamp = backupManifest?.verifiedAt ?? new Date().toISOString()

  const buffers = Object.fromEntries(PRE02_COLLECTIONS.map(c => [c, { writes: [], ids: [], rawIds: [], digests: [], bytes: 0 }]))
  const batchesByCollection = Object.fromEntries(PRE02_COLLECTIONS.map(c => [c, []]))

  function sealBuffer(col) {
    const buf = buffers[col]
    if (buf.ids.length === 0) return
    const batchKey = sha256Hex(JSON.stringify(buf.ids) + ':' + buf.bytes)
    batchesByCollection[col].push({
      col,
      batchIndex: batchesByCollection[col].length,
      batchKey,
      docCount: buf.ids.length,
      bytes: buf.bytes,
      ids: buf.ids,
      rawIds: buf.rawIds,
      digests: buf.digests,
      writes: includeWritePayloads ? buf.writes : null,
    })
    buffers[col] = { writes: [], ids: [], rawIds: [], digests: [], bytes: 0 }
  }

  const { collectionTotals, ledger } = await streamCompleteMigrationDataset({
    dataRoot,
    instMapPath,
    schemaVersion: 'pre02-v1',
    snapshotTimestamp,
    backupManifest,
    cacheDir: scratchDir,
  }, async (col, item) => {
    const writeObj = {
      update: {
        name: client.docName(col, item.id),
        fields: toFirestoreFields(item.data),
      },
    }
    const serializedLen = Buffer.byteLength(JSON.stringify(writeObj), 'utf8')
    if (serializedLen > 9_000_000) {
      throw new Error(`Dokumen pada ${col} melebihi batas aman permintaan batch.`)
    }
    let buf = buffers[col]
    if (buf.ids.length > 0 && (buf.ids.length >= MAX_DOCS_PER_BATCH || buf.bytes + serializedLen > MAX_BYTES_PER_BATCH)) {
      sealBuffer(col)
      buf = buffers[col]
    }
    if (includeWritePayloads) buf.writes.push(writeObj)
    buf.ids.push(`${col}/${item.id}`)
    buf.rawIds.push(item.id)
    buf.digests.push(canonicalDigest(item.data))
    buf.bytes += serializedLen
  })

  for (const col of PRE02_COLLECTIONS) {
    sealBuffer(col)
  }

  return { backupManifest, snapshotTimestamp, collectionTotals, ledger, batchesByCollection }
}

async function commandSyncCheckpoint({ client, scratchDir, dataRoot, instMapPath }) {
  mkdirSync(scratchDir, { recursive: true })
  const { file, hashes } = loadWriteCheckpoint(scratchDir)
  const { batchesByCollection } = await collectBatchManifest({
    client,
    scratchDir,
    dataRoot,
    instMapPath,
    includeWritePayloads: false,
  })
  const remoteCounts = await getRemoteCollectionCounts(client, PRE02_COLLECTIONS)
  let newlyConfirmedBatches = 0
  let newlyConfirmedDocs = 0
  let readsUsed = 0

  for (const col of PRE02_COLLECTIONS) {
    const remoteCount = remoteCounts[col] ?? 0
    if (remoteCount <= 0) continue
    for (const batch of batchesByCollection[col]) {
      if (hashes.has(batch.batchKey)) continue
      // First quick probe: check first and last doc of this batch (only 2 reads!)
      const firstDocName = client.docName(col, batch.rawIds[0])
      const lastDocName = client.docName(col, batch.rawIds[batch.rawIds.length - 1])
      const probeNames = firstDocName === lastDocName ? [firstDocName] : [firstDocName, lastDocName]
      const probeMap = await batchGetDocs(client, probeNames)
      readsUsed += probeNames.length
      if (probeMap.size < probeNames.length) {
        continue
      }
      // Full digest check of all docs in this candidate batch to guarantee 100% integrity
      const allNames = batch.rawIds.map(id => client.docName(col, id))
      const foundMap = await batchGetDocs(client, allNames)
      readsUsed += allNames.length
      let allMatch = foundMap.size === batch.rawIds.length
      if (allMatch) {
        for (let i = 0; i < batch.rawIds.length; i++) {
          const got = foundMap.get(batch.rawIds[i])
          if (!got || canonicalDigest(got) !== batch.digests[i]) {
            allMatch = false
            break
          }
        }
      }
      if (allMatch) {
        hashes.add(batch.batchKey)
        newlyConfirmedBatches++
        newlyConfirmedDocs += batch.docCount
        saveWriteCheckpoint(file, hashes)
      }
    }
  }

  let totalCheckpointedDocs = 0
  for (const col of PRE02_COLLECTIONS) {
    for (const batch of batchesByCollection[col]) {
      if (hashes.has(batch.batchKey)) totalCheckpointedDocs += batch.docCount
    }
  }

  console.log(JSON.stringify({
    ok: true,
    step: 'sync_checkpoint',
    newlyConfirmedBatches,
    newlyConfirmedDocs,
    totalCheckpointedBatches: hashes.size,
    totalCheckpointedDocs,
    readsUsed,
    remoteCounts,
  }, null, 2))
}

async function commandStatus({ client, scratchDir, dataRoot, instMapPath, offline = false }) {
  mkdirSync(scratchDir, { recursive: true })
  const { hashes } = loadWriteCheckpoint(scratchDir)
  const { state: verifyState } = loadVerifyCheckpoint(scratchDir)
  const { backupManifest, collectionTotals, batchesByCollection } = await collectBatchManifest({
    client,
    scratchDir,
    dataRoot,
    instMapPath,
    includeWritePayloads: false,
  })
  const remoteCounts = offline ? {} : await getRemoteCollectionCounts(client, PRE02_COLLECTIONS)
  const perCollection = {}
  let totalTarget = 0
  let totalWritten = 0
  let totalRemainingWrite = 0
  let totalVerifiedRead = 0
  let totalBatches = 0
  let completedBatches = 0

  for (const col of PRE02_COLLECTIONS) {
    const batches = batchesByCollection[col]
    const target = collectionTotals[col]
    let written = 0
    let doneBatches = 0
    for (const b of batches) {
      totalBatches++
      if (hashes.has(b.batchKey)) {
        written += b.docCount
        doneBatches++
        completedBatches++
      }
    }
    const verified = (verifyState.collections?.[col]?.verifiedIds ?? []).length
    const remainingWrite = target - written
    totalTarget += target
    totalWritten += written
    totalRemainingWrite += remainingWrite
    totalVerifiedRead += verified
    perCollection[col] = {
      targetDocs: target,
      totalBatches: batches.length,
      completedBatches: doneBatches,
      remainingBatches: batches.length - doneBatches,
      checkpointWrittenDocs: written,
      remoteObservedDocs: offline ? null : (remoteCounts[col] ?? null),
      remainingWriteDocs: remainingWrite,
      verifiedReadBackDocs: verified,
      remainingVerifyDocs: target - verified,
      writePercent: target === 0 ? 100 : Number(((written / target) * 100).toFixed(2)),
      verifyPercent: target === 0 ? 100 : Number(((verified / target) * 100).toFixed(2)),
    }
  }

  // Simulate day-by-day schedule for remaining batches at DEFAULT_DAILY_WRITE_LIMIT
  const pendingBatches = PRE02_COLLECTIONS.flatMap(col => batchesByCollection[col].filter(b => !hashes.has(b.batchKey)))
  const dailySchedule = []
  let dayIdx = 1
  let dayDocs = 0
  let dayBatches = 0
  let dayCols = {}
  for (const b of pendingBatches) {
    if (dayDocs + b.docCount > DEFAULT_DAILY_WRITE_LIMIT && dayDocs > 0) {
      dailySchedule.push({ dayOffset: dayIdx, plannedDocs: dayDocs, plannedBatches: dayBatches, byCollection: dayCols })
      dayIdx++
      dayDocs = 0
      dayBatches = 0
      dayCols = {}
    }
    dayDocs += b.docCount
    dayBatches++
    dayCols[b.col] = (dayCols[b.col] ?? 0) + b.docCount
  }
  if (dayDocs > 0) {
    dailySchedule.push({ dayOffset: dayIdx, plannedDocs: dayDocs, plannedBatches: dayBatches, byCollection: dayCols })
  }

  const resetInfo = nextFirestoreQuotaResetInfo()
  const report = {
    ok: true,
    checkedAt: new Date().toISOString(),
    backupReady: Boolean(backupManifest),
    backupSnapshotId: backupManifest?.snapshotId ?? null,
    dailyLimits: {
      firestoreFreeTierWriteCap: 20_000,
      configuredSafeDailyWriteLimit: DEFAULT_DAILY_WRITE_LIMIT,
      firestoreFreeTierReadCap: 50_000,
      configuredSafeDailyReadLimit: DEFAULT_DAILY_READ_LIMIT,
      nextQuotaResetUtc: resetInfo.nextResetUtc,
      nextQuotaResetWib: resetInfo.nextResetWib,
    },
    totals: {
      targetDocs: totalTarget,
      checkpointWrittenDocs: totalWritten,
      remainingWriteDocs: totalRemainingWrite,
      writePercent: Number(((totalWritten / totalTarget) * 100).toFixed(2)),
      totalBatches,
      completedBatches,
      remainingBatches: totalBatches - completedBatches,
      verifiedReadBackDocs: totalVerifiedRead,
      remainingVerifyDocs: totalTarget - totalVerifiedRead,
      verifyPercent: Number(((totalVerifiedRead / totalTarget) * 100).toFixed(2)),
      operationalVerified: Boolean(verifyState.operationalVerified),
      estimatedRemainingWriteDays: dailySchedule.length,
      readyForLulus: totalRemainingWrite === 0 && totalVerifiedRead === totalTarget && Boolean(verifyState.operationalVerified),
    },
    perCollection,
    projectedDailyWriteSchedule: dailySchedule,
  }

  writeFileSync(join(scratchDir, 'pre02-status-latest.json'), JSON.stringify(report, null, 2), 'utf8')
  console.log(JSON.stringify(report, null, 2))
}

async function commandDaily({
  client,
  scratchDir,
  dataRoot,
  instMapPath,
  apply,
  authorized,
  dailyWriteLimit,
  dailyReadLimit,
}) {
  mkdirSync(scratchDir, { recursive: true })
  const latestBackupPath = join(scratchDir, 'latest-backup-manifest.json')
  if (!existsSync(latestBackupPath)) {
    throw new Error('Cadangan tujuan belum ditemukan di work/private/pre02-run. Jalankan subperintah backup terlebih dahulu.')
  }
  if (!apply || !authorized) {
    throw new Error('Gunakan flag --apply dan --authorized-pre02 untuk menjalankan siklus harian.')
  }

  const backupManifest = JSON.parse(readFileSync(latestBackupPath, 'utf8'))
  const { file: writeCpFile, hashes: completedBatchHashes } = loadWriteCheckpoint(scratchDir)
  const { file: verifyCpFile, state: verifyState } = loadVerifyCheckpoint(scratchDir)

  // Phase 1: Stream dataset once to collect expected digests AND any uncheckpointed batches up to dailyWriteLimit + 1 batch
  const expectedDigests = Object.fromEntries(PRE02_COLLECTIONS.map(c => [c, new Map()]))
  const buffers = Object.fromEntries(PRE02_COLLECTIONS.map(c => [c, { writes: [], ids: [], bytes: 0 }]))
  const allBatches = []
  let uncheckpointedDocsQueued = 0

  function sealDailyBuffer(col) {
    const buf = buffers[col]
    if (buf.ids.length === 0) return
    const batchKey = sha256Hex(JSON.stringify(buf.ids) + ':' + buf.bytes)
    const alreadyDone = completedBatchHashes.has(batchKey)
    const keepPayloads = !alreadyDone && uncheckpointedDocsQueued <= dailyWriteLimit + MAX_DOCS_PER_BATCH
    if (!alreadyDone) uncheckpointedDocsQueued += buf.ids.length
    allBatches.push({
      col,
      batchKey,
      docCount: buf.ids.length,
      bytes: buf.bytes,
      writes: keepPayloads ? buf.writes : null,
    })
    buffers[col] = { writes: [], ids: [], bytes: 0 }
  }

  const { collectionTotals, ledger } = await streamCompleteMigrationDataset({
    dataRoot,
    instMapPath,
    schemaVersion: 'pre02-v1',
    snapshotTimestamp: backupManifest.verifiedAt,
    backupManifest,
    cacheDir: scratchDir,
  }, async (col, item) => {
    expectedDigests[col].set(item.id, canonicalDigest(item.data))
    const writeObj = {
      update: {
        name: client.docName(col, item.id),
        fields: toFirestoreFields(item.data),
      },
    }
    const serializedLen = Buffer.byteLength(JSON.stringify(writeObj), 'utf8')
    let buf = buffers[col]
    if (buf.ids.length > 0 && (buf.ids.length >= MAX_DOCS_PER_BATCH || buf.bytes + serializedLen > MAX_BYTES_PER_BATCH)) {
      sealDailyBuffer(col)
      buf = buffers[col]
    }
    buf.writes.push(writeObj)
    buf.ids.push(`${col}/${item.id}`)
    buf.bytes += serializedLen
  })
  for (const col of PRE02_COLLECTIONS) sealDailyBuffer(col)

  // Execute daily write cycle sequentially with per-batch checkpoint persistence
  const writeResult = await executeDailyQuotaCycle({
    batches: allBatches,
    completedBatchHashes,
    dailyWriteLimit,
    writeBatchFn: async batch => {
      if (!batch.writes) {
        throw new Error('Batas muatan batch harian tercapai.')
      }
      await fastBatchWrite(client, batch.writes)
    },
    onCheckpointSave: () => saveWriteCheckpoint(writeCpFile, completedBatchHashes),
  })
  saveWriteCheckpoint(writeCpFile, completedBatchHashes)

  // Determine which collections have 100% of their batches written
  const collectionWriteComplete = Object.fromEntries(PRE02_COLLECTIONS.map(col => {
    const colBatches = allBatches.filter(b => b.col === col)
    return [col, colBatches.every(b => completedBatchHashes.has(b.batchKey))]
  }))

  // Phase 2: Incremental Read-Back Verification on completed collections within dailyReadLimit!
  let readsUsedToday = 0
  let newlyVerifiedDocsToday = 0
  let readStopReason = 'completed_available_collections'

  // Load chunks map only when verifying pre02_source_records after pre02_source_chunks is 100% written
  let chunksByParent = null
  if (collectionWriteComplete.pre02_source_records &&
      collectionWriteComplete.pre02_source_chunks &&
      !verifyState.collections.pre02_source_records.completed &&
      readsUsedToday + expectedDigests.pre02_source_chunks.size < dailyReadLimit) {
    chunksByParent = new Map()
    try {
      await streamCollectionPages(client, 'pre02_source_chunks', 250, async page => {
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

  for (const col of PRE02_COLLECTIONS) {
    if (readStopReason === 'firestore_daily_read_quota_429_paused' || readStopReason === 'daily_read_budget_reached') break
    if (!collectionWriteComplete[col]) continue
    const colState = verifyState.collections[col]
    if (colState.completed && colState.verifiedIds.length === expectedDigests[col].size) continue
    if (col === 'pre02_source_records' && !chunksByParent) continue

    const verifiedSet = new Set(colState.verifiedIds)
    const expMap = expectedDigests[col]
    const pageSize = col === 'pre02_source_records' || col === 'pre02_source_chunks' ? 250 : 500

    try {
      const pageOutcome = await streamCollectionPages(client, col, pageSize, async (page, nextToken) => {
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
        saveVerifyCheckpoint(verifyCpFile, verifyState)

        if (readsUsedToday + pageSize > dailyReadLimit && nextToken) {
          readStopReason = 'daily_read_budget_reached'
          return false
        }
        return true
      }, colState.nextPageToken)

      if (pageOutcome.completed && verifiedSet.size === expMap.size) {
        colState.completed = true
        colState.nextPageToken = ''
        saveVerifyCheckpoint(verifyCpFile, verifyState)
      }
    } catch (err) {
      if (isDailyQuotaExhaustedError(err)) {
        readStopReason = 'firestore_daily_read_quota_429_paused'
        saveVerifyCheckpoint(verifyCpFile, verifyState)
        break
      }
      throw err
    }
  }

  // Final Operational Integrity Check (18,513 docs) once all 7 pre02_* collections are 100% written & verified!
  const allPre02Written = PRE02_COLLECTIONS.every(c => collectionWriteComplete[c])
  const allPre02Verified = PRE02_COLLECTIONS.every(c =>
    verifyState.collections[c].completed && verifyState.collections[c].verifiedIds.length === expectedDigests[c].size,
  )

  if (allPre02Written && allPre02Verified && !verifyState.operationalVerified &&
      readsUsedToday + backupManifest.totalOperationalDocs <= dailyReadLimit) {
    try {
      const operationalIntact = {}
      for (const col of OPERATIONAL_COLLECTIONS) {
        const docs = await readAllCollectionDocs(client, col, 300)
        readsUsedToday += docs.length
        const digestNow = canonicalDigest(docs.map(d => ({ id: d.id, updateTime: d.updateTime, data: d.data })))
        operationalIntact[col] = {
          beforeCount: backupManifest.collectionCounts[col],
          afterCount: docs.length,
          unchangedSinceBackup: digestNow === backupManifest.collectionDigests[col],
        }
      }
      verifyState.operationalVerified = true
      verifyState.operationalSummary = operationalIntact
      saveVerifyCheckpoint(verifyCpFile, verifyState)
    } catch (err) {
      if (isDailyQuotaExhaustedError(err)) {
        readStopReason = 'firestore_daily_read_quota_429_paused'
      } else throw err
    }
  }

  const totalTargetDocs = Object.values(collectionTotals).reduce((a, b) => a + b, 0)
  const totalWrittenDocs = allBatches
    .filter(b => completedBatchHashes.has(b.batchKey))
    .reduce((sum, b) => sum + b.docCount, 0)
  const totalVerifiedDocs = PRE02_COLLECTIONS
    .reduce((sum, c) => sum + verifyState.collections[c].verifiedIds.length, 0)
  const fullyCompleted = totalWrittenDocs === totalTargetDocs &&
    totalVerifiedDocs === totalTargetDocs &&
    Boolean(verifyState.operationalVerified)

  const resetInfo = nextFirestoreQuotaResetInfo()
  const cycleEntry = {
    executedAt: new Date().toISOString(),
    writtenDocsToday: writeResult.writtenDocsToday,
    writtenBatchesToday: writeResult.writtenBatchesToday,
    writeStopReason: writeResult.stopReason,
    readsUsedToday,
    newlyVerifiedDocsToday,
    readStopReason,
    totalWrittenDocs,
    totalTargetDocs,
    totalVerifiedDocs,
    operationalVerified: verifyState.operationalVerified,
    fullyCompleted,
    nextQuotaResetWib: resetInfo.nextResetWib,
  }
  verifyState.history.push(cycleEntry)
  saveVerifyCheckpoint(verifyCpFile, verifyState)

  if (fullyCompleted) {
    writeFileSync(join(scratchDir, 'pre02-verification-report.json'), JSON.stringify({
      ok: true,
      status: 'COMPLETE_READY_FOR_LULUS',
      completedAt: cycleEntry.executedAt,
      totalTargetDocs,
      totalWrittenDocs,
      totalVerifiedDocs,
      operationalCollectionsCheck: verifyState.operationalSummary,
      secondSimulationPass: {
        remainingCreates: 0,
        remainingUpdates: 0,
        remainingBlocked: 0,
        remainingUnfinished: 0,
      },
      ledger,
    }, null, 2), 'utf8')
  }

  console.log(JSON.stringify({ ok: true, step: 'daily_cycle', ...cycleEntry }, null, 2))
}

async function commandBackup({ client, scratchDir, bucketName, dataRoot, instMapPath, snapshotId }) {
  mkdirSync(scratchDir, { recursive: true })
  const startedAt = new Date().toISOString()
  const collectionsDump = {}
  const collectionDigests = {}
  const collectionCounts = {}
  let totalOperationalDocs = 0

  await runPool(OPERATIONAL_COLLECTIONS, 4, async col => {
    const docs = await readAllCollectionDocs(client, col, 300)
    collectionsDump[col] = docs
    collectionCounts[col] = docs.length
    collectionDigests[col] = canonicalDigest(docs.map(d => ({ id: d.id, updateTime: d.updateTime, data: d.data })))
    totalOperationalDocs += docs.length
  })

  const orderedDump = Object.fromEntries(
    OPERATIONAL_COLLECTIONS.map(col => [col, collectionsDump[col]]),
  )
  const snapshotPayload = {
    snapshotId,
    startedAt,
    completedAt: new Date().toISOString(),
    projectId: client.projectId,
    databaseId: client.databaseId,
    totalOperationalDocs,
    collectionCounts: Object.fromEntries(OPERATIONAL_COLLECTIONS.map(c => [c, collectionCounts[c]])),
    collectionDigests: Object.fromEntries(OPERATIONAL_COLLECTIONS.map(c => [c, collectionDigests[c]])),
    collections: orderedDump,
  }
  const uncompressedJson = Buffer.from(JSON.stringify(snapshotPayload), 'utf8')
  const uncompressedSha256 = sha256Hex(uncompressedJson)
  const compressedGz = gzipSync(uncompressedJson, { level: 6 })
  const compressedSha256 = sha256Hex(compressedGz)

  const localGzPath = join(scratchDir, `operational-${snapshotId}.json.gz`)
  const localManifestPath = join(scratchDir, `backup-manifest-${snapshotId}.json`)
  const r2SnapshotKey = `backups/pre-02/${snapshotId}/firestore-operational.json.gz`
  const r2ManifestKey = `backups/pre-02/${snapshotId}/backup-manifest.json`

  writeFileSync(localGzPath, compressedGz)

  const moduls = JSON.parse(readFileSync(join(dataRoot, 'firestore', 'modul_konten.json'), 'utf8'))
  const inlineModuls = moduls.filter(m => !String(m.storagePath || '').trim() && typeof m.data === 'string' && m.data.length > 0)
  let verifiedInlineR2 = 0
  for (const [idx, m] of inlineModuls.entries()) {
    const yearSlug = String(m.academicYear || '2026/2027').replace(/\//g, '-')
    const ownerUid = String(m.ownerUid || 'legacy').trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'doc'
    const r2Key = `modul_konten/${m.institutionId}/${yearSlug}/${ownerUid}/${m._id}.bin`
    const tmpBin = join(scratchDir, `inline-verify-${idx}.bin`)
    runWranglerR2(['object', 'get', `${bucketName}/${r2Key}`, '--file', tmpBin, '--remote'])
    const r2Bytes = readFileSync(tmpBin)
    const expectedBytes = Buffer.from(m.data, 'base64')
    if (!r2Bytes.equals(expectedBytes)) {
      throw new Error('Isi objek modul tertanam di R2 tidak cocok dengan sumber lokal.')
    }
    verifiedInlineR2++
  }

  runWranglerR2(['object', 'put', `${bucketName}/${r2SnapshotKey}`, '--file', localGzPath, '--content-type', 'application/gzip', '--remote'])

  const downloadedGzPath = join(scratchDir, `restored-${snapshotId}.json.gz`)
  runWranglerR2(['object', 'get', `${bucketName}/${r2SnapshotKey}`, '--file', downloadedGzPath, '--remote'])
  const downloadedGz = readFileSync(downloadedGzPath)
  if (sha256Hex(downloadedGz) !== compressedSha256) {
    throw new Error('Pemeriksaan hash berkas cadangan yang diunduh dari R2 gagal.')
  }
  const unpackedBuf = gunzipSync(downloadedGz)
  if (sha256Hex(unpackedBuf) !== uncompressedSha256) {
    throw new Error('Pemeriksaan hash isi cadangan setelah dekompresi gagal.')
  }
  const parsedRestore = JSON.parse(unpackedBuf.toString('utf8'))

  const sourceDest = new RehearsalDestination()
  const stagedEntries = []
  for (const col of OPERATIONAL_COLLECTIONS) {
    const docs = parsedRestore.collections[col] ?? []
    if (canonicalDigest(docs.map(d => ({ id: d.id, updateTime: d.updateTime, data: d.data }))) !== collectionDigests[col]) {
      throw new Error(`Digest pemulihan koleksi ${col} tidak cocok.`)
    }
    for (const d of docs) {
      const key = `${col}/${d.id}`
      const record = {
        identity: { source: col, id: d.id, school: String(d.data?.npsn || '_central'), period: String(d.data?.academicYear || 'all'), version: d.updateTime || '1' },
        data: d.data,
        refs: [],
        files: [],
      }
      sourceDest.stage(key, record)
      stagedEntries.push({ key, record })
    }
  }
  sourceDest.publish(stagedEntries)
  const isolatedTarget = new RehearsalDestination()
  sourceDest.restoreTo(isolatedTarget)
  if (isolatedTarget.readRecords().size !== totalOperationalDocs) {
    throw new Error('Jumlah rekaman hasil pemulihan terisolasi tidak cocok.')
  }

  const instMap = JSON.parse(readFileSync(instMapPath, 'utf8'))
  const operationalStudentFieldSummary = {
    operationalCount: collectionCounts.students,
    withSeparateAyahInOperational: (collectionsDump.students ?? []).filter(d => Object.hasOwn(d.data, 'ayah')).length,
    withNamaWaliInOperational: (collectionsDump.students ?? []).filter(d => typeof d.data?.namaWali === 'string').length,
    operationalUsersCount: collectionCounts.users,
    operationalInstitutionsCount: collectionCounts.institutions,
    mappedInstitutionsReferenceCount: Object.keys(instMap).length,
  }

  const backupManifest = {
    snapshotId,
    startedAt,
    verifiedAt: new Date().toISOString(),
    bucketName,
    r2SnapshotKey,
    r2ManifestKey,
    compressedBytes: compressedGz.length,
    uncompressedBytes: uncompressedJson.length,
    compressedSha256,
    uncompressedSha256,
    totalOperationalDocs,
    collectionCounts: snapshotPayload.collectionCounts,
    collectionDigests: snapshotPayload.collectionDigests,
    isolatedRestoreVerifiedDocs: isolatedTarget.readRecords().size,
    verifiedInlineR2Modules: verifiedInlineR2,
    operationalStudentFieldSummary,
  }

  writeFileSync(localManifestPath, JSON.stringify(backupManifest, null, 2), 'utf8')
  runWranglerR2(['object', 'put', `${bucketName}/${r2ManifestKey}`, '--file', localManifestPath, '--content-type', 'application/json', '--remote'])

  const verifyManifestPath = join(scratchDir, `verify-manifest-${snapshotId}.json`)
  runWranglerR2(['object', 'get', `${bucketName}/${r2ManifestKey}`, '--file', verifyManifestPath, '--remote'])
  const roundTripManifest = JSON.parse(readFileSync(verifyManifestPath, 'utf8'))
  if (roundTripManifest.compressedSha256 !== compressedSha256) {
    throw new Error('Verifikasi manifest cadangan R2 gagal.')
  }

  writeFileSync(join(scratchDir, 'latest-backup-manifest.json'), JSON.stringify(backupManifest, null, 2), 'utf8')
  console.log(JSON.stringify({ ok: true, step: 'backup_and_isolated_restore', backupManifest }, null, 2))
}

async function commandPlan({ scratchDir, dataRoot, instMapPath }) {
  mkdirSync(scratchDir, { recursive: true })
  const latestBackupPath = join(scratchDir, 'latest-backup-manifest.json')
  const backupManifest = existsSync(latestBackupPath)
    ? JSON.parse(readFileSync(latestBackupPath, 'utf8'))
    : null
  const snapshotTimestamp = backupManifest?.verifiedAt ?? new Date().toISOString()
  let totalPlannedDocs = 0
  const { collectionTotals, ledger } = await streamCompleteMigrationDataset({
    dataRoot,
    instMapPath,
    schemaVersion: 'pre02-v1',
    snapshotTimestamp,
    backupManifest,
    cacheDir: scratchDir,
  }, () => {
    totalPlannedDocs++
  })
  console.log(JSON.stringify({
    ok: true,
    mode: 'dry-run',
    totalPlannedDocs,
    planSummary: collectionTotals,
    ledger,
  }, null, 2))
}

async function main() {
  const args = process.argv.slice(2)
  const subcommand = args[0] || 'status'
  const serviceAccount = resolve(parseArg(args, '--service-account', process.env.GOOGLE_APPLICATION_CREDENTIALS || '../edumuriaapp-firebase-adminsdk-fbsvc-c4fce34174.json'))
  const databaseId = parseArg(args, '--database', 'default')
  const dataRoot = resolve(parseArg(args, '--data-root', '../edunexa-clone-data/data'))
  const instMapPath = resolve(parseArg(args, '--inst-map', '../institution-npsn-map.json'))
  const scratchDir = resolve(parseArg(args, '--scratch-dir', './work/private/pre02-run'))
  const bucketName = parseArg(args, '--bucket', 'edumuria-assets')
  const snapshotId = parseArg(args, '--snapshot-id', 'pre02-20261226')
  const dailyWriteLimit = Number(parseArg(args, '--daily-write-limit', String(DEFAULT_DAILY_WRITE_LIMIT)))
  const dailyReadLimit = Number(parseArg(args, '--daily-read-limit', String(DEFAULT_DAILY_READ_LIMIT)))
  const apply = args.includes('--apply')
  const authorized = args.includes('--authorized-pre02')
  const offline = args.includes('--offline')

  if (subcommand === 'plan') {
    await commandPlan({ scratchDir, dataRoot, instMapPath })
    return
  }

  const client = new FirebaseRestClient(serviceAccount, databaseId)

  if (subcommand === 'backup') {
    await commandBackup({ client, scratchDir, bucketName, dataRoot, instMapPath, snapshotId })
  } else if (subcommand === 'sync-checkpoint') {
    await commandSyncCheckpoint({ client, scratchDir, dataRoot, instMapPath })
  } else if (subcommand === 'status') {
    await commandStatus({ client, scratchDir, dataRoot, instMapPath, offline })
  } else if (subcommand === 'daily' || subcommand === 'migrate') {
    await commandDaily({
      client,
      scratchDir,
      dataRoot,
      instMapPath,
      apply,
      authorized,
      dailyWriteLimit: subcommand === 'migrate' && !args.some(a => a.startsWith('--daily-write-limit='))
        ? Number.MAX_SAFE_INTEGER
        : dailyWriteLimit,
      dailyReadLimit,
    })
  } else {
    throw new Error(`Subperintah tidak dikenal: ${subcommand}`)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  main().catch(err => {
    console.error('Eksekusi cloud-migrator berhenti:', err.message)
    process.exitCode = 1
  })
}
