import fs from 'node:fs'
import path from 'node:path'
import {
  FirebaseRestClient,
  rebrandText,
  sanitizeDocId,
  toFirestoreFields,
} from './firebase-rest.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const WORKSPACE_ROOT = path.resolve(ROOT, '..')
const DATA_ROOT = path.join(WORKSPACE_ROOT, 'edunexa-clone-data', 'data')
const MAP_PATH = path.join(WORKSPACE_ROOT, 'institution-npsn-map.json')
const DEFAULT_SA_PATH = path.join(
  WORKSPACE_ROOT,
  'edumuriaapp-firebase-adminsdk-fbsvc-c4fce34174.json',
)

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const DATABASE_ID = args.find((a) => a.startsWith('--db='))?.slice('--db='.length) || 'default'
const SA_PATH = args.find((a) => a.startsWith('--sa='))?.slice('--sa='.length) || DEFAULT_SA_PATH
const SKIP_TEST_IDS = new Set(['sd-endunexa', 'sdcoba', 'test', 'user'])

function mapRole(rawRole) {
  const r = String(rawRole || '').trim()
  if (r === 'Guru Umum') return 'Guru Kelas'
  if (r === 'Guru Mapel') return 'Guru Mapel'
  if (r === 'Admin') return 'Kepala Sekolah'
  if (r === 'Pengawas') return 'Pengawas'
  if (r === 'Super Admin') return 'Super Admin'
  return 'Guru Kelas'
}

function toIso(val) {
  if (!val) return new Date().toISOString()
  const d = typeof val === 'number' ? new Date(val > 1e12 ? val : val * 1000) : new Date(String(val))
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

async function main() {
  const instMap = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'))
  const usersRaw = JSON.parse(
    fs.readFileSync(path.join(DATA_ROOT, 'rtdb', 'users_tanpa_kredensial.json'), 'utf8'),
  )

  const docs = []
  let skippedTest = 0
  let skippedInactive = 0
  const roleCounts = {}

  for (const [username, u] of Object.entries(usersRaw)) {
    const instId = String(u.institutionId || '').trim()
    if (SKIP_TEST_IDS.has(instId)) {
      skippedTest++
      continue
    }
    if (u.active === false) {
      skippedInactive++
      continue
    }
    const school = instMap[instId] || {
      npsn: instId === 'edunexa' ? 'edumuria-demo' : instId,
      nama: rebrandText(String(u.institution || instId)),
      bentuk: 'SD',
      kecamatan: String(u.kecamatan || u.profile?.kecamatan || ''),
      desa: String(u.principalProfile?.village || ''),
      kode_pos: String(u.principalProfile?.postalCode || ''),
      alamat: String(u.principalProfile?.address || u.profile?.alamat || ''),
    }
    const role = mapRole(u.role)
    // Jangan timpa Super Admin bootstrap dari data lama; turunkan ke Kepala Sekolah jika bukan akun utama
    const safeRole = role === 'Super Admin' ? 'Kepala Sekolah' : role
    roleCounts[safeRole] = (roleCounts[safeRole] || 0) + 1

    const docId = sanitizeDocId(u.uid || `legacy_${username}`)
    const pp = u.principalProfile || {}
    const pr = u.profile || {}

    docs.push({
      id: docId,
      data: {
        uid: docId,
        legacyUsername: username,
        nama: rebrandText(String(u.fullName || pr.guru || username).trim()),
        nip: String(pp.nip || pr.nipGuru || '').trim(),
        role: safeRole,
        requestedRole: safeRole,
        approvalStatus: 'approved',
        npsn: school.npsn,
        namaSekolah: school.nama,
        bentukSekolah: school.bentuk || 'SD',
        kecamatan: school.kecamatan || '',
        desa: school.desa || '',
        kodePos: school.kode_pos || '',
        alamatSekolah: school.alamat || '',
        kelasAmpuan: String(pr.kelasDisplay || pr.kelas || '').trim(),
        mataPelajaran: Array.isArray(u.teachingSubjects)
          ? u.teachingSubjects.join(', ')
          : String(pr.teachingSubject || '').trim(),
        geminiApiKey: '',
        binaanNpsn: Array.isArray(u.boundInstitutions)
          ? u.boundInstitutions.map((id) => instMap[id]?.npsn || id).filter(Boolean)
          : [],
        excludedBinaanNpsn: [],
        dailyReminderEnabled: false,
        schoolLogoUrl: '',
        isDummy: false,
        email: String(pp.email || `${username}@edumuria.id`).trim().toLowerCase(),
        createdAt: { __timestamp: toIso(u.createdAt) },
        updatedAt: { __timestamp: new Date().toISOString() },
      },
    })
  }

  console.log(
    JSON.stringify(
      {
        mode: APPLY ? 'APPLY (LIVE WRITE)' : 'DRY-RUN (NO WRITES)',
        databaseId: DATABASE_ID,
        totalUsersPrepared: docs.length,
        skippedTest,
        skippedInactive,
        roleCounts,
      },
      null,
      2,
    ),
  )

  if (!APPLY) {
    console.log('\nDry-run selesai. Jalankan dengan --apply untuk menulis ke koleksi users.')
    return
  }

  const client = new FirebaseRestClient(SA_PATH, DATABASE_ID)
  for (let i = 0; i < docs.length; i += 200) {
    const chunk = docs.slice(i, i + 200)
    const writes = chunk.map((item) => ({
      update: {
        name: client.docName('users', item.id),
        fields: toFirestoreFields(item.data),
      },
    }))
    const res = await client.batchWrite(writes)
    console.log(`[users] ${i + chunk.length}/${docs.length} (ok=${res.ok}, fail=${res.failed})`)
  }
}

main().catch((err) => {
  console.error('ERROR:', err.message)
  process.exit(1)
})
