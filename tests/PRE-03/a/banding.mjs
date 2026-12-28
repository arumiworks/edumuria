import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'

export const KIND = Object.freeze({
  ID: 'id',
  CONTENT: 'content',
  RECOVERY: 'recovery',
})

export const LISTING = Object.freeze({
  COMPLETE: 'complete',
  PARTIAL: 'partial',
  ACCESS_FAILURE: 'access_failure',
  EMPTY: 'empty',
})

const IMPORT_EXCLUDED = new Set(['system_config'])
const MAX_GUNZIP = 8 * 1024 * 1024

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

export function md5(bytes) {
  return createHash('md5').update(bytes).digest('hex')
}

export function classifyEtag(etag) {
  if (typeof etag !== 'string' || etag.length === 0) {
    return { usableAsMd5: false, reason: 'missing' }
  }
  const raw = etag.replaceAll('"', '')
  if (raw.includes('-')) {
    return { usableAsMd5: false, reason: 'multipart' }
  }
  if (!/^[0-9a-f]{32}$/i.test(raw)) {
    return { usableAsMd5: false, reason: 'not_md5_shape' }
  }
  return { usableAsMd5: true, md5: raw.toLowerCase(), reason: 'md5_shape' }
}

function uniqueSorted(values) {
  return [...new Set(values)].sort()
}

function duplicatesOf(values) {
  const seen = new Map()
  for (const value of values) {
    seen.set(value, (seen.get(value) ?? 0) + 1)
  }
  return [...seen.entries()].filter(([, count]) => count > 1).map(([id]) => id).sort()
}

export function compareIds({
  baselineIds = [],
  observedIds = [],
  extraAllowed = [],
  listingComplete = true,
} = {}) {
  const baseline = uniqueSorted(baselineIds)
  const observed = uniqueSorted(observedIds)
  const allowed = new Set(extraAllowed)
  const missing = listingComplete
    ? baseline.filter((id) => !observed.includes(id))
    : []
  const unobserved = listingComplete
    ? []
    : baseline.filter((id) => !observed.includes(id))
  const extra = observed.filter((id) => !baseline.includes(id))
  const extraExplained = extra.filter((id) => allowed.has(id))
  const extraOpen = extra.filter((id) => !allowed.has(id))
  const duplicates = duplicatesOf(observedIds)
  const matched = baseline.filter((id) => observed.includes(id))
  return {
    kind: KIND.ID,
    baseline: baseline.length,
    observed: observed.length,
    matched: matched.length,
    missing,
    unobserved,
    extraExplained,
    extraOpen,
    duplicates,
    listingComplete,
    complete: listingComplete && missing.length === 0 && extraOpen.length === 0 && duplicates.length === 0,
  }
}

export function compareContent({
  baseline = [],
  observed = [],
  listingComplete = true,
} = {}) {
  const observedById = new Map(observed.map((item) => [item.id, item]))
  const matched = []
  const changed = []
  const unreadable = []
  const unobserved = []
  const etagNotMd5 = []

  for (const expected of baseline) {
    const actual = observedById.get(expected.id)
    if (!actual) {
      if (listingComplete) changed.push({ id: expected.id, reason: 'missing_for_content' })
      else unobserved.push(expected.id)
      continue
    }
    if (actual.unreadable) {
      unreadable.push(expected.id)
      continue
    }
    const etagInfo = classifyEtag(actual.etag)
    if (actual.etag && !etagInfo.usableAsMd5) {
      etagNotMd5.push({ id: expected.id, reason: etagInfo.reason })
    }
    const nameOk = expected.name === actual.name
    const sizeOk = expected.size === actual.size
    const digestOk = expected.sha256 && actual.sha256 && expected.sha256 === actual.sha256
    let etagOk = true
    if (etagInfo.usableAsMd5 && expected.md5) {
      etagOk = etagInfo.md5 === expected.md5
    }
    if (nameOk && sizeOk && digestOk && etagOk) matched.push(expected.id)
    else {
      changed.push({
        id: expected.id,
        reason: !digestOk ? 'digest' : !sizeOk ? 'size' : !nameOk ? 'name' : 'etag',
      })
    }
  }

  return {
    kind: KIND.CONTENT,
    baseline: baseline.length,
    observed: observed.length,
    matched: matched.length,
    changed,
    unreadable,
    unobserved,
    etagNotMd5,
    listingComplete,
    complete: listingComplete
      && changed.length === 0
      && unreadable.length === 0
      && unobserved.length === 0
      && matched.length === baseline.length,
  }
}

