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
const DEFAULT_SA = path.join(WORKSPACE_ROOT, 'edumuriaapp-firebase-adminsdk-fbsvc-c4fce34174.json')

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const DEFAULT_PASSWORD =
  args.find((a) => a.startsWith('--default-password='))?.slice('--default-password='.length) ||
  'edumuria'
const ADMIN_USERNAME = 'admin'
const ADMIN_EMAIL = 'admin@edumuria.id'
const ADMIN_PASSWORD =
  args.find((a) => a.startsWith('--admin-password='))?.slice('--admin-password='.length) ||
  'superadmin'
const ADMIN_UID = 'edumuria_superadmin_utama'
const SKIP_TEST_IDS = new Set(['sd-endunexa', 'sdcoba', 'test', 'user'])

async function createOrUpdateAuthUser(client, { localId, email, password, displayName }) {
  const token = await client.getAccessToken()
  const baseUrl = `https://identitytoolkit.googleapis.com/v1/projects/${client.projectId}`

  const createRes = await fetch(`${baseUrl}/accounts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      localId,
      email,
      password,
      displayName: displayName.slice(0, 100),
      emailVerified: true,
    }),
  })
  const createBody = await createRes.json().catch(() => ({}))
  if (createRes.ok) return { status: 'created', uid: createBody.localId || localId }

  const errMsg = String(createBody?.error?.message || '')
  if (errMsg.includes('EMAIL_EXISTS') || errMsg.includes('DUPLICATE_LOCAL_ID')) {
    // Lookup existing user and ensure password/displayName synced
    const lookupRes = await fetch(`${baseUrl}/accounts:lookup`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: [email] }),
    })
    const lookupBody = await lookupRes.json().catch(() => ({}))
    const existingUid = lookupBody?.users?.[0]?.localId || localId
    await fetch(`${baseUrl}/accounts:update`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        localId: existingUid,
        email,
        password,
        displayName: displayName.slice(0, 100),
        emailVerified: true,
      }),
    })
    return { status: 'updated', uid: existingUid }
  }

  throw new Error(`Auth create failed for ${email}: ${createRes.status} ${JSON.stringify(createBody)}`)
}

async function main() {
  const instMap = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'))
  const usersRaw = JSON.parse(
    fs.readFileSync(path.join(DATA_ROOT, 'rtdb', 'users_tanpa_kredensial.json'), 'utf8'),
  )

  const jobs = []
  const seenEmails = new Set([ADMIN_EMAIL])

  for (const [username, u] of Object.entries(usersRaw)) {
    const instId = String(u.institutionId || '').trim()
    if (SKIP_TEST_IDS.has(instId) || u.active === false) continue
    const cleanUser = String(username)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (!cleanUser || cleanUser === ADMIN_USERNAME) continue

    const authEmail = `${cleanUser}@edumuria.id`
    if (seenEmails.has(authEmail)) continue
    seenEmails.add(authEmail)

    const uid = sanitizeDocId(u.uid || `legacy_${cleanUser}`)
    const displayName = rebrandText(String(u.fullName || u.profile?.guru || cleanUser).trim())
    const school = instMap[instId]

    jobs.push({
      uid,
      username: cleanUser,
      email: authEmail,
      contactEmail: String(u.principalProfile?.email || '').trim().toLowerCase(),
      displayName,
      npsn: school?.npsn || instId,
    })
  }

  console.log(
    JSON.stringify(
      {
        mode: APPLY ? 'APPLY (LIVE CREATE FIREBASE AUTH)' : 'DRY-RUN',
        superAdmin: { username: ADMIN_USERNAME, email: ADMIN_EMAIL, uid: ADMIN_UID },
        migratedUsersCount: jobs.length,
        defaultPasswordLength: DEFAULT_PASSWORD.length,
      },
      null,
      2,
    ),
  )

  if (!APPLY) {
    console.log('\nDry-run selesai. Jalankan dengan --apply untuk membuat akun di Firebase Auth.')
    return
  }

  const client = new FirebaseRestClient(DEFAULT_SA, 'default')
  const nowIso = new Date().toISOString()

  // 1. Create Super Admin account + bootstrap + user profile
  const adminRes = await createOrUpdateAuthUser(client, {
    localId: ADMIN_UID,
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    displayName: 'Super Admin EduMuria',
  })
  console.log('Super Admin Auth:', adminRes)

  await client.batchWrite([
    {
      update: {
        name: client.docName('system_config', 'bootstrap'),
        fields: toFirestoreFields({
          superAdminUid: adminRes.uid,
          superAdminEmail: ADMIN_EMAIL,
          initializedAt: { __timestamp: nowIso },
        }),
      },
    },
    {
      update: {
        name: client.docName('users', adminRes.uid),
        fields: toFirestoreFields({
          uid: adminRes.uid,
          legacyUsername: ADMIN_USERNAME,
          nama: 'Super Admin EduMuria',
          nip: '',
          role: 'Super Admin',
          requestedRole: 'Super Admin',
          approvalStatus: 'approved',
          npsn: '',
          namaSekolah: 'EduMuria Pusat',
          bentukSekolah: '',
          kecamatan: '',
          desa: '',
          kodePos: '',
          alamatSekolah: '',
          kelasAmpuan: '',
          mataPelajaran: '',
          geminiApiKey: '',
          binaanNpsn: [],
          excludedBinaanNpsn: [],
          dailyReminderEnabled: false,
          schoolLogoUrl: '',
          isDummy: false,
          email: ADMIN_EMAIL,
          createdAt: { __timestamp: nowIso },
          approvedAt: { __timestamp: nowIso },
          approvedBy: adminRes.uid,
          updatedAt: { __timestamp: nowIso },
        }),
      },
    },
  ])
  console.log('Super Admin bootstrap & profile written to Firestore.')

  // 2. Create all migrated user Auth accounts (concurrency 12) + update Firestore auth email
  let idx = 0
  let created = 0
  let updated = 0
  let failed = 0
  const emailSyncWrites = []

  async function worker() {
    while (idx < jobs.length) {
      const job = jobs[idx++]
      try {
        const res = await createOrUpdateAuthUser(client, {
          localId: job.uid,
          email: job.email,
          password: DEFAULT_PASSWORD,
          displayName: job.displayName,
        })
        if (res.status === 'created') created++
        else updated++

        // Keep Firestore users/{uid}.email aligned with Firebase Auth email (and preserve contactEmail)
        emailSyncWrites.push({
          update: {
            name: client.docName('users', res.uid),
            fields: toFirestoreFields({
              email: job.email,
              ...(job.contactEmail ? { contactEmail: job.contactEmail } : {}),
            }),
          },
          updateMask: {
            fieldPaths: job.contactEmail ? ['email', 'contactEmail'] : ['email'],
          },
        })

        if ((created + updated) % 100 === 0) {
          console.log(`[Auth] progress=${created + updated}/${jobs.length} (created=${created}, updated=${updated}, failed=${failed})`)
        }
      } catch (err) {
        failed++
        console.error(`[Auth] Gagal ${job.email}:`, err.message)
      }
    }
  }

  await Promise.all(Array.from({ length: 12 }, () => worker()))

  // Sync updated login email field in Firestore users docs
  for (let i = 0; i < emailSyncWrites.length; i += 200) {
    await client.batchWrite(emailSyncWrites.slice(i, i + 200))
  }

  console.log(`Selesai! Super Admin + ${created} akun baru + ${updated} akun diperbarui (failed=${failed}).`)
}

main().catch((err) => {
  console.error('ERROR:', err.message)
  process.exit(1)
})
