import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Jalankan secara manual di komputer asal. Keluaran hanya berisi agregat.
const workspace = new URL('../../../../', import.meta.url)
const data = 'edunexa-clone-data/data/'
const sources = {
  rosters: data + 'firestore/class_rosters.json',
  profiles: data + 'firestore/auth_profiles.json',
  users: data + 'rtdb/users_tanpa_kredensial.json',
  institutions: data + 'rtdb/rtdb_institutions.json',
  members: data + 'rtdb/rtdb_institution_members.json',
  transfers: data + 'rtdb/rtdb_transfer_requests.json',
  mutations: data + 'firestore/student_mutations.json',
  map: 'institution-npsn-map.json',
}
const testSchools = new Set()
const roleLabels = new Set(['Guru Umum', 'Guru Mapel', 'Admin', 'Pengawas', 'Super Admin', 'Guru Kelas', 'Kepala Sekolah'])
const role = value => roleLabels.has(value) ? value : 'lain atau kosong'
const str = value => String(value ?? '').trim()
const field = (record, ...names) => JSON.stringify(names.map(name => str(record[name])))
const count = (items, predicate) => items.filter(predicate).length
const unique = items => new Set(items).size
const id = value => str(value).replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'doc'
const present = value => str(value) !== ''

function group(items, key) {
  const map = new Map()
  for (const row of items) {
    const value = key(row)
    if (!map.has(value)) map.set(value, [])
    map.get(value).push(row)
  }
  return map
}

function multiplicity(items, key) {
  const groups = [...group(items, key).values()]
  const repeated = groups.filter(rows => rows.length > 1)
  return { distinct: groups.length, repeatedGroups: repeated.length, repeatedRows: repeated.flat().length }
}

function rollup(items, classify) {
  return Object.fromEntries([...group(items, classify)].map(([key, rows]) => [key, rows.length]))
}

function readSources() {
  return Object.fromEntries(Object.entries(sources).map(([name, path]) => {
    const file = new URL(path, workspace)
    try {
      return [name, { body: JSON.parse(readFileSync(file, 'utf8')), mtime: statSync(file).mtime.toISOString() }]
    } catch {
      throw new Error(name)
    }
  }))
}

function readTestSchools() {
  const legacyFile = new URL('../../../scripts/migrate/import-firestore.mjs', import.meta.url)
  const declaration = readFileSync(legacyFile, 'utf8').match(/^const SKIP_TEST_IDS = new Set\(\[([^\]]*)\]\)$/m)
  if (!declaration || !/^(?:'[a-z0-9-]+'(?:, )?)+$/.test(declaration[1])) throw new Error()
  for (const [, key] of declaration[1].matchAll(/'([^']+)'/g)) testSchools.add(key)
}

