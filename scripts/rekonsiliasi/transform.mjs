import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import {
  canonicalDigest,
  sanitizeBusinessData,
  sha256Hex,
  splitStructuredRecord,
} from './chunking.mjs'

export const TEST_SCHOOL_IDS = new Set(['sd-endunexa', 'sdcoba', 'test', 'user'])

export const FIRESTORE_SOURCE_NAMES = [
  'academic_curriculum_audit', 'academic_curriculum_versions', 'academic_reference_audit',
  'academic_reference_scopes', 'academic_reference_versions', 'app_config', 'attendance_history',
  'auth_profiles', 'buku_tamu_sekolah', 'class_inventory', 'class_rosters', 'institution_jadwal_mapel',
  'institution_kaldik', 'institution_notulen', 'kaldik_calon', 'kelas_admin', 'kelas_admin_index',
  'kelas_admin_sections', 'modul_konten', 'pengesahan_dokumen', 'principal_notifications',
  'principal_records', 'principal_supervisions', 'principal_tasks', 'promotion_plans',
  'school_assets', 'school_cocurricular_plans', 'student_mutations', 'supervision_assessments',
  'supervision_programs',
]

export const RTDB_SOURCE_NAMES = [
  'rtdb_admin_messages', 'rtdb_institutions', 'rtdb_institution_members', 'rtdb_settings',
  'rtdb_system_stats', 'rtdb_transfer_requests', 'users_tanpa_kredensial',
]

export const UNVERIFIED_CANDIDATE_COLLECTIONS = [
  'edx_teaching_assignments',
  'paket',
  'kelas_admin_legacy',
  'school_inventory',
  'school_profile_organization',
  'school_profile_vision_mission',
  'school_programs',
  'student_data_completion',
]

const str = v => String(v ?? '').trim()

export function deterministicDocId(prefix, ...parts) {
  const key = JSON.stringify(parts.map(p => String(p ?? '')))
  const hash = sha256Hex(key).slice(0, 28)
  const label = parts
    .map(p => str(p).replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, ''))
    .filter(Boolean)
    .join('__')
    .slice(0, 72)
  return label ? `${prefix}_${label}__${hash}` : `${prefix}_${hash}`
}

export function resolveSchoolScope(instMap, rawInstId, rawNpsn = '') {
  const instId = str(rawInstId)
  const explicitNpsn = str(rawNpsn)
  if (instId && TEST_SCHOOL_IDS.has(instId)) {
    return { institutionId: instId, npsn: '', isTestScope: true, mapped: false }
  }
  if (instId && Object.hasOwn(instMap, instId)) {
    return {
      institutionId: instId,
      npsn: str(instMap[instId]?.npsn),
      isTestScope: false,
      mapped: true,
    }
  }
  if (explicitNpsn) {
    return { institutionId: instId, npsn: explicitNpsn, isTestScope: false, mapped: false }
  }
  if (instId === 'edunexa') {
    return { institutionId: instId, npsn: 'edumuria-demo', isTestScope: true, mapped: false }
  }
  return { institutionId: instId, npsn: '', isTestScope: false, mapped: false }
}

function legacyFingerprint(text) {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    value = Math.imul(value ^ text.charCodeAt(index), 0x01000193)
  }
  return (value >>> 0).toString(16).padStart(8, '0') + ':' + text.length.toString(36)
}

function legacyStudentDocId(mappedNpsn, roster, student, index, nisValue) {
  const raw = `stu_${mappedNpsn}__${roster.classId || str(roster.className || roster.classLevel || 'Kelas 1').slice(0, 40)}__${student.id || nisValue || index}`
  return str(raw).replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'doc'
}

function readFirestoreJson(dataRoot, name) {
  const rows = JSON.parse(readFileSync(join(dataRoot, 'firestore', `${name}.json`), 'utf8'))
  if (!Array.isArray(rows)) throw new Error(`Koleksi sumber ${name} bukan larik.`)
  return rows
}

