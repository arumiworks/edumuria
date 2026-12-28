import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const srcRoot = join(fileURLToPath(new URL('.', import.meta.url)), '../src')

function walk(dir) {
  const files = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) files.push(...walk(full))
    else if (/\.(?:ts|tsx)$/.test(name)) files.push(full)
  }
  return files
}

const sources = walk(srcRoot).map((file) => ({
  file,
  text: readFileSync(file, 'utf8'),
}))

test('frontend src has no Firestore SDK, Storage SDK, browser Gemini, or credentialed R2 URLs', () => {
  for (const { file, text } of sources) {
    assert.equal(text.includes('firebase/firestore'), false, file)
    assert.equal(text.includes('firebase/storage'), false, file)
    assert.equal(text.includes('getFirestore'), false, file)
    assert.equal(text.includes('getStorage'), false, file)
    assert.equal(text.includes('generativelanguage.googleapis.com'), false, file)
    assert.equal(/https?:\/\/[^"'\\\s]*r2\.cloudflarestorage/.test(text), false, file)
    assert.equal(text.includes('X-Amz-'), false, file)
  }
})

test('Firebase env trim stays in firebase.ts and Gemini key is not persisted', () => {
  const firebase = readFileSync(join(srcRoot, 'lib/firebase.ts'), 'utf8')
  assert.match(firebase, /function trimEnv/)
  assert.match(firebase, /trimEnv\(import\.meta\.env\.VITE_FIREBASE_API_KEY\)/)
  const app = readFileSync(join(srcRoot, 'App.tsx'), 'utf8')
  assert.match(app, /setGeminiSession\(null\)/)
  assert.match(app, /pagehide/)
  for (const { file, text } of sources) {
    assert.equal(/localStorage[^\n]*gemini/i.test(text), false, file)
    assert.equal(/sessionStorage[^\n]*gemini/i.test(text), false, file)
  }
})

test('failed live deletes no longer swallow errors before a success toast', () => {
  const app = readFileSync(join(srcRoot, 'App.tsx'), 'utf8')
  assert.equal(app.includes('deleteSchedule(id).catch(() => {})'), false)
  assert.equal(app.includes('deleteJournal(id).catch(() => {})'), false)
  assert.equal(app.includes('deleteClassBookEntry(id).catch(() => {})'), false)
  assert.equal(app.includes('deleteGrade(id).catch(() => {})'), false)
  assert.equal(app.includes('deleteFormativeGrade(id).catch(() => {})'), false)
  assert.equal(app.includes('deleteAnnouncement(id).catch(() => {})'), false)
  assert.equal(app.includes('deleteCustomKaldikEvent(id).catch(() => {})'), false)
  const scanner = readFileSync(join(srcRoot, 'components/modules/ScannerLjkModule.tsx'), 'utf8')
  assert.match(scanner, /Jangan tampilkan pesan sukses/)
})

test('R2ArchivePanel sanitizes archive HTML before iframe srcDoc', () => {
  const panel = readFileSync(join(srcRoot, 'components/R2ArchivePanel.tsx'), 'utf8')
  assert.match(panel, /sanitizeRebrandHtml/)
  assert.match(panel, /setDocHtml\(sanitizeRebrandHtml\(rawHtml\)\)/)
  const sanitizeAt = panel.indexOf('setDocHtml(sanitizeRebrandHtml(rawHtml))')
  const srcDocAt = panel.indexOf('srcDoc=')
  assert.ok(sanitizeAt >= 0 && srcDocAt >= 0 && sanitizeAt < srcDocAt)
  assert.match(panel, /srcDoc=\{`[\s\S]*\$\{docHtml\}/)
  assert.match(panel, /sandbox="allow-modals"/)
  assert.equal(panel.includes('allow-same-origin'), false)
})

test('legacy archive UI loads only for Super Admin and Kepala Sekolah', () => {
  const archive = readFileSync(join(srcRoot, 'components/modules/ArsipSekolahModule.tsx'), 'utf8')
  assert.match(archive, /const canReadArchive = isSuperAdmin \|\| profile\.role === 'Kepala Sekolah'/)
  assert.match(archive, /if \(!targetNpsn \|\| !canReadArchive\) return/)
  assert.match(archive, /if \(!canReadArchive\)/)
  assert.match(archive, /fetchSchoolLegacyArchive\(targetNpsn\)/)
  const app = readFileSync(join(srcRoot, 'App.tsx'), 'utf8')
  assert.match(app, /isFirebaseConfigured && user && isApproved && isSuperAdmin/)
})

test('FCM device registration stores a token and does not send a message', () => {
  const src = readFileSync(join(srcRoot, 'lib/notifications.ts'), 'utf8')
  const start = src.indexOf('export async function enableDevicePushNotifications')
  const end = src.indexOf('export function subscribeForegroundPush')
  assert.ok(start >= 0 && end > start)
  const register = src.slice(start, end)
  assert.match(register, /getToken\(/)
  assert.match(register, /setDoc\(doc\(db, 'fcm_tokens'/)
  assert.equal(register.includes('/api/push'), false)
  assert.equal(register.includes('sendAdminPushNotification'), false)
  assert.equal(register.includes('fcm.googleapis.com'), false)
  assert.equal(register.includes('callPushEndpoint'), false)
})

test('PWA manifest, service worker and Firebase auth domain wiring stay in source', () => {
  const html = readFileSync(join(srcRoot, '../index.html'), 'utf8')
  assert.match(html, /rel="manifest" href="\/manifest.json"/)
  const main = readFileSync(join(srcRoot, 'main.tsx'), 'utf8')
  assert.match(main, /registerMuriaServiceWorker/)
  const pwa = readFileSync(join(srcRoot, 'lib/pwa.ts'), 'utf8')
  assert.match(pwa, /navigator\.serviceWorker\.register\('\/sw.js'\)/)
  const firebase = readFileSync(join(srcRoot, 'lib/firebase.ts'), 'utf8')
  assert.match(firebase, /VITE_FIREBASE_AUTH_DOMAIN/)
  assert.match(firebase, /authDomain: firebaseEnv\.authDomain/)
})

test('login and public registration stay on Firebase Auth without a real account in tests', () => {
  const authView = readFileSync(join(srcRoot, 'components/AuthView.tsx'), 'utf8')
  assert.match(authView, /signInWithEmailAndPassword\(auth, resolvedEmail, password\)/)
  assert.match(authView, /createUserWithEmailAndPassword\(auth, email\.trim\(\), password\)/)
  assert.match(authView, /submitPublicRegistrationProfile\(cred\.user\.uid/)
  assert.match(authView, /signInWithPopup\(auth, googleProvider\)/)
  const app = readFileSync(join(srcRoot, 'App.tsx'), 'utf8')
  assert.match(app, /onAuthStateChanged\(auth/)
  assert.match(app, /await signOut\(auth\)/)
  assert.match(app, /return <AuthView onOpenGuide=/)
})

test('account or school change clears previous session rows before the next load', () => {
  const app = readFileSync(join(srcRoot, 'App.tsx'), 'utf8')
  assert.match(app, /const authUidRef = useRef<string \| null>\(null\)/)
  assert.match(app, /if \(previousUid !== nextUid\) \{\s*clearSchoolSessionState\(\)/)
  assert.match(app, /function clearSchoolSessionState\(\)/)
  assert.match(app, /setProfileReady\(false\)/)
  assert.match(app, /setRawStudents\(\[\]\)/)
  assert.match(app, /if \(!isFirebaseConfigured \|\| !user \|\| !isApproved\) return/)
  assert.match(app, /\}, \[user, isApproved, isSuperAdmin, queryNpsn\]\)/)
  const api = readFileSync(join(srcRoot, 'lib/schoolApi.ts'), 'utf8')
  assert.match(api, /if \(auth\?\.currentUser !== user\) throw new Error\('Sesi berganti.'\)/)
  assert.match(api, /user !== auth\?\.currentUser/)
})

test('permission changes on an active tab reload profile and school data', () => {
  const app = readFileSync(join(srcRoot, 'App.tsx'), 'utf8')
  assert.match(app, /subscribeUserProfile\(/)
  assert.match(app, /if \(!isApproved\)/)
  assert.match(app, /<PendingApprovalScreen/)
  const api = readFileSync(join(srcRoot, 'lib/schoolApi.ts'), 'utf8')
  assert.match(api, /q\.collection === 'users' \|\| q\.collection === 'attendance' \? 60000 : 300000/)
  assert.match(api, /document\.addEventListener\('visibilitychange', visible\)/)
  assert.match(api, /new BroadcastChannel\(DATA_CHANNEL\)/)
})

test('student save shows success only after the write resolves', () => {
  const app = readFileSync(join(srcRoot, 'App.tsx'), 'utf8')
  const start = app.indexOf('async function handleSaveStudent')
  const end = app.indexOf('async function handleImportStudents')
  assert.ok(start >= 0 && end > start)
  const save = app.slice(start, end)
  const createAt = save.indexOf('await createStudent(enriched, user?.uid)')
  const successAt = save.indexOf('berhasil disimpan')
  const catchAt = save.indexOf('} catch (error)')
  assert.ok(createAt >= 0 && successAt > createAt && catchAt > successAt)
  assert.match(save, /showToast\(getFriendlyErrorMessage\(error\), 'error'\)/)
})
