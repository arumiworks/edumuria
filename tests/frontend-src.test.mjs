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
})