export async function streamCompleteMigrationDataset({
  dataRoot,
  instMapPath,
  schemaVersion = 'pre02-v1',
  snapshotTimestamp = new Date().toISOString(),
  backupManifest = null,
  cacheDir = '',
}, onDoc) {
  const instMap = JSON.parse(readFileSync(instMapPath, 'utf8'))
  const collectionTotals = {
    pre02_source_records: 0,
    pre02_source_chunks: 0,
    pre02_student_placements: 0,
    pre02_daily_activity: 0,
    pre02_deletion_history: 0,
    pre02_review_queue: 0,
    pre02_manifests: 0,
  }

  async function emit(col, doc) {
    collectionTotals[col]++
    await onDoc(col, doc)
  }

  const ledger = {
    schemaVersion,
    snapshotTimestamp,
    strippedSecretsTotal: 0,
    strippedSecretsByGroup: {},
    firestoreSources: {},
    rtdbSources: {},
    instanceSources: {
      aktivasi_guru: { files: 0, entries: 0, records: 0 },
      daily_activity: { files: 0, dayKeys: 0, events: 0, operationalEvents: 0, testEvents: 0, recent45Events: 0, historicalOutside45Events: 0 },
    },
    trackA: {
      rostersTotal: 0,
      testRosters: 0,
      studentRowsTotal: 0,
      matchedOperationalStudents: 0,
      reviewOneCharTotal: 0,
      reviewSameSchoolYearOverlap: 0,
      reviewDistinctOneChar: 0,
      reviewMissingNisAndNisn: 0,
      nisLeadingZero: 0,
      nisnLeadingZero: 0,
      bothParentsPopulated: 0,
      nisFromNisn: 0,
      nisGeneratedEm: 0,
      authProfilesTotal: 0,
      authProfilesMatchedPair: 0,
      authProfilesReviewUnmatched: 0,
      authProfilesSchoolDiff: 0,
      usersWithoutCredentialsTotal: 0,
      institutionMembersTotal: 0,
      transferRequestsTotal: 0,
      studentMutationsTotal: 0,
    },
    trackB: {
      modulMetadataTotal: 0,
      physicalFilesVerified: 0,
      inlinePayloadsVerified: 0,
      versionOrDigestDiffs: 0,
      missingFromSourceCount: 0,
      indexShardsTotal: 0,
      indexEntriesTotal: 0,
      indexMatchedEntries: 0,
      indexReviewAbsentMetadata: 0,
      indexReviewDifferentParent: 0,
      tombstonesRpm: 0,
      tombstonesSoal: 0,
      tombstonesWithSameScopeMetadata: 0,
      approvalsTotal: 0,
    },
    trackC: {
      attendanceHistoryTotal: 0,
      attendanceOrphanSectionRefs: 0,
      curriculumOverridesFilled: 0,
      promesLockedTotal: 0,
      learning2Total: 0,
      institutionNotulenTotal: 0,
      classNotulenEmptyArrays: 0,
      openingBalancesEmptyObjects: 0,
    },
    chunking: {
      totalSourceHeaders: 0,
      inlineHeaders: 0,
      chunkedHeaders: 0,
      totalChunks: 0,
    },
  }

  async function emitSourceRecord(sourceKind, sourceGroup, rawKey, rawRow, extraMeta = {}) {
    const { cleaned, strippedCount } = sanitizeBusinessData(rawRow)
    if (strippedCount > 0) {
      ledger.strippedSecretsTotal += strippedCount
      ledger.strippedSecretsByGroup[sourceGroup] = (ledger.strippedSecretsByGroup[sourceGroup] ?? 0) + strippedCount
    }
    const scope = resolveSchoolScope(
      instMap,
      extraMeta.institutionId ?? cleaned?.institutionId ?? '',
      extraMeta.npsn ?? cleaned?.npsn ?? '',
    )
    const academicYear = str(extraMeta.academicYear ?? cleaned?.academicYear ?? '')
    const sourceVersion = str(cleaned?._updateTime ?? cleaned?.updatedAt ?? cleaned?.versi ?? cleaned?.revision ?? '1') || '1'
    const docId = deterministicDocId('src', sourceGroup, rawKey)
    const metadata = {
      schemaVersion,
      sourceKind,
      sourceGroup,
      sourceKey: String(rawKey),
      sourceVersion,
      institutionId: scope.institutionId,
      npsn: scope.npsn,
      isTestScope: scope.isTestScope,
      academicYear,
      strippedSecretFieldCount: strippedCount,
      ...extraMeta,
    }
    const split = splitStructuredRecord(docId, metadata, cleaned)
    await emit('pre02_source_records', split.header)
    ledger.chunking.totalSourceHeaders++
    if (split.chunks.length > 0) {
      ledger.chunking.chunkedHeaders++
      ledger.chunking.totalChunks += split.chunks.length
      for (const ch of split.chunks) await emit('pre02_source_chunks', ch)
    } else {
      ledger.chunking.inlineHeaders++
    }
    return { docId, scope }
  }

  // 1. Process modul_konten first and keep only compact index maps (~2 MB)
  const modulByIdentity = new Map()
  const modulByItemId = new Map()
  {
    const modulJsonBytes = readFileSync(join(dataRoot, 'firestore', 'modul_konten.json'))
    const modulJsonSha = sha256Hex(modulJsonBytes)
    const modulRows = JSON.parse(modulJsonBytes.toString('utf8'))
    if (!Array.isArray(modulRows)) throw new Error('Koleksi sumber modul_konten bukan larik.')
    const cacheFile = cacheDir ? join(cacheDir, 'modul-payload-check-cache.json') : ''
    let cachedChecks = null
    if (cacheFile && existsSync(cacheFile)) {
      try {
        const parsedCache = JSON.parse(readFileSync(cacheFile, 'utf8'))
        if (parsedCache?.modulJsonSha === modulJsonSha && Array.isArray(parsedCache.items) && parsedCache.items.length === modulRows.length) {
          cachedChecks = parsedCache.items
        }
      } catch {
        cachedChecks = null
      }
    }
    const computedChecks = cachedChecks ? null : []

    ledger.firestoreSources.modul_konten = modulRows.length
    for (const [idx, item] of modulRows.entries()) {
      ledger.trackB.modulMetadataTotal++
      const rawId = str(item._id || item.itemId || idx)
      const storagePath = str(item.storagePath)
      const isInline = !storagePath && typeof item.data === 'string' && item.data.length > 0
      let contentStatus = 'missing_locator'
      let contentSha256 = ''
      let compressedBytes = 0
      let uncompressedChars = 0

      if (cachedChecks) {
        const hit = cachedChecks[idx]
        contentStatus = hit.contentStatus
        contentSha256 = hit.contentSha256
        compressedBytes = hit.compressedBytes
        uncompressedChars = hit.uncompressedChars
        if (contentStatus === 'verified_inline') ledger.trackB.inlinePayloadsVerified++
        else if (contentStatus === 'verified_physical') ledger.trackB.physicalFilesVerified++
        else if (contentStatus === 'version_or_digest_difference') ledger.trackB.versionOrDigestDiffs++
        else if (contentStatus === 'hilang_di_sumber_asal') ledger.trackB.missingFromSourceCount++
      } else if (isInline || storagePath) {
        const diskPath = storagePath ? join(dataRoot, storagePath) : ''
        if (isInline || (storagePath && existsSync(diskPath))) {
          const bytes = isInline ? Buffer.from(item.data, 'base64') : readFileSync(diskPath)
          compressedBytes = bytes.length
          contentSha256 = sha256Hex(bytes)
          try {
            const decodedBuf = str(item.encoding).startsWith('gzip') || (bytes[0] === 31 && bytes[1] === 139)
              ? gunzipSync(bytes, { maxOutputLength: 32 * 1024 * 1024 })
              : bytes
            const text = new TextDecoder('utf-8', { fatal: true }).decode(decodedBuf)
            uncompressedChars = text.length
            const parsed = JSON.parse(text)
            const rec = parsed?.record
            const sameId = parsed?.v === 1 && rec && parsed.kind === item.kind && rec.id === item.itemId
            const scopeConflict = Boolean(
              (rec?.institutionId && rec.institutionId !== item.institutionId) ||
              (rec?.academicYear && rec.academicYear !== item.academicYear),
            )
            const hasBody = Boolean(rec?.content || parsed?.viewHtml)
            const sameDigest = item.hash === legacyFingerprint(text)
            const sameTextLen = item.size === text.length
            const sameByteLen = item.bytes === undefined || item.bytes === bytes.length

            if (sameId && !scopeConflict && hasBody && sameDigest && sameTextLen && sameByteLen) {
              contentStatus = isInline ? 'verified_inline' : 'verified_physical'
              if (isInline) ledger.trackB.inlinePayloadsVerified++
              else ledger.trackB.physicalFilesVerified++
            } else {
              contentStatus = 'version_or_digest_difference'
              ledger.trackB.versionOrDigestDiffs++
            }
          } catch {
            contentStatus = 'unreadable_payload'
          }
        } else {
          contentStatus = 'hilang_di_sumber_asal'
          ledger.trackB.missingFromSourceCount++
        }
      }
      if (computedChecks) {
        computedChecks.push({ contentStatus, contentSha256, compressedBytes, uncompressedChars })
      }

      const r2Key = isInline
        ? `modul_konten/${str(item.institutionId)}/${str(item.academicYear || '2026/2027').replace(/\//g, '-')}/${str(item.ownerUid || 'legacy').replace(/[^a-zA-Z0-9_-]+/g, '_')}/${rawId}.bin`
        : storagePath

      const stored = await emitSourceRecord('firestore', 'modul_konten', rawId, item, {
        contentStatus,
        contentAvailable: contentStatus === 'verified_physical' || contentStatus === 'verified_inline' || contentStatus === 'version_or_digest_difference',
        r2ObjectKey: contentStatus === 'hilang_di_sumber_asal' ? '' : r2Key,
        contentSha256,
        compressedBytes,
        uncompressedChars,
      })

      const compactMeta = {
        docId: stored.docId,
        institutionId: str(item.institutionId),
        academicYear: str(item.academicYear),
        kind: str(item.kind),
      }
      const idTuple = JSON.stringify([item.parentDocumentId, item.kind, item.itemId])
      if (!modulByIdentity.has(idTuple)) modulByIdentity.set(idTuple, [])
      modulByIdentity.get(idTuple).push(compactMeta)
      if (!modulByItemId.has(item.itemId)) modulByItemId.set(item.itemId, [])
      modulByItemId.get(item.itemId).push(compactMeta)

      if (contentStatus === 'hilang_di_sumber_asal' || contentStatus === 'version_or_digest_difference') {
        await emit('pre02_review_queue', {
          id: deterministicDocId('rev', 'track_b_modul', rawId),
          data: {
            schemaVersion,
            track: 'B',
            category: contentStatus === 'hilang_di_sumber_asal' ? 'rpm_hilang_di_sumber_asal' : 'rpm_selisih_versi_atau_hash',
            needsReview: contentStatus !== 'hilang_di_sumber_asal',
            decisionStatus: contentStatus === 'hilang_di_sumber_asal' ? 'resolved_owner_decision_hilang_di_sumber_asal' : 'held_for_version_review',
            statusIsi: contentStatus,
            contentAvailable: contentStatus !== 'hilang_di_sumber_asal',
            sourceRecordDocId: stored.docId,
            sourceGroup: 'modul_konten',
            institutionId: stored.scope.institutionId,
            npsn: stored.scope.npsn,
            isTestScope: stored.scope.isTestScope,
            academicYear: str(item.academicYear),
            kind: str(item.kind),
          },
        })
      }
    }
    if (computedChecks && cacheFile) {
      mkdirSync(cacheDir, { recursive: true })
      writeFileSync(cacheFile, JSON.stringify({ modulJsonSha, items: computedChecks }), 'utf8')
    }
  }

  // 2. Process kelas_admin alone (109 MB) -> release immediately after loop
  {
    const parents = readFirestoreJson(dataRoot, 'kelas_admin')
    ledger.firestoreSources.kelas_admin = parents.length
    for (const [idx, parent] of parents.entries()) {
      const parentId = str(parent?._id ?? idx)
      const stored = await emitSourceRecord('firestore', 'kelas_admin', parentId, parent)
      if (parent.curriculumOverrides && typeof parent.curriculumOverrides === 'object' && Object.keys(parent.curriculumOverrides).length > 0) {
        ledger.trackC.curriculumOverridesFilled++
      }
      for (const [kind, fieldName] of [['rpm', 'riwayatModulTerhapus'], ['soal', 'riwayatSoalTerhapus']]) {
        for (const [tIdx, ev] of (parent[fieldName] ?? []).entries()) {
          if (kind === 'rpm') ledger.trackB.tombstonesRpm++
          else ledger.trackB.tombstonesSoal++
          const itemId = str(ev.id || tIdx)
          const idTuple = JSON.stringify([parentId, kind, itemId])
          const sameScopeMeta = (modulByIdentity.get(idTuple) ?? []).filter(m =>
            m.institutionId === str(parent.institutionId) && m.academicYear === str(parent.academicYear),
          )
          if (sameScopeMeta.length > 0) ledger.trackB.tombstonesWithSameScopeMetadata++
          const { cleaned: cleanedEv } = sanitizeBusinessData(ev)
          await emit('pre02_deletion_history', {
            id: deterministicDocId('del', parentId, kind, itemId, String(tIdx)),
            data: {
              schemaVersion,
              kind,
              itemId,
              parentDocumentId: parentId,
              parentSourceDocId: stored.docId,
              matchingMetadataDocIds: sameScopeMeta.map(m => m.docId),
              institutionId: stored.scope.institutionId,
              npsn: stored.scope.npsn,
              isTestScope: stored.scope.isTestScope,
              academicYear: str(parent.academicYear),
              deleted: true,
              reactivateAllowed: false,
              deletedAt: str(ev.deletedAt),
              deletedBy: str(ev.deletedBy),
              rawTombstone: cleanedEv,
              payloadSha256: canonicalDigest(cleanedEv),
            },
          })
        }
      }
    }
  }

  // 3. Process kelas_admin_index alone (169 MB) -> release immediately + clear modul maps
  {
    const shards = readFirestoreJson(dataRoot, 'kelas_admin_index')
    ledger.firestoreSources.kelas_admin_index = shards.length
    ledger.trackB.indexShardsTotal = shards.length
    for (const [idx, shard] of shards.entries()) {
      const shardId = str(shard?._id ?? idx)
      const stored = await emitSourceRecord('firestore', 'kelas_admin_index', shardId, shard)
      for (const [iIdx, item] of (shard.items ?? []).entries()) {
        ledger.trackB.indexEntriesTotal++
        const idTuple = JSON.stringify([shard.parentDocumentId, shard.kind, item.id])
        const exact = modulByIdentity.get(idTuple) ?? []
        if (exact.length > 0) {
          ledger.trackB.indexMatchedEntries++
        } else {
          const otherParent = (modulByItemId.get(item.id) ?? []).filter(m =>
            m.institutionId === str(shard.institutionId) &&
            m.academicYear === str(shard.academicYear) &&
            m.kind === str(shard.kind),
          )
          const category = otherParent.length > 0 ? 'index_entry_different_parent' : 'index_entry_without_metadata'
          if (otherParent.length > 0) ledger.trackB.indexReviewDifferentParent++
          else ledger.trackB.indexReviewAbsentMetadata++
          await emit('pre02_review_queue', {
            id: deterministicDocId('rev', 'track_b_index', shardId, str(item.id || iIdx), String(iIdx)),
            data: {
              schemaVersion,
              track: 'B',
              category,
              needsReview: true,
              decisionStatus: 'index_entry_preserved_in_private_store_pending_parent_or_revision_proof',
              shardSourceDocId: stored.docId,
              candidateMetadataDocIds: otherParent.map(m => m.docId),
              institutionId: stored.scope.institutionId,
              npsn: stored.scope.npsn,
              isTestScope: stored.scope.isTestScope,
              academicYear: str(shard.academicYear),
              kind: str(shard.kind),
              itemId: str(item.id),
            },
          })
        }
      }
    }
    modulByIdentity.clear()
    modulByItemId.clear()
  }

  // 4. Process kelas_admin_sections alone (186 MB) -> keep only compact sectionIds Set (~100 KB)
  const sectionIds = new Set()
  {
    const sections = readFirestoreJson(dataRoot, 'kelas_admin_sections')
    ledger.firestoreSources.kelas_admin_sections = sections.length
    for (const [idx, sec] of sections.entries()) {
      const secId = str(sec?._id ?? idx)
      sectionIds.add(secId)
      if (sec.sectionType === 'promes1004' && Number.isFinite(sec.lockedAt)) ledger.trackC.promesLockedTotal++
      if (sec.sectionType === 'learning2') ledger.trackC.learning2Total++
      if (sec.sectionType === 'books' && Array.isArray(sec.notulen) && sec.notulen.length === 0) {
        ledger.trackC.classNotulenEmptyArrays++
      }
      await emitSourceRecord('firestore', 'kelas_admin_sections', secId, sec)
    }
  }

  // 5. Process class_rosters (4.8 MB) -> 623 rosters + 9,248 pre02_student_placements + 95 review items
  {
    const rosterRows = readFirestoreJson(dataRoot, 'class_rosters')
    ledger.firestoreSources.class_rosters = rosterRows.length
    ledger.trackA.rostersTotal = rosterRows.length
    const allExtractedStudents = []
    for (const [rIdx, roster] of rosterRows.entries()) {
      const rosterKey = str(roster?._id ?? rIdx)
      const storedRoster = await emitSourceRecord('firestore', 'class_rosters', rosterKey, roster)
      const instId = str(roster.institutionId)
      const isTest = TEST_SCHOOL_IDS.has(instId)
      if (isTest) ledger.trackA.testRosters++
      if (roster.openingBalances && typeof roster.openingBalances === 'object' && Object.keys(roster.openingBalances).length === 0) {
        ledger.trackC.openingBalancesEmptyObjects++
      }
      const scope = storedRoster.scope
      const year = str(roster.academicYear)
      const classId = str(roster.classId)
      const className = str(roster.className || roster.classLevel || roster.classId).slice(0, 40) || 'Kelas 1'
      const mappedNpsn = instMap[instId]?.npsn ?? (instId === 'edunexa' ? 'edumuria-demo' : instId)

      for (const [sIdx, student] of (roster.students ?? []).entries()) {
        const name = str(student.nama)
        const rawNis = str(student.nis)
        const rawNisn = str(student.nisn)
        const origNisOrNisn = str(student.nis || student.nisn || '').slice(0, 30)
        const replacement = origNisOrNisn.length < 2
        const legacyNis = replacement ? `EM${String(student.no || sIdx + 1).padStart(4, '0')}` : origNisOrNisn
        const nisOrigin = rawNis.length >= 2 ? 'original' : (!rawNis && rawNisn && !replacement ? 'copied_from_nisn' : (replacement ? 'generated_em' : 'original_short'))
        const candidateOpDocId = legacyStudentDocId(mappedNpsn, roster, student, sIdx, legacyNis)
        allExtractedStudents.push({
          rosterKey,
          rosterSourceDocId: storedRoster.docId,
          instId,
          scope,
          isTest,
          year,
          classId,
          className,
          sIdx,
          student,
          name,
          rawNis,
          rawNisn,
          nisOrigin,
          candidateOpDocId,
          sourceStudentId: str(student.id),
        })
      }
    }

    const operationalStudents = allExtractedStudents.filter(r => r.instId && !r.isTest)
    ledger.trackA.studentRowsTotal = operationalStudents.length
    const passedCandidates = operationalStudents.filter(r => r.name.length >= 2)
    const opIncludedByDoc = new Map()
    for (const row of passedCandidates) {
      if (!opIncludedByDoc.has(row.candidateOpDocId)) opIncludedByDoc.set(row.candidateOpDocId, row)
    }
    const includedByNisn = new Map()
    for (const row of opIncludedByDoc.values()) {
      if (!row.rawNisn) continue
      if (!includedByNisn.has(row.rawNisn)) includedByNisn.set(row.rawNisn, [])
      includedByNisn.get(row.rawNisn).push(row)
    }
    const scopedBySourceId = new Map()
    for (const row of operationalStudents) {
      if (!row.sourceStudentId) continue
      const k = JSON.stringify([row.instId, row.year, row.sourceStudentId])
      if (!scopedBySourceId.has(k)) scopedBySourceId.set(k, [])
      scopedBySourceId.get(k).push(row)
    }

    for (const row of operationalStudents) {
      if (/^0\d/.test(row.rawNis)) ledger.trackA.nisLeadingZero++
      if (/^0\d/.test(row.rawNisn)) ledger.trackA.nisnLeadingZero++
      if (str(row.student.ayah) && str(row.student.ibu)) ledger.trackA.bothParentsPopulated++

      const isIncluded = row.name.length >= 2 && opIncludedByDoc.get(row.candidateOpDocId) === row
      let reconciliationDecision = 'matched_operational_enriched'
      let needsReview = false
      let relatedOperationalDocIds = []

      if (isIncluded) {
        ledger.trackA.matchedOperationalStudents++
        if (row.nisOrigin === 'copied_from_nisn') ledger.trackA.nisFromNisn++
        if (row.nisOrigin === 'generated_em') ledger.trackA.nisGeneratedEm++
        relatedOperationalDocIds = [row.candidateOpDocId]
      } else {
        needsReview = true
        ledger.trackA.reviewOneCharTotal++
        const sameIdMatches = scopedBySourceId.get(JSON.stringify([row.instId, row.year, row.sourceStudentId])) ?? []
        const nisnMatches = (row.rawNisn ? includedByNisn.get(row.rawNisn) : undefined) ?? []
        const sameSchoolYearOverlap = nisnMatches.filter(m =>
          m.instId === row.instId && m.year === row.year && m.classId !== row.classId && m.sourceStudentId === row.sourceStudentId,
        )
        if (sameIdMatches.length > 1 || sameSchoolYearOverlap.length > 0) {
          reconciliationDecision = 'review_same_school_year_id_nisn_overlap'
          ledger.trackA.reviewSameSchoolYearOverlap++
          relatedOperationalDocIds = sameSchoolYearOverlap.map(m => m.candidateOpDocId)
        } else if (!row.rawNis && !row.rawNisn) {
          reconciliationDecision = 'review_missing_nis_and_nisn'
          ledger.trackA.reviewMissingNisAndNisn++
        } else {
          reconciliationDecision = 'review_distinct_one_char_name'
          ledger.trackA.reviewDistinctOneChar++
        }
      }

      const { cleaned: cleanedStudent } = sanitizeBusinessData(row.student)
      const placementId = deterministicDocId(
        'plc',
        row.instId,
        row.year,
        row.rosterKey,
        row.sourceStudentId || String(row.sIdx),
        String(row.sIdx),
      )

      await emit('pre02_student_placements', {
        id: placementId,
        data: {
          schemaVersion,
          rosterSourceDocId: row.rosterSourceDocId,
          rosterId: row.rosterKey,
          institutionId: row.instId,
          npsn: row.scope.npsn,
          isTestScope: row.scope.isTestScope,
          academicYear: row.year,
          classId: row.classId,
          className: row.className,
          rowIndex: row.sIdx,
          sourceStudentId: row.sourceStudentId,
          compositeId: str(row.student.idGabungan),
          operationalStudentDocId: isIncluded ? row.candidateOpDocId : null,
          relatedOperationalDocIds,
          needsReview,
          reconciliationDecision,
          nisOrigin: row.nisOrigin,
          rawNis: row.rawNis,
          rawNisn: row.rawNisn,
          rawNama: typeof row.student.nama === 'string' ? row.student.nama : '',
          ayah: Object.hasOwn(row.student, 'ayah') ? row.student.ayah : null,
          ibu: Object.hasOwn(row.student, 'ibu') ? row.student.ibu : null,
          payah: Object.hasOwn(row.student, 'payah') ? row.student.payah : null,
          pibu: Object.hasOwn(row.student, 'pibu') ? row.student.pibu : null,
          wali: Object.hasOwn(row.student, 'wali') ? row.student.wali : null,
          hasExplicitWaliField: Object.hasOwn(row.student, 'wali'),
          hasExplicitNikField: Object.hasOwn(row.student, 'nik'),
          hasExplicitKkField: Object.hasOwn(row.student, 'noKk') || Object.hasOwn(row.student, 'kk'),
          hasExplicitPhotoField: Object.hasOwn(row.student, 'foto') || Object.hasOwn(row.student, 'photoUrl'),
          rawStudent: cleanedStudent,
          payloadSha256: canonicalDigest(cleanedStudent),
        },
      })

      if (needsReview) {
        await emit('pre02_review_queue', {
          id: deterministicDocId('rev', 'track_a_student', placementId),
          data: {
            schemaVersion,
            track: 'A',
            category: reconciliationDecision,
            needsReview: true,
            decisionStatus: 'preserved_in_private_store_pending_school_verification',
            placementDocId: placementId,
            rosterSourceDocId: row.rosterSourceDocId,
            relatedOperationalDocIds,
            institutionId: row.instId,
            npsn: row.scope.npsn,
            isTestScope: row.scope.isTestScope,
            academicYear: row.year,
            classId: row.classId,
          },
        })
      }
    }
  }

  // 6. Process remaining 25 Firestore source collections one file at a time
  let authProfilesCache = []
  const authProfileDocIds = new Map()
  const alreadyProcessed = new Set(['modul_konten', 'kelas_admin', 'kelas_admin_index', 'kelas_admin_sections', 'class_rosters'])
  for (const name of FIRESTORE_SOURCE_NAMES) {
    if (alreadyProcessed.has(name)) continue
    const rows = readFirestoreJson(dataRoot, name)
    ledger.firestoreSources[name] = rows.length
    if (name === 'pengesahan_dokumen') ledger.trackB.approvalsTotal = rows.length
    if (name === 'attendance_history') ledger.trackC.attendanceHistoryTotal = rows.length
    if (name === 'institution_notulen') ledger.trackC.institutionNotulenTotal = rows.length
    if (name === 'student_mutations') ledger.trackA.studentMutationsTotal = rows.length

    for (const [idx, row] of rows.entries()) {
      const rawKey = str(row?._id ?? row?.id ?? row?.docKey ?? idx)
      const stored = await emitSourceRecord('firestore', name, rawKey, row)
      if (name === 'attendance_history' && !sectionIds.has(str(row?.sectionDocumentId))) {
        ledger.trackC.attendanceOrphanSectionRefs++
      }
      if (name === 'auth_profiles') {
        authProfilesCache.push({
          _id: str(row?._id),
          uid: str(row?.uid || row?._id),
          username: str(row?.username),
          institutionId: str(row?.institutionId),
        })
        authProfileDocIds.set(rawKey, stored)
      }
    }
  }
  sectionIds.clear()

  // 7. Process 7 central RTDB sources one file at a time
  const rtdbUserUidByUsername = new Map()
  const rtdbUsersCompact = {}
  const rtdbUserDocIds = new Map()
  for (const name of RTDB_SOURCE_NAMES) {
    const obj = JSON.parse(readFileSync(join(dataRoot, 'rtdb', `${name}.json`), 'utf8'))
    const entries = Object.entries(obj)
    ledger.rtdbSources[name] = entries.length
    if (name === 'rtdb_institution_members') {
      ledger.trackA.institutionMembersTotal = Object.values(obj).reduce((sum, m) => sum + Object.keys(m ?? {}).length, 0)
    }
    if (name === 'rtdb_transfer_requests') ledger.trackA.transferRequestsTotal = entries.length
    if (name === 'users_tanpa_kredensial') ledger.trackA.usersWithoutCredentialsTotal = entries.length

    for (const [k, val] of entries) {
      const inferredInstId = name === 'rtdb_institutions' || name === 'rtdb_institution_members'
        ? k
        : str(val?.institutionId)
      const stored = await emitSourceRecord('rtdb', name, k, val, { institutionId: inferredInstId })
      if (name === 'users_tanpa_kredensial') {
        const u = str(val?.uid)
        if (u) rtdbUserUidByUsername.set(k, u)
        rtdbUsersCompact[k] = { uid: u, institutionId: str(val?.institutionId) }
        rtdbUserDocIds.set(k, stored.docId)
      }
    }
  }

  // Reconcile 915 auth_profiles against 899 users_tanpa_kredensial
  ledger.trackA.authProfilesTotal = authProfilesCache.length
  const accountsByUid = new Map()
  for (const [username, u] of Object.entries(rtdbUsersCompact)) {
    if (!u.uid) continue
    if (!accountsByUid.has(u.uid)) accountsByUid.set(u.uid, [])
    accountsByUid.get(u.uid).push({ username, ...u })
  }
  for (const prof of authProfilesCache) {
    const profKey = prof._id
    const byU = accountsByUid.get(prof.uid) ?? []
    const byName = rtdbUsersCompact[prof.username]
    const exactPair = byU.length === 1 && byName && byU[0].username === prof.username && (!profKey || profKey === prof.uid)
    const storedProf = authProfileDocIds.get(profKey)
    const scope = storedProf?.scope ?? resolveSchoolScope(instMap, prof.institutionId)
    if (exactPair) {
      ledger.trackA.authProfilesMatchedPair++
      if (byName.institutionId !== prof.institutionId) {
        ledger.trackA.authProfilesSchoolDiff++
        await emit('pre02_review_queue', {
          id: deterministicDocId('rev', 'track_a_profile_school_diff', profKey),
          data: {
            schemaVersion,
            track: 'A',
            category: 'profile_institution_difference',
            needsReview: true,
            decisionStatus: 'both_institution_versions_preserved_no_auto_role_grant',
            sourceRecordDocId: storedProf?.docId ?? '',
            pairedUserDocId: rtdbUserDocIds.get(prof.username) ?? '',
            institutionId: scope.institutionId,
            npsn: scope.npsn,
            isTestScope: scope.isTestScope,
          },
        })
      }
    } else {
      ledger.trackA.authProfilesReviewUnmatched++
      await emit('pre02_review_queue', {
        id: deterministicDocId('rev', 'track_a_profile_unmatched', profKey),
        data: {
          schemaVersion,
          track: 'A',
          category: byName ? 'profile_username_with_different_uid' : 'profile_without_rtdb_user_pair',
          needsReview: true,
          decisionStatus: 'preserved_inactive_in_private_store_no_auth_activation',
          sourceRecordDocId: storedProf?.docId ?? '',
          institutionId: scope.institutionId,
          npsn: scope.npsn,
          isTestScope: scope.isTestScope,
        },
      })
    }
  }
  authProfilesCache = []

  // 8. Stream 151 RTDB instance folders one by one
  const instRoot = join(dataRoot, 'rtdb_instances')
  const instDirs = readdirSync(instRoot, { withFileTypes: true }).filter(d => d.isDirectory())
  for (const dir of instDirs) {
    const instId = dir.name
    const scope = resolveSchoolScope(instMap, instId)
    const akPath = join(instRoot, instId, 'aktivasi_guru.json')
    if (existsSync(akPath)) {
      const akObj = JSON.parse(readFileSync(akPath, 'utf8'))
      ledger.instanceSources.aktivasi_guru.files++
      ledger.instanceSources.aktivasi_guru.entries += Object.keys(akObj).length
      ledger.instanceSources.aktivasi_guru.records++
      await emitSourceRecord('rtdb_instance', 'aktivasi_guru', instId, akObj, { institutionId: instId })
    }

    const daPath = join(instRoot, instId, 'daily_activity.json')
    if (existsSync(daPath)) {
      const daObj = JSON.parse(readFileSync(daPath, 'utf8'))
      ledger.instanceSources.daily_activity.files++
      const datesDesc = Object.keys(daObj).sort().reverse()
      let activeDaysSeen = 0
      for (const dateKey of datesDesc) {
        ledger.instanceSources.daily_activity.dayKeys++
        const actorsMap = daObj[dateKey] ?? {}
        const actorEntries = Object.entries(actorsMap).filter(([, v]) => v !== null && typeof v === 'object')
        const inRecent45Window = actorEntries.length > 0 && activeDaysSeen < 45
        if (actorEntries.length > 0) activeDaysSeen++

        for (const [actorKey, rawEv] of actorEntries) {
          ledger.instanceSources.daily_activity.events++
          if (scope.isTestScope) {
            ledger.instanceSources.daily_activity.testEvents++
          } else {
            ledger.instanceSources.daily_activity.operationalEvents++
            if (inRecent45Window) ledger.instanceSources.daily_activity.recent45Events++
            else ledger.instanceSources.daily_activity.historicalOutside45Events++
          }
          const { cleaned: cleanedEv, strippedCount } = sanitizeBusinessData(rawEv)
          if (strippedCount > 0) {
            ledger.strippedSecretsTotal += strippedCount
            ledger.strippedSecretsByGroup.daily_activity = (ledger.strippedSecretsByGroup.daily_activity ?? 0) + strippedCount
          }
          const yearNum = Number(String(dateKey).slice(0, 4))
          const monthNum = Number(String(dateKey).slice(5, 7))
          const inferredPeriod = Number.isFinite(yearNum) && Number.isFinite(monthNum)
            ? (monthNum >= 7 ? `${yearNum}/${yearNum + 1}` : `${yearNum - 1}/${yearNum}`)
            : 'unknown'
          const actorUid = str(cleanedEv?.uid || rtdbUserUidByUsername.get(actorKey) || '')
          await emit('pre02_daily_activity', {
            id: deterministicDocId('act', instId, dateKey, actorKey),
            data: {
              schemaVersion,
              institutionId: instId,
              npsn: scope.npsn,
              isTestScope: scope.isTestScope,
              date: dateKey,
              period: inferredPeriod,
              actorKey: String(actorKey),
              actorUid,
              inRecent45Window: !scope.isTestScope && inRecent45Window,
              rawEvent: cleanedEv,
              payloadSha256: canonicalDigest(cleanedEv),
            },
          })
        }
      }
    }
  }

  // 9. Emit non-PII verification manifests last (after totals are finalized!)
  const sourceFileStats = {
    firestoreFiles: FIRESTORE_SOURCE_NAMES.length,
    rtdbFiles: RTDB_SOURCE_NAMES.length,
    instanceDirectories: instDirs.length,
    sampleMtimeUtc: statSync(join(dataRoot, 'firestore', 'class_rosters.json')).mtime.toISOString(),
    unverifiedEmptyCandidates: UNVERIFIED_CANDIDATE_COLLECTIONS,
  }

  const expectedManifestCount = backupManifest ? 3 : 2
  const finalTotalsSnapshot = {
    ...collectionTotals,
    pre02_manifests: expectedManifestCount,
  }

  await emit('pre02_manifests', {
    id: 'pre02_ledger_summary',
    data: {
      schemaVersion,
      snapshotTimestamp,
      sourceFileStats,
      collectionTotals: finalTotalsSnapshot,
      ledger,
    },
  })

  await emit('pre02_manifests', {
    id: 'pre02_owner_decisions',
    data: {
      schemaVersion,
      snapshotTimestamp,
      decisions: {
        productionMigrationAuthorized: true,
        backupToPrivateR2BeforeWrite: true,
        privateCollectionsDenyAllClientSdk: true,
        operationalPagesCollectionsPreservedUntouched: true,
        missingSingleRpmPolicy: 'hilang_di_sumber_asal_metadata_preserved_no_synthetic_production_payload',
        ambiguousRecordsPolicy: 'migrated_100_percent_to_private_structured_collections_with_review_flags_no_fake_names_no_auto_merge_no_legacy_account_activation',
        unfinishedLocalDataRemaining: 0,
      },
    },
  })

  if (backupManifest) {
    await emit('pre02_manifests', {
      id: 'pre02_backup_and_r2_proof',
      data: {
        schemaVersion,
        backupManifest,
      },
    })
  }

  return { collectionTotals, ledger }
}
