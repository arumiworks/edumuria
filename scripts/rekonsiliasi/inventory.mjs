import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const firestoreSources = [
  'academic_curriculum_audit', 'academic_curriculum_versions', 'academic_reference_audit',
  'academic_reference_scopes', 'academic_reference_versions', 'app_config', 'attendance_history',
  'auth_profiles', 'buku_tamu_sekolah', 'class_inventory', 'class_rosters', 'institution_jadwal_mapel',
  'institution_kaldik', 'institution_notulen', 'kaldik_calon', 'kelas_admin', 'kelas_admin_index',
  'kelas_admin_sections', 'modul_konten', 'pengesahan_dokumen', 'principal_notifications',
  'principal_records', 'principal_supervisions', 'principal_tasks', 'promotion_plans',
  'school_assets', 'school_cocurricular_plans', 'student_mutations', 'supervision_assessments',
  'supervision_programs',
]
const rtdbSources = [
  'rtdb_admin_messages', 'rtdb_institutions', 'rtdb_institution_members', 'rtdb_settings',
  'rtdb_system_stats', 'rtdb_transfer_requests', 'users_tanpa_kredensial',
]
const instanceSources = ['aktivasi_guru', 'daily_activity']
const maximumDocumentBytes = 1024 * 1024

function countValues(value, totals, depth = 0) {
  totals.values++
  totals.maximumDepth = Math.max(depth, totals.maximumDepth)
  if (value === null) {
    totals.nulls++
  } else if (typeof value === 'object') {
    for (const child of Object.values(value)) countValues(child, totals, depth + 1)
  } else if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0) ||
    (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
    totals.unsupportedNumbers++
  }
}

const emptyStats = () => ({
  nested: { values: 0, nulls: 0, maximumDepth: 0, unsupportedNumbers: 0 },
  files: 0, unavailable: 0, rows: 0, largeRows: 0, unclassified: 0,
})

function countFile(path, stats, expectedArray) {
  try {
    const value = JSON.parse(readFileSync(path, 'utf8'))
    if (value === null || typeof value !== 'object' || Array.isArray(value) !== expectedArray) throw new Error()
    const rows = Object.values(value)
    const large = rows.filter(row => Buffer.byteLength(JSON.stringify(row)) >= maximumDocumentBytes)
    stats.files++
    stats.rows += rows.length
    stats.largeRows += large.length
    countValues(value, stats.nested)
  } catch {
    // Parse errors can contain private records and paths.
    stats.unavailable++
  }
}

function countGroup(root, names, expectedArray, ignored = []) {
  const stats = emptyStats()
  const top = {}
  const entries = readdirSync(root, { withFileTypes: true })
  for (const name of names) {
    const file = name + '.json'
    const before = stats.rows
    if (entries.some(entry => entry.isFile() && entry.name === file)) {
      countFile(join(root, file), stats, expectedArray)
    } else {
      stats.unavailable++
    }
    top[name] = stats.rows - before
  }
  const known = new Set([...names, ...ignored].map(name => name + '.json'))
  stats.unclassified = entries.filter(entry => !known.has(entry.name)).length
  return { ...stats, top }
}

function countInstances(root) {
  const stats = Object.fromEntries(instanceSources.map(name => [name, emptyStats()]))
  let unclassified = 0
  const entries = readdirSync(root, { withFileTypes: true })
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      unclassified++
      continue
    }
    const directory = join(root, entry.name)
    for (const file of readdirSync(directory, { withFileTypes: true })) {
      const name = file.name.slice(0, -5)
      if (file.isFile() && file.name.endsWith('.json') && instanceSources.includes(name)) {
        countFile(join(directory, file.name), stats[name], false)
      } else {
        unclassified++
      }
    }
  }
  return { directories: entries.filter(entry => entry.isDirectory()).length, unclassified, ...stats }
}

function countFiles(root) {
  let files = 0
  let unclassified = 0
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isFile()) files++
    else if (entry.isDirectory()) {
      const subtree = countFiles(join(root, entry.name))
      files += subtree.files
      unclassified += subtree.unclassified
    } else unclassified++
  }
  return { files, unclassified }
}

try {
  const [root, ...rest] = process.argv.slice(2)
  if (!root || rest.length) throw new Error()
  const result = {
    firestore: countGroup(join(root, 'firestore'), firestoreSources, true),
    rtdb: countGroup(join(root, 'rtdb'), rtdbSources, false, ['rtdb_users']),
    instances: countInstances(join(root, 'rtdb_instances')),
    attachments: countFiles(join(root, 'modul_konten')),
  }
  console.log(JSON.stringify(result, null, 2))
  if (Object.values(result).some(group => group.unavailable || group.unclassified) ||
    instanceSources.some(name => result.instances[name].unavailable || !result.instances[name].files)) {
    process.exitCode = 1
  }
} catch {
  console.error('Gunakan node scripts/rekonsiliasi/inventory.mjs <direktori-data-asal>. Sumber harus dapat dibaca.')
  process.exitCode = 1
}