function studentAudit(rosters, map, mutations) {
  const rows = rosters.flatMap(roster => (roster.students ?? []).map((student, index) => {
    const school = str(roster.institutionId)
    const year = str(roster.academicYear)
    const classId = str(roster.classId)
    const name = str(student.nama)
    const originalNis = str(student.nis || student.nisn || '').slice(0, 30)
    const replacement = originalNis.length < 2
    const nis = replacement ? `EM${String(student.no || index + 1).padStart(4, '0')}` : originalNis
    const mapped = map[school]?.npsn ?? (school === 'edunexa' ? 'edumuria-demo' : school)
    const className = str(roster.className || roster.classLevel || roster.classId).slice(0, 40) || 'Kelas 1'
    return {
      school, year, classId, name, student, replacement,
      sourceId: str(student.id), compositeId: str(student.idGabungan), nis: str(student.nis), nisn: str(student.nisn),
      document: id(`stu_${mapped}__${roster.classId || className}__${student.id || nis || index}`),
    }
  }))
  const operational = rows.filter(row => row.school && !testSchools.has(row.school))
  // Penggantian merek pada alur lama tidak membuat nama kosong atau satu huruf lolos.
  const candidates = operational.filter(row => row.name.length >= 2)
  const included = [...group(candidates, row => row.document).values()].map(groupedRows => groupedRows[0])
  const rejected = operational.filter(row => row.name.length < 2)
  const nisnMatches = group(included.filter(row => row.nisn), row => row.nisn)
  const sourceMatches = group(included.filter(row => row.sourceId), row => row.sourceId)
  const scopedSource = group(operational.filter(row => row.sourceId), row => field(row, 'school', 'year', 'sourceId'))
  const movement = group(mutations.filter(row => present(row.studentId)), row => field({
    school: row.institutionId, year: row.academicYear, sourceId: row.studentId,
  }, 'school', 'year', 'sourceId'))

  return {
    rosters: rosters.length,
    testRosters: count(rosters, roster => testSchools.has(str(roster.institutionId))),
    operationalSchools: unique(operational.map(row => row.school)),
    before: rows.length,
    test: count(rows, row => testSchools.has(row.school)),
    noSchool: count(rows, row => !row.school),
    afterSchoolFilter: operational.length,
    included: included.length,
    idCollisions: candidates.length - included.length,
    years: unique(operational.map(row => row.year).filter(Boolean)),
    missingYear: count(operational, row => !row.year),
    fromNisn: count(included, row => !row.nis && row.nisn && !row.replacement),
    generatedNis: count(included, row => row.replacement),
    sourceId: multiplicity(operational.filter(row => row.sourceId), row => field(row, 'school', 'year', 'sourceId')),
    placementId: multiplicity(operational.filter(row => row.sourceId), row => field(row, 'school', 'year', 'classId', 'sourceId')),
    crossYearIds: count([...group(operational.filter(row => row.sourceId), row => field(row, 'school', 'sourceId')).values()], matches => unique(matches.map(row => row.year)) > 1),
    sourceIdMissing: count(operational, row => !row.sourceId),
    compositeId: multiplicity(operational.filter(row => row.compositeId), row => field(row, 'school', 'year', 'compositeId')),
    bothParents: count(operational, ({ student }) => present(student.ayah) && present(student.ibu)),
    nisLeadingZero: count(operational, row => /^0\d/.test(row.nis)),
    nisnLeadingZero: count(operational, row => /^0\d/.test(row.nisn)),
    inactive: count(operational, ({ student }) => student.active === false),
    rejected: {
      source: rejected.length,
      schools: unique(rejected.map(row => row.school)),
      years: unique(rejected.map(row => row.year)),
      oneChar: count(rejected, row => row.name.length === 1),
      active: count(rejected, row => row.student.active !== false),
      hasNisOrNisn: count(rejected, row => row.nis || row.nisn),
      hasNisn: count(rejected, row => row.nisn),
      overlappingNisn: count(rejected, row => nisnMatches.has(row.nisn)),
      overlappingNisnSameSchoolYear: count(rejected, row => nisnMatches.get(row.nisn)?.some(match => match.school === row.school && match.year === row.year)),
      overlappingNisnOtherYear: count(rejected, row => nisnMatches.get(row.nisn)?.some(match => match.year !== row.year)),
      overlappingNisnOtherClass: count(rejected, row => nisnMatches.get(row.nisn)?.some(match => match.school === row.school && match.year === row.year && match.classId !== row.classId)),
      sameIdAndNisnInOtherClass: count(rejected, row => nisnMatches.get(row.nisn)?.some(match =>
        match.school === row.school && match.year === row.year && match.classId !== row.classId && match.sourceId === row.sourceId)),
      overlappingNisnOtherSchool: count(rejected, row => nisnMatches.get(row.nisn)?.some(match => match.school !== row.school)),
      movementReference: count(rejected, row => movement.has(field(row, 'school', 'year', 'sourceId'))),
      idInIncluded: count(rejected, row => sourceMatches.has(row.sourceId)),
      disposition: rollup(rejected, row => {
        if (!row.sourceId || !row.year || !row.classId) return 'openMissingSourceIdentity'
        if (scopedSource.get(field(row, 'school', 'year', 'sourceId'))?.length !== 1) return 'openSourceIdCollision'
        if (sourceMatches.has(row.sourceId)) return 'openSourceIdOverlapOutsideScope'
        if (nisnMatches.has(row.nisn)) return 'openNisnOverlap'
        if (!row.nis && !row.nisn) return 'openWithoutSchoolNumber'
        return 'openDistinctSourceCandidate'
      }),
    },
  }
}

