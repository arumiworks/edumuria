import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { pathToFileURL } from 'node:url'

const oldTestInstitutions = new Set(['sd-endunexa', 'sdcoba', 'test', 'user'])
const isObject = value => value != null && typeof value === 'object'
const isMap = value => isObject(value) && !Array.isArray(value)
const has = (doc, field) => Object.hasOwn(doc, field)
const key = (...values) => JSON.stringify(values)
const dateOf = value => String(value ?? '').trim().slice(0, 10)

export function summarizeActivity(source) {
  const summary = { dayKeys: 0, emptyDays: 0, activeDays: 0, events: 0, recentDays: 0, recentEvents: 0, reduced: 0 }
  for (const date of Object.keys(source).sort().reverse()) {
    // Match the old projection. Count each user on a date as a separate event.
    const events = Object.values(source[date] ?? {}).filter(isObject).length
    summary.dayKeys++
    summary.events += events
    if (events === 0) {
      summary.emptyDays++
      continue
    }
    summary.activeDays++
    if (summary.recentDays < 45) {
      summary.recentDays++
      summary.recentEvents += events
    }
  }
  summary.reduced = summary.events - summary.recentEvents
  return summary
}

function historicalSchool(schoolMap, sourceId) {
  const id = String(sourceId ?? '').trim()
  if (!id || oldTestInstitutions.has(id)) return null
  const npsn = schoolMap[id]?.npsn ?? (id === 'edunexa' ? 'edumuria-demo' : id)
  return String(npsn || 'doc').trim().replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '').slice(0, 120) || 'doc'
}

function activityFromDisk(root, schoolMap) {
  const schools = new Map()
  const all = { institutions: 0, testInstitutions: 0, testEvents: 0, excludedDays: 0, teacherCopyFiles: 0 }
  const counts = { dayKeys: 0, emptyDays: 0, activeDays: 0, events: 0, recentDays: 0, recentEvents: 0, reduced: 0 }
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue
    const directory = resolve(root, entry.name)
    const files = readdirSync(directory, { withFileTypes: true }).filter(file => file.isFile())
    if (files.some(file => file.name === 'daily_activity_by_teacher.json')) all.teacherCopyFiles++
    if (!files.some(file => file.name === 'daily_activity.json')) continue
    const data = readJson(resolve(directory, 'daily_activity.json'))
    if (!isMap(data)) throw new Error('Bentuk daily_activity berubah')
    const summary = summarizeActivity(data)
    all.institutions++
    const school = historicalSchool(schoolMap, entry.name)
    if (!school) {
      all.testInstitutions++
      all.testEvents += summary.events
      all.excludedDays += summary.dayKeys
      continue
    }
    const groups = schools.get(school) ?? []
    groups.push(summary)
    schools.set(school, groups)
    for (const field of Object.keys(counts)) counts[field] += summary[field]
  }
  return {
    ...all,
    ...counts,
    schools: schools.size,
    groupedSources: [...schools.values()].filter(groups => groups.length > 1).length,
    schoolsWithReducedDetail: [...schools.values()].filter(groups => groups.some(group => group.reduced > 0)).length,
  }
}

function sliceRecords(state) {
  const records = Array.isArray(state) ? state : state == null ? [] : [state]
  return records.filter(record => /^\d{4}-\d{2}-\d{2}$/.test(dateOf(record?.tgl)) && isMap(record?.data))
}

function attendanceRecordKey(record) {
  return key(dateOf(record.tgl), record.mapel ?? null, record.id ?? null)
}

function indexRecords(records) {
  const indexed = new Map()
  let ambiguous = 0
  for (const record of records) {
    const recordKey = attendanceRecordKey(record)
    if (indexed.has(recordKey)) ambiguous++
    indexed.set(recordKey, record)
  }
  return { indexed, ambiguous }
}

