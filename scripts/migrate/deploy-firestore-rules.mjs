import fs from 'node:fs'
import path from 'node:path'
import { FirebaseRestClient } from './firebase-rest.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const args = process.argv.slice(2)
const SA_PATH =
  args.find((a) => a.startsWith('--sa='))?.slice('--sa='.length) ||
  process.env.GOOGLE_APPLICATION_CREDENTIALS
if (!SA_PATH) throw new Error("GOOGLE_APPLICATION_CREDENTIALS belum diatur.")
const DB_ID = args.find((a) => a.startsWith('--db='))?.slice('--db='.length) || 'default'

const client = new FirebaseRestClient(SA_PATH, DB_ID)
if (!process.env.VITE_FIREBASE_PROJECT_ID || client.projectId !== process.env.VITE_FIREBASE_PROJECT_ID) {
  throw new Error('Proyek tujuan tidak sesuai dengan akun layanan.')
}
const token = await client.getAccessToken()
const projectId = client.projectId
const rulesSource = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8')

const rsRes = await fetch(`https://firebaserules.googleapis.com/v1/projects/${projectId}/rulesets`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    source: { files: [{ name: 'firestore.rules', content: rulesSource }] },
  }),
})
const rsBody = await rsRes.json()
if (!rsRes.ok) throw new Error(`Create ruleset failed (${rsRes.status}): ${JSON.stringify(rsBody)}`)

const relName = `projects/${projectId}/releases/cloud.firestore/${DB_ID}`
const relPatch = await fetch(`https://firebaserules.googleapis.com/v1/${relName}`, {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ release: { name: relName, rulesetName: rsBody.name } }),
})
if (!relPatch.ok && relPatch.status === 404) {
  const relPost = await fetch(`https://firebaserules.googleapis.com/v1/projects/${projectId}/releases`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: relName, rulesetName: rsBody.name }),
  })
  if (!relPost.ok) {
    throw new Error(`Create release failed (${relPost.status}): ${await relPost.text()}`)
  }
} else if (!relPatch.ok) {
  throw new Error(`Patch release failed (${relPatch.status}): ${await relPatch.text()}`)
}

console.log(`Firestore rules deployed to projects/${projectId}/releases/cloud.firestore/${DB_ID} (${rsBody.name})`)