function profileAudit(profiles, users, members) {
  const accounts = Object.entries(users).map(([username, user]) => ({ ...user, username }))
  const byUid = group(accounts.filter(user => present(user.uid)), user => str(user.uid))
  const byUsername = new Map(accounts.map(user => [user.username, user]))
  const matched = new Set()
  const paired = []
  const outcomes = rollup(profiles, profile => {
    const uid = str(profile.uid || profile._id)
    const authId = str(profile._id)
    const username = str(profile.username)
    const matchUid = byUid.get(uid) ?? []
    const matchName = byUsername.get(username)
    if ((authId && authId !== uid) || matchUid.length > 1) return 'conflictingUid'
    if (matchUid.length === 1 && matchName && matchUid[0] !== matchName) return 'conflictingUsername'
    if (matchUid.length === 1 && matchUid[0] === matchName) {
      matched.add(matchName.username)
      paired.push({ user: matchName, profile })
      return 'uidAndUsername'
    }
    if (matchUid.length === 1) return 'uidOnly'
    if (matchName) return present(matchName.uid) ? 'usernameWithDifferentUid' : 'usernameWithoutAccountUid'
    return 'unmatched'
  })
  const nonTest = accounts.filter(user => !testSchools.has(str(user.institutionId)))
  const eligible = nonTest.filter(user => user.active !== false)
  const memberPairs = Object.entries(members).flatMap(([school, directory]) => Object.entries(directory).map(([key, entry]) => ({ school, key, entry })))
  return {
    profiles: profiles.length,
    uniqueProfileIds: unique(profiles.map(row => str(row._id))),
    profileRoles: rollup(profiles, row => role(row.role)),
    profileInactive: count(profiles, row => row.active === false),
    profileTest: count(profiles, row => testSchools.has(str(row.institutionId))),
    outcomes,
    verifiedPairs: matched.size,
    roleDiff: count(paired, ({ user, profile }) => str(user.role) !== str(profile.role)),
    schoolDiff: count(paired, ({ user, profile }) => str(user.institutionId) !== str(profile.institutionId)),
    activeDiff: count(paired, ({ user, profile }) => user.active !== profile.active),
    users: accounts.length,
    userRoles: rollup(accounts, user => role(user.role)),
    withoutVerifiedProfile: accounts.length - matched.size,
    userTest: accounts.length - nonTest.length,
    userInactiveAfterTest: nonTest.length - eligible.length,
    eligible: eligible.length,
    eligibleUniqueDocs: unique(eligible.map(user => id(user.uid || `legacy_${user.username}`))),
    eligibleMissingUid: count(eligible, user => !present(user.uid)),
    userUid: multiplicity(accounts.filter(user => present(user.uid)), user => str(user.uid)),
    memberships: memberPairs.length,
    membershipSchools: Object.keys(members).length,
    membershipKnownAsUsername: count(memberPairs, entry => byUsername.has(entry.key)),
    membershipKnownAsUid: count(memberPairs, entry => byUid.has(entry.key)),
    membershipConflictingSchool: count(memberPairs, ({ school, entry }) => present(entry.institutionId) && str(entry.institutionId) !== school),
    membershipDiffersFromUserSchool: count(memberPairs, ({ school, key }) => byUsername.has(key) && str(byUsername.get(key).institutionId) !== school),
    membershipDiffersFromUserRole: count(memberPairs, ({ key, entry }) => byUsername.has(key) && str(byUsername.get(key).role) !== str(entry.role)),
    membershipDiffersFromUserActive: count(memberPairs, ({ key, entry }) => byUsername.has(key) && byUsername.get(key).active !== entry.active),
    usersWithoutMembership: count(accounts, user => !Object.hasOwn(members[str(user.institutionId)] ?? {}, user.username)),
  }
}