export function compareAttendance(history, sections) {
  const shapes = { history: history.length, before: 0, objectBefore: 0, nonemptyArrayBefore: 0, arrayBeforeRecords: 0, objectAfter: 0, both: 0, arrayAfter: 0, arrayAfterRecords: 0, nullAfter: 0 }
  const chain = { adjacentBoth: 0, sameRecord: 0, sameData: 0, differentData: 0, noAdjacentPair: 0, ambiguousWithinEvent: 0, timeTies: 0, revisionNonincreasing: 0, invalidTimes: 0 }
  const links = { missingSection: 0, missingSectionReferencedByCorrection: 0, outsideSectionScope: 0, correctionRefs: 0, missingSourceHistory: 0, correctionSourceParentMismatch: 0, correctionSourceOutOfScope: 0, finalSameData: 0, finalDifferentData: 0, finalWithoutCurrentRecord: 0, unmappedCurrentSection: 0 }
  const sectionById = new Map(sections.map(section => [section._id, section]))
  const historyById = new Map(history.map(row => [row._id, row]))
  const correctionOrigins = new Set(history.filter(row => row.edxClassCorrection).map(row => row.edxClassCorrection.sourceHistoryId))
  const groupEvents = new Map()
  for (const row of history) {
    const before = sliceRecords(row.before)
    const after = sliceRecords(row.after)
    if (before.length) {
      shapes.before++
      if (Array.isArray(row.before)) {
        shapes.nonemptyArrayBefore++
        shapes.arrayBeforeRecords += before.length
      } else shapes.objectBefore++
    }
    if (isMap(row.after) && after.length) shapes.objectAfter++
    if (before.length && isMap(row.after) && after.length) shapes.both++
    if (Array.isArray(row.after)) {
      shapes.arrayAfter++
      shapes.arrayAfterRecords += after.length
    }
    if (row.after === null) shapes.nullAfter++
    if (row.edxClassCorrection) {
      links.correctionRefs++
      const origin = historyById.get(row.edxClassCorrection.sourceHistoryId)
      if (!origin) links.missingSourceHistory++
      else {
        if (origin.parentDocumentId !== row.edxClassCorrection.sourceParent) links.correctionSourceParentMismatch++
        if (origin.institutionId !== row.institutionId || origin.academicYear !== row.academicYear) links.correctionSourceOutOfScope++
      }
    }
    const section = sectionById.get(row.sectionDocumentId)
    if (!section) {
      links.missingSection++
      if (correctionOrigins.has(row._id)) links.missingSectionReferencedByCorrection++
    } else if (section.parentDocumentId !== row.parentDocumentId || section.institutionId !== row.institutionId ||
        section.academicYear !== row.academicYear || section.sectionType !== 'attendance') links.outsideSectionScope++

    const group = key(row.institutionId, row.academicYear, row.parentDocumentId, row.sectionDocumentId)
    const events = groupEvents.get(group) ?? []
    const time = Date.parse(row.createdAt)
    if (!Number.isFinite(time)) chain.invalidTimes++
    events.push({ row, before, after, time })
    groupEvents.set(group, events)
  }

  for (const events of groupEvents.values()) {
    events.sort((a, b) => a.time - b.time || a.row.revision - b.row.revision)
    const seen = new Map()
    const section = sectionById.get(events[0].row.sectionDocumentId)
    for (let index = 0; index < events.length; index++) {
      const event = events[index]
      const previous = events[index - 1]
      if (previous) {
        if (previous.time === event.time) chain.timeTies++
        if (previous.row.revision >= event.row.revision) chain.revisionNonincreasing++
      }
      const before = indexRecords(event.before)
      const after = indexRecords(event.after)
      chain.ambiguousWithinEvent += before.ambiguous + after.ambiguous
      for (const dateKey of new Set([...before.indexed.keys(), ...after.indexed.keys()])) {
        const prior = seen.get(dateKey)
        const first = before.indexed.get(dateKey)
        const last = after.indexed.get(dateKey)
        if (prior?.last && first && Number.isFinite(prior.time) && prior.time < event.time &&
            !prior.ambiguous && !before.ambiguous) {
          chain.adjacentBoth++
          if (isDeepStrictEqual(prior.last, first)) chain.sameRecord++
          if (isDeepStrictEqual(prior.last.data, first.data)) chain.sameData++
          else chain.differentData++
        } else if (prior || first) {
          chain.noAdjacentPair++
        }
        seen.set(dateKey, { last, time: event.time, ambiguous: after.ambiguous > 0 })
      }
    }
    const first = events[0].row
    if (section?.institutionId !== first.institutionId || section?.academicYear !== first.academicYear ||
        section?.parentDocumentId !== first.parentDocumentId || section?.sectionType !== 'attendance') {
      links.unmappedCurrentSection++
      continue
    }
    const current = indexRecords(sliceRecords(section.absensi))
    for (const [dateKey, state] of seen) {
      if (!state.last) continue
      if (current.ambiguous || state.ambiguous || !current.indexed.has(dateKey)) links.finalWithoutCurrentRecord++
      else if (isDeepStrictEqual(state.last.data, current.indexed.get(dateKey).data)) links.finalSameData++
      else links.finalDifferentData++
    }
  }
  return { shapes, chain: { groups: groupEvents.size, ...chain }, links }
}

