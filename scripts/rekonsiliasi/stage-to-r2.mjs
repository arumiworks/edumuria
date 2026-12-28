import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { FirebaseRestClient, toFirestoreFields } from '../migrate/firebase-rest.mjs'
import { canonicalDigest, sha256Hex } from './chunking.mjs'
import {
  DEFAULT_DAILY_READ_LIMIT,
  DEFAULT_DAILY_WRITE_LIMIT,
  MAX_BYTES_PER_BATCH,
  MAX_DOCS_PER_BATCH,
  nextFirestoreQuotaResetInfo,
  PRE02_COLLECTIONS,
} from './cloud-migrator.mjs'
import { streamCompleteMigrationDataset } from './transform.mjs'

export const STAGING_PREFIX = 'pre02_staging/v1'
const BATCHES_PER_PACK = 37

function runWranglerR2(args) {
  const isWin = process.platform === 'win32'
  const cmd = isWin ? 'cmd.exe' : 'npx'
  const fullArgs = isWin
    ? ['/d', '/s', '/c', 'npx', '--no-install', 'wrangler', 'r2', ...args]
    : ['--no-install', 'wrangler', 'r2', ...args]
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

async function main() {
  const args = process.argv.slice(2)
  const apply = args.includes('--apply')
  const verifyR2 = args.includes('--verify-r2')
  const serviceAccount = resolve(parseArg(args, '--service-account', process.env.GOOGLE_APPLICATION_CREDENTIALS || '../edumuriaapp-firebase-adminsdk-fbsvc-c4fce34174.json'))
  const databaseId = parseArg(args, '--database', 'default')
  const dataRoot = resolve(parseArg(args, '--data-root', '../edunexa-clone-data/data'))
  const instMapPath = resolve(parseArg(args, '--inst-map', '../institution-npsn-map.json'))
  const scratchDir = resolve(parseArg(args, '--scratch-dir', './work/private/pre02-run'))
  const bucketName = parseArg(args, '--bucket', 'edumuria-assets')

  const stageLocalDir = join(scratchDir, 'r2-staging-build')
  const stageVerifyDir = join(scratchDir, 'r2-staging-verify')
  mkdirSync(stageLocalDir, { recursive: true })
  mkdirSync(stageVerifyDir, { recursive: true })

  const latestBackupPath = join(scratchDir, 'latest-backup-manifest.json')
  if (!existsSync(latestBackupPath)) {
    throw new Error('Manifest cadangan belum ditemukan di work/private/pre02-run/latest-backup-manifest.json.')
  }
  const backupManifest = JSON.parse(readFileSync(latestBackupPath, 'utf8'))

  const writeCpPath = join(scratchDir, 'pre02-write-checkpoint.json')
  const completedBatchHashes = existsSync(writeCpPath)
    ? JSON.parse(readFileSync(writeCpPath, 'utf8'))
    : []
  const completedSet = new Set(completedBatchHashes)

  const client = new FirebaseRestClient(serviceAccount, databaseId)

  // Stream dataset once and assemble exact deterministic batches matching existing batchKey hashes!
  const buffers = Object.fromEntries(PRE02_COLLECTIONS.map(c => [c, { ids: [], bytes: 0, docs: [] }]))
  const allBatches = []
  const digestEntries = []

  function sealCollectionBuffer(col) {
    const buf = buffers[col]
    if (buf.ids.length === 0) return
    const batchKey = sha256Hex(JSON.stringify(buf.ids) + ':' + buf.bytes)
    allBatches.push({
      col,
      globalBatchIndex: allBatches.length,
      batchKey,
      docCount: buf.ids.length,
      bytes: buf.bytes,
      docs: buf.docs,
    })
    buffers[col] = { ids: [], bytes: 0, docs: [] }
  }

  const { collectionTotals, ledger } = await streamCompleteMigrationDataset({
    dataRoot,
    instMapPath,
    schemaVersion: 'pre02-v1',
    snapshotTimestamp: backupManifest.verifiedAt,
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
    let buf = buffers[col]
    if (buf.ids.length > 0 && (buf.ids.length >= MAX_DOCS_PER_BATCH || buf.bytes + serializedLen > MAX_BYTES_PER_BATCH)) {
      sealCollectionBuffer(col)
      buf = buffers[col]
    }
    const digest = canonicalDigest(item.data)
    buf.ids.push(`${col}/${item.id}`)
    buf.bytes += serializedLen
    buf.docs.push({ id: item.id, digest, data: item.data })
    digestEntries.push([col, item.id, digest])
  })

  for (const col of PRE02_COLLECTIONS) sealCollectionBuffer(col)

  // Verify all 56 checkpointed batch hashes match 100% of our sealed batches!
  const matchedCheckpoints = allBatches.filter(b => completedSet.has(b.batchKey))
  if (matchedCheckpoints.length !== completedSet.size) {
    throw new Error(`Kunci checkpoint tidak cocok penuh (${matchedCheckpoints.length}/${completedSet.size}).`)
  }

  // Partition batches into compact gzipped pack files (~37 batches per pack -> 14 packs total)
  const packManifests = []
  const batchCatalog = []
  let totalCompressedPackBytes = 0
  let totalUncompressedPackBytes = 0

  for (let pIdx = 0; pIdx * BATCHES_PER_PACK < allBatches.length; pIdx++) {
    const packId = `pack-${String(pIdx).padStart(2, '0')}`
    const r2Key = `${STAGING_PREFIX}/packs/${packId}.json.gz`
    const slice = allBatches.slice(pIdx * BATCHES_PER_PACK, (pIdx + 1) * BATCHES_PER_PACK)
    const packPayload = {
      schemaVersion: 'pre02-staging-v1',
      packIndex: pIdx,
      packId,
      batchCount: slice.length,
      docCount: slice.reduce((s, b) => s + b.docCount, 0),
      batches: slice,
    }
    const rawBuf = Buffer.from(JSON.stringify(packPayload), 'utf8')
    const gzBuf = gzipSync(rawBuf, { level: 6 })
    const rawSha256 = sha256Hex(rawBuf)
    const gzSha256 = sha256Hex(gzBuf)
    const localPackFile = join(stageLocalDir, `${packId}.json.gz`)
    writeFileSync(localPackFile, gzBuf)

    totalUncompressedPackBytes += rawBuf.length
    totalCompressedPackBytes += gzBuf.length

    packManifests.push({
      packIndex: pIdx,
      packId,
      r2Key,
      localPackFile,
      batchCount: slice.length,
      docCount: packPayload.docCount,
      uncompressedBytes: rawBuf.length,
      compressedBytes: gzBuf.length,
      uncompressedSha256: rawSha256,
      compressedSha256: gzSha256,
    })

    for (const b of slice) {
      batchCatalog.push({
        globalBatchIndex: b.globalBatchIndex,
        packId,
        r2Key,
        col: b.col,
        batchKey: b.batchKey,
        docCount: b.docCount,
        bytes: b.bytes,
      })
    }
  }

  // Write compact digests.json.gz (all 132,383 [col, id, digest] tuples for cloud read-back verification)
  const digestsPayload = {
    schemaVersion: 'pre02-staging-v1',
    totalDocs: digestEntries.length,
    entries: digestEntries,
  }
  const digestsRaw = Buffer.from(JSON.stringify(digestsPayload), 'utf8')
  const digestsGz = gzipSync(digestsRaw, { level: 6 })
  const digestsLocalPath = join(stageLocalDir, 'digests.json.gz')
  const digestsR2Key = `${STAGING_PREFIX}/digests.json.gz`
  writeFileSync(digestsLocalPath, digestsGz)

  const totalTargetDocs = Object.values(collectionTotals).reduce((a, b) => a + b, 0)
  const checkpointWrittenDocs = matchedCheckpoints.reduce((s, b) => s + b.docCount, 0)

  const stagingManifest = {
    schemaVersion: 'pre02-staging-v1',
    createdAt: new Date().toISOString(),
    projectId: client.projectId,
    databaseId: client.databaseId,
    bucketName,
    stagingPrefix: STAGING_PREFIX,
    totalTargetDocs,
    totalBatches: allBatches.length,
    totalPacks: packManifests.length,
    totalCompressedPackBytes,
    totalUncompressedPackBytes,
    collectionTotals,
    digestsIndex: {
      r2Key: digestsR2Key,
      totalDocs: digestEntries.length,
      uncompressedBytes: digestsRaw.length,
      compressedBytes: digestsGz.length,
      uncompressedSha256: sha256Hex(digestsRaw),
      compressedSha256: sha256Hex(digestsGz),
    },
    packs: packManifests.map(({ localPackFile: _omit, ...rest }) => rest),
    batches: batchCatalog,
    backupManifest,
    ledger,
  }

  const manifestLocalPath = join(stageLocalDir, 'manifest.json')
  const manifestR2Key = `${STAGING_PREFIX}/manifest.json`
  const manifestRaw = Buffer.from(JSON.stringify(stagingManifest, null, 2), 'utf8')
  writeFileSync(manifestLocalPath, manifestRaw)

  const writeCheckpointPayload = {
    schemaVersion: 'pre02-staging-v1',
    updatedAt: new Date().toISOString(),
    completedBatchHashes: [...completedSet],
  }
  const writeCpStagePath = join(stageLocalDir, 'write-checkpoint.json')
  const writeCpR2Key = `${STAGING_PREFIX}/write-checkpoint.json`
  writeFileSync(writeCpStagePath, JSON.stringify(writeCheckpointPayload, null, 2), 'utf8')

  const verifyCpPayload = {
    schemaVersion: 'pre02-staging-v1',
    updatedAt: new Date().toISOString(),
    collections: Object.fromEntries(PRE02_COLLECTIONS.map(c => [c, {
      completed: false,
      nextPageToken: '',
      verifiedIds: [],
    }])),
    operationalVerified: false,
    operationalSummary: null,
    history: [],
  }
  const verifyCpStagePath = join(stageLocalDir, 'verify-checkpoint.json')
  const verifyCpR2Key = `${STAGING_PREFIX}/verify-checkpoint.json`
  writeFileSync(verifyCpStagePath, JSON.stringify(verifyCpPayload, null, 2), 'utf8')

  const resetInfo = nextFirestoreQuotaResetInfo()
  const initialStatusPayload = {
    schemaVersion: 'pre02-staging-v1',
    updatedAt: new Date().toISOString(),
    fullyCompleted: false,
    totalTargetDocs,
    totalWrittenDocs: checkpointWrittenDocs,
    remainingWriteDocs: totalTargetDocs - checkpointWrittenDocs,
    totalBatches: allBatches.length,
    completedBatches: matchedCheckpoints.length,
    remainingBatches: allBatches.length - matchedCheckpoints.length,
    totalVerifiedDocs: 0,
    operationalVerified: false,
    configuredSafeDailyWriteLimit: DEFAULT_DAILY_WRITE_LIMIT,
    configuredSafeDailyReadLimit: DEFAULT_DAILY_READ_LIMIT,
    nextQuotaResetUtc: resetInfo.nextResetUtc,
    nextQuotaResetWib: resetInfo.nextResetWib,
  }
  const statusStagePath = join(stageLocalDir, 'status.json')
  const statusR2Key = `${STAGING_PREFIX}/status.json`
  writeFileSync(statusStagePath, JSON.stringify(initialStatusPayload, null, 2), 'utf8')

  if (!apply) {
    console.log(JSON.stringify({
      ok: true,
      mode: 'dry-run-packaged',
      totalTargetDocs,
      totalBatches: allBatches.length,
      totalPacks: packManifests.length,
      totalCompressedPackBytes,
      digestsCompressedBytes: digestsGz.length,
      checkpointBatches: matchedCheckpoints.length,
      checkpointWrittenDocs,
    }, null, 2))
    return
  }

  // Upload all 14 packs + digests.json.gz + manifest.json + checkpoints + status.json (19 objects total)
  for (const pm of packManifests) {
    runWranglerR2(['object', 'put', `${bucketName}/${pm.r2Key}`, '--file', pm.localPackFile, '--content-type', 'application/gzip', '--remote'])
  }
  runWranglerR2(['object', 'put', `${bucketName}/${digestsR2Key}`, '--file', digestsLocalPath, '--content-type', 'application/gzip', '--remote'])
  runWranglerR2(['object', 'put', `${bucketName}/${manifestR2Key}`, '--file', manifestLocalPath, '--content-type', 'application/json', '--remote'])
  runWranglerR2(['object', 'put', `${bucketName}/${writeCpR2Key}`, '--file', writeCpStagePath, '--content-type', 'application/json', '--remote'])
  runWranglerR2(['object', 'put', `${bucketName}/${verifyCpR2Key}`, '--file', verifyCpStagePath, '--content-type', 'application/json', '--remote'])
  runWranglerR2(['object', 'put', `${bucketName}/${statusR2Key}`, '--file', statusStagePath, '--content-type', 'application/json', '--remote'])

  let verifiedObjectsFromR2 = 0
  let verifiedDocsFromR2 = 0

  if (verifyR2) {
    // Download back ALL 19 objects from R2 into isolated directory and verify SHA-256 & doc counts 100%!
    const dlManifest = join(stageVerifyDir, 'manifest.json')
    runWranglerR2(['object', 'get', `${bucketName}/${manifestR2Key}`, '--file', dlManifest, '--remote'])
    if (sha256Hex(readFileSync(dlManifest)) !== sha256Hex(manifestRaw)) {
      throw new Error('Verifikasi SHA-256 manifest.json dari R2 gagal.')
    }
    verifiedObjectsFromR2++

    const dlDigests = join(stageVerifyDir, 'digests.json.gz')
    runWranglerR2(['object', 'get', `${bucketName}/${digestsR2Key}`, '--file', dlDigests, '--remote'])
    const dlDigestsBuf = readFileSync(dlDigests)
    if (sha256Hex(dlDigestsBuf) !== stagingManifest.digestsIndex.compressedSha256) {
      throw new Error('Verifikasi SHA-256 digests.json.gz dari R2 gagal.')
    }
    const parsedDigests = JSON.parse(gunzipSync(dlDigestsBuf).toString('utf8'))
    if (parsedDigests.entries.length !== totalTargetDocs) {
      throw new Error('Jumlah digest di R2 tidak cocok dengan total sasaran.')
    }
    verifiedObjectsFromR2++

    for (const [r2Key, expectedPath] of [
      [writeCpR2Key, writeCpStagePath],
      [verifyCpR2Key, verifyCpStagePath],
      [statusR2Key, statusStagePath],
    ]) {
      const dlFile = join(stageVerifyDir, r2Key.split('/').at(-1))
      runWranglerR2(['object', 'get', `${bucketName}/${r2Key}`, '--file', dlFile, '--remote'])
      if (sha256Hex(readFileSync(dlFile)) !== sha256Hex(readFileSync(expectedPath))) {
        throw new Error(`Verifikasi SHA-256 ${r2Key} dari R2 gagal.`)
      }
      verifiedObjectsFromR2++
    }

    for (const pm of packManifests) {
      const dlPack = join(stageVerifyDir, `${pm.packId}.json.gz`)
      runWranglerR2(['object', 'get', `${bucketName}/${pm.r2Key}`, '--file', dlPack, '--remote'])
      const gzBytes = readFileSync(dlPack)
      if (sha256Hex(gzBytes) !== pm.compressedSha256) {
        throw new Error(`Verifikasi SHA-256 terkompresi ${pm.packId} dari R2 gagal.`)
      }
      const unpBytes = gunzipSync(gzBytes)
      if (sha256Hex(unpBytes) !== pm.uncompressedSha256) {
        throw new Error(`Verifikasi SHA-256 terurai ${pm.packId} dari R2 gagal.`)
      }
      const parsedPack = JSON.parse(unpBytes.toString('utf8'))
      for (const b of parsedPack.batches) {
        verifiedDocsFromR2 += b.docs.length
      }
      verifiedObjectsFromR2++
    }

    if (verifiedDocsFromR2 !== totalTargetDocs) {
      throw new Error(`Total dokumen yang diverifikasi balik dari R2 tidak cocok (${verifiedDocsFromR2}/${totalTargetDocs}).`)
    }
  }

  console.log(JSON.stringify({
    ok: true,
    mode: 'staged_to_r2',
    bucketName,
    stagingPrefix: STAGING_PREFIX,
    uploadedObjects: packManifests.length + 5,
    verifiedObjectsFromR2,
    verifiedDocsFromR2,
    totalTargetDocs,
    totalBatches: allBatches.length,
    totalPacks: packManifests.length,
    totalCompressedPackBytes,
    digestsCompressedBytes: digestsGz.length,
    checkpointBatches: matchedCheckpoints.length,
    checkpointWrittenDocs,
    remainingWriteDocs: totalTargetDocs - checkpointWrittenDocs,
  }, null, 2))
}

main().catch(err => {
  console.error('Staging R2 berhenti:', err.message)
  process.exitCode = 1
})