function schoolAudit(institutions, map, rosters, profiles, users, members, transfers, mutations) {
  const operational = Object.keys(institutions).filter(key => !testSchools.has(key))
  return {
    institutions: Object.keys(institutions).length,
    excluded: Object.keys(institutions).length - operational.length,
    mapped: count(operational, key => Object.hasOwn(map, key)),
    mapRows: Object.keys(map).length,
    alienMapRows: count(Object.keys(map), key => !operational.includes(key)),
    absentNpsn: count(Object.values(map), row => !present(row.npsn)),
    mismatchedMapKey: count(Object.entries(map), ([key, row]) => str(row.institutionId) !== key),
    npsn: multiplicity(Object.values(map), row => str(row.npsn)),
    bucketIds: multiplicity(Object.values(map), row => id(row.npsn)),
    unmappedRosterInstitutions: unique(rosters.map(row => str(row.institutionId)).filter(key => key && !testSchools.has(key) && !Object.hasOwn(map, key))),
    profileUnmapped: count(profiles, row => !testSchools.has(str(row.institutionId)) && !Object.hasOwn(map, str(row.institutionId))),
    userUnmapped: count(Object.values(users), row => !testSchools.has(str(row.institutionId)) && !Object.hasOwn(map, str(row.institutionId))),
    memberUnmapped: count(Object.keys(members), key => !testSchools.has(key) && !Object.hasOwn(map, key)),
    classDirectories: count(Object.values(institutions), row => row.classes && Object.keys(row.classes).length),
    classRecords: Object.values(institutions).reduce((total, row) => total + Object.keys(row.classes ?? {}).length, 0),
    schoolProfiles: count(Object.values(institutions), row => row.schoolProfile),
    transferRecords: Object.keys(transfers).length,
    transferStatuses: rollup(Object.values(transfers), row => ['approved', 'rejected'].includes(row.status) ? row.status : 'other'),
    transferTest: count(Object.values(transfers), row => testSchools.has(str(row.institutionId))),
    transferNoSchool: count(Object.values(transfers), row => !present(row.institutionId)),
    mutationRecords: mutations.length,
  }
}

function activationAudit(map, users) {
  const root = fileURLToPath(new URL(data + 'rtdb_instances/', workspace))
  const schools = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory())
  const activation = { schools: 0, profiles: 0, test: 0, unmappedSchool: 0, missingUser: 0, currentSchoolDiffers: 0 }
  for (const school of schools) {
    const file = join(root, school.name, 'aktivasi_guru.json')
    if (!existsSync(file)) continue
    const names = Object.keys(JSON.parse(readFileSync(file, 'utf8')))
    activation.schools++
    activation.profiles += names.length
    if (testSchools.has(school.name)) activation.test += names.length
    else if (!Object.hasOwn(map, school.name)) activation.unmappedSchool += names.length
    activation.missingUser += count(names, name => !Object.hasOwn(users, name))
    activation.currentSchoolDiffers += count(names, name => Object.hasOwn(users, name) && str(users[name].institutionId) !== school.name)
  }
  return activation
}

try {
  readTestSchools()
  const input = readSources()
  const { rosters, profiles, users, institutions, members, transfers, mutations, map } = Object.fromEntries(
    Object.entries(input).map(([name, source]) => [name, source.body]),
  )
  const result = {
    students: studentAudit(rosters, map, mutations),
    accounts: profileAudit(profiles, users, members),
    schools: schoolAudit(institutions, map, rosters, profiles, users, members, transfers, mutations),
    activation: activationAudit(map, users),
    sourceFileTimesUtc: Object.fromEntries(Object.entries(input).map(([name, source]) => [name, source.mtime])),
  }
  process.stdout.write(JSON.stringify(result) + '\n')
} catch (error) {
  const name = Object.hasOwn(sources, error?.message) ? ` (${error.message})` : ''
  process.stderr.write(`Pemeriksaan lokal gagal${name}.\n`)
  process.exitCode = 1
}