function currentAttendance(history, sections, schoolMap) {
  // Reconstruct only the keys of the old package. The package loses period,
  // owner, subject and correction history by construction.
  const packageKeys = new Set()
  let activeSections = 0
  let activeSourceRecords = 0
  const oldKey = (school, date, rawClass) => {
    const label = (String(rawClass || '').trim() || 'Kelas 1').slice(0, 40)
    return key(school, date, label.replace(/[^a-zA-Z0-9_-]/g, '_'))
  }
  for (const section of sections) {
    const school = historicalSchool(schoolMap, section.institutionId)
    if (Array.isArray(section.absensi)) activeSections++
    for (const record of section.absensi ?? []) {
      activeSourceRecords++
      const date = dateOf(record.tgl || record.date)
      if (school && date && isObject(record.data)) {
        packageKeys.add(oldKey(school, date, section.className || section.classLevel || section.classId))
      }
    }
  }
  const activeKeys = packageKeys.size
  let fallbackAlreadyPresent = 0
  let fallbackNoValidStatus = 0
  let fallbackExcluded = 0
  let fallbackAdded = 0
  for (const record of history) {
    const date = dateOf(record.after?.tgl)
    if (!date || !isObject(record.after?.data)) continue
    const school = historicalSchool(schoolMap, record.institutionId)
    if (!school) {
      fallbackExcluded++
      continue
    }
    const oldClass = String(record.sectionDocumentId || '').split('__')[2]
    const label = oldClass ? oldClass.replace(/-/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()) : 'Umum'
    const id = oldKey(school, date, label)
    if (packageKeys.has(id)) {
      fallbackAlreadyPresent++
      continue
    }
    const recognized = /^(H|HADIR|S|SAKIT|I|IZIN|A|ALPA|ALPHA)$/
    if (Object.values(record.after.data).some(status => recognized.test(String(status || '').trim().toUpperCase()))) {
      packageKeys.add(id)
      fallbackAdded++
    } else fallbackNoValidStatus++
  }
  return { activeSections, activeSourceRecords, activeKeys, fallbackExcluded, fallbackAlreadyPresent, fallbackNoValidStatus, fallbackAdded, expectedPackageRecords: packageKeys.size }
}

function fieldPresence(rows, field) {
  const counts = { absent: 0, empty: 0, filled: 0, other: 0 }
  for (const row of rows) {
    if (!has(row, field)) counts.absent++
    else if (!isObject(row[field])) counts.other++
    else if (Object.keys(row[field]).length === 0) counts.empty++
    else counts.filled++
  }
  return counts
}

function curriculumAndBooks(parents, sections, rosters, schoolMinutes, curriculumVersions, curriculumAudit) {
  const parentById = new Map(parents.map(row => [row._id, row]))
  const overrides = parents.map(row => row.curriculumOverrides).filter(isMap)
  const plans = sections.filter(row => row.sectionType === 'promes1004')
  const legacyLessons = sections.filter(row => row.sectionType === 'learning2')
  const result = {
    parents: parents.length, overrides: fieldPresence(parents, 'curriculumOverrides'),
    overridePlans: overrides.filter(row => has(row, '__plans')).length,
    overrideSettings: overrides.filter(row => has(row, '__settings')).length,
    overrideRows: overrides.reduce((total, row) => total + Object.keys(row).filter(field => field !== '__plans' && field !== '__settings').length, 0),
    curriculumVersions: curriculumVersions.length, curriculumAudit: curriculumAudit.length,
    promes: plans.length, locked: 0, weekly: 0, weekEntries: 0, planSnapshots: 0, missingPromesParent: 0, outsidePromesParentScope: 0,
    learning2: legacyLessons.length,
    learning2WithPlan: legacyLessons.filter(row => has(row, 'weekly') || has(row, 'planSnapshot') || has(row, 'lockedAt')).length,
    learning2WithJournal: legacyLessons.filter(row => Array.isArray(row.jurnal)).length,
    learning2JournalEntries: legacyLessons.reduce((count, row) => count + (row.jurnal?.length ?? 0), 0),
    classMinutesParents: fieldPresence(parents, 'notulen'),
    classMinutesSections: fieldPresence(sections.filter(row => row.sectionType === 'books'), 'notulen'),
    openingBalances: fieldPresence(rosters, 'openingBalances'),
    schoolMinutes: schoolMinutes.length, schoolMinutesWithData: schoolMinutes.filter(row => isMap(row.data)).length,
  }
  for (const plan of plans) {
    if (Number.isFinite(plan.lockedAt)) result.locked++
    if (isMap(plan.planSnapshot)) result.planSnapshots++
    if (Array.isArray(plan.weekly)) {
      result.weekly++
      result.weekEntries += plan.weekly.length
    }
    const parent = parentById.get(plan.parentDocumentId)
    if (!parent) result.missingPromesParent++
    else if (parent.institutionId !== plan.institutionId || parent.academicYear !== plan.academicYear ||
        parent.classId !== plan.classId) result.outsidePromesParentScope++
  }
  return result
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function audit() {
  const root = resolve(process.argv[2] ?? '..')
  const source = resolve(root, 'edunexa-clone-data', 'data')
  const schoolMap = readJson(resolve(root, 'institution-npsn-map.json'))
  const read = name => readJson(resolve(source, 'firestore', name + '.json'))
  const activity = activityFromDisk(resolve(source, 'rtdb_instances'), schoolMap)
  const history = read('attendance_history')
  const sections = read('kelas_admin_sections')
  const attendance = compareAttendance(history, sections)
  const packageAttendance = currentAttendance(history, sections, schoolMap)
  const curriculum = curriculumAndBooks(
    read('kelas_admin'), sections, read('class_rosters'), read('institution_notulen'),
    read('academic_curriculum_versions'), read('academic_curriculum_audit'),
  )
  console.log(JSON.stringify({ activity, attendance, packageAttendance, curriculum }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    audit()
  } catch {
    // Node's JSON parse error can contain source data, so print no exception or paths.
    console.error('Audit lokal PRE-02-C gagal membaca atau memeriksa masukan.')
    process.exitCode = 1
  }
}