export function compareRecovery({
  required = [],
  restored = [],
  listingComplete = true,
} = {}) {
  const restoredById = new Map(restored.map((item) => [item.id, item]))
  const recovered = []
  const missing = []
  const summaryOnly = []
  const failed = []
  const unobserved = []

  for (const item of required) {
    const actual = restoredById.get(item.id)
    if (!actual) {
      if (listingComplete) missing.push(item.id)
      else unobserved.push(item.id)
      continue
    }
    if (actual.summaryOnly) {
      summaryOnly.push(item.id)
      continue
    }
    if (actual.ok === true && actual.kind === item.kind) recovered.push(item.id)
    else failed.push(item.id)
  }

  return {
    kind: KIND.RECOVERY,
    baseline: required.length,
    observed: restored.length,
    matched: recovered.length,
    missing,
    summaryOnly,
    failed,
    unobserved,
    listingComplete,
    complete: listingComplete
      && missing.length === 0
      && summaryOnly.length === 0
      && failed.length === 0
      && unobserved.length === 0
      && recovered.length === required.length,
  }
}

export function walkObjectListing(pages = []) {
  if (!Array.isArray(pages) || pages.length === 0) {
    return {
      status: LISTING.PARTIAL,
      objects: [],
      pagesRead: 0,
      cursorFinished: false,
      listingComplete: false,
      accessFailure: false,
      emptyObjects: [],
    }
  }

  const objects = []
  let expectedCursor = null
  let pagesRead = 0

  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index]
    if (page?.access === 'denied' || page?.access === 'error') {
      return {
        status: LISTING.ACCESS_FAILURE,
        objects,
        pagesRead,
        cursorFinished: false,
        listingComplete: false,
        accessFailure: true,
        emptyObjects: objects.filter((item) => item.size === 0).map((item) => item.key),
      }
    }
    if (index > 0 && page.cursor !== expectedCursor) {
      return {
        status: LISTING.PARTIAL,
        objects,
        pagesRead,
        cursorFinished: false,
        listingComplete: false,
        accessFailure: false,
        emptyObjects: objects.filter((item) => item.size === 0).map((item) => item.key),
      }
    }
    objects.push(...(page.objects ?? []))
    pagesRead += 1
    expectedCursor = page.nextCursor ?? null
    const last = index === pages.length - 1
    if (last) {
      const truncated = page.truncated === true || Boolean(page.nextCursor)
      if (truncated) {
        return {
          status: LISTING.PARTIAL,
          objects,
          pagesRead,
          cursorFinished: false,
          listingComplete: false,
          accessFailure: false,
          emptyObjects: objects.filter((item) => item.size === 0).map((item) => item.key),
        }
      }
    }
  }

  const emptyObjects = objects.filter((item) => item.size === 0).map((item) => item.key)
  return {
    status: objects.length === 0 ? LISTING.EMPTY : LISTING.COMPLETE,
    objects,
    pagesRead,
    cursorFinished: true,
    listingComplete: true,
    accessFailure: false,
    emptyObjects,
  }
}

export function inspectPackage({
  bytes,
  expectedSchool,
  objects = [],
  index = [],
} = {}) {
  let payload
  try {
    const raw = gunzipSync(bytes, { maxOutputLength: MAX_GUNZIP })
    payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw))
  } catch {
    return {
      ok: false,
      readable: false,
      schemaOk: false,
      schoolOk: false,
      orphanIndex: [],
      swappedIds: [],
      reason: 'corrupt',
    }
  }

  const schemaOk = payload?.v === 1
    && typeof payload.schoolId === 'string'
    && Array.isArray(payload.students)
    && Array.isArray(payload.modules)
  if (!schemaOk) {
    return {
      ok: false,
      readable: true,
      schemaOk: false,
      schoolOk: false,
      orphanIndex: [],
      swappedIds: [],
      reason: 'schema',
    }
  }

  const schoolOk = payload.schoolId === expectedSchool
  const swappedIds = []
  for (const student of payload.students) {
    if (student.schoolId && student.schoolId !== expectedSchool) swappedIds.push(student.id)
  }
  for (const module of payload.modules) {
    if (module.schoolId && module.schoolId !== expectedSchool) swappedIds.push(module.id)
  }

  const objectIds = new Set(objects.map((item) => item.id))
  const orphanIndex = index
    .filter((entry) => !objectIds.has(entry.itemId) || (entry.schoolId && entry.schoolId !== expectedSchool))
    .map((entry) => entry.itemId)

  const ok = schoolOk && swappedIds.length === 0 && orphanIndex.length === 0
  return {
    ok,
    readable: true,
    schemaOk: true,
    schoolOk,
    orphanIndex,
    swappedIds,
    reason: ok ? 'ok' : (!schoolOk || swappedIds.length ? 'school_swap' : 'orphan_index'),
    payloadSchool: payload.schoolId,
  }
}

export function excludeSystemConfig(collections = []) {
  return collections.filter((name) => !IMPORT_EXCLUDED.has(name))
}

export function conclude(parts = {}) {
  const listingComplete = parts.listing?.listingComplete === true
  const accessFailure = parts.listing?.accessFailure === true
  const idComplete = parts.id?.complete === true
  const contentComplete = parts.content?.complete === true
  const recoveryComplete = parts.recovery?.complete === true
  const packageOk = parts.package ? parts.package.ok === true : true
  const partial = !listingComplete
    || accessFailure
    || parts.id?.listingComplete === false
    || parts.content?.listingComplete === false
    || parts.recovery?.listingComplete === false
    || (parts.content?.unobserved?.length ?? 0) > 0
    || (parts.id?.unobserved?.length ?? 0) > 0
    || (parts.recovery?.unobserved?.length ?? 0) > 0

  const blocked = partial
    || !idComplete
    || !contentComplete
    || !recoveryComplete
    || !packageOk

  return {
    listingComplete,
    idComplete,
    contentComplete,
    recoveryComplete,
    packageOk,
    partial,
    blocked,
    completeConclusion: !blocked,
    kinds: {
      id: parts.id ?? null,
      content: parts.content ?? null,
      recovery: parts.recovery ?? null,
    },
  }
}

export function compareSchoolBundle(input) {
  const listing = walkObjectListing(input.pages)
  const listingComplete = listing.listingComplete
  const observedObjects = listing.objects
  const id = compareIds({
    baselineIds: input.baselineIds,
    observedIds: observedObjects.map((item) => item.id),
    extraAllowed: input.extraAllowed ?? [],
    listingComplete,
  })
  const content = compareContent({
    baseline: input.baselineContent,
    observed: observedObjects,
    listingComplete,
  })
  const recovery = compareRecovery({
    required: input.recoveryRequired ?? [],
    restored: input.recoveryRestored ?? [],
    listingComplete,
  })
  const inspected = input.packageBytes
    ? inspectPackage({
      bytes: input.packageBytes,
      expectedSchool: input.expectedSchool,
      objects: input.objects ?? observedObjects,
      index: input.index ?? [],
    })
    : { ok: true, readable: true, reason: 'skipped' }

  return conclude({ listing, id, content, recovery, package: inspected })
}
