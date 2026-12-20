import crypto from 'node:crypto'
import fs from 'node:fs'

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

export class FirebaseRestClient {
  constructor(serviceAccountPath, databaseId = 'default') {
    this.sa = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))
    this.projectId = this.sa.project_id
    this.databaseId = databaseId || 'default'
    this._token = null
    this._tokenExpiry = 0
  }

  async getAccessToken() {
    const now = Math.floor(Date.now() / 1000)
    if (this._token && now < this._tokenExpiry - 120) {
      return this._token
    }
    const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
    const claim = base64url(
      JSON.stringify({
        iss: this.sa.client_email,
        scope: [
          'https://www.googleapis.com/auth/cloud-platform',
          'https://www.googleapis.com/auth/datastore',
          'https://www.googleapis.com/auth/devstorage.read_write',
          'https://www.googleapis.com/auth/identitytoolkit',
        ].join(' '),
        aud: this.sa.token_uri,
        exp: now + 3600,
        iat: now,
      }),
    )
    const unsigned = `${header}.${claim}`
    const sign = crypto.createSign('RSA-SHA256')
    sign.update(unsigned)
    const sig = base64url(sign.sign(this.sa.private_key))
    const jwt = `${unsigned}.${sig}`

    const res = await fetch(this.sa.token_uri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(`OAuth token error ${res.status}: ${JSON.stringify(data)}`)
    }
    this._token = data.access_token
    this._tokenExpiry = now + (Number(data.expires_in) || 3600)
    return this._token
  }

  docName(collection, docId) {
    return `projects/${this.projectId}/databases/${this.databaseId}/documents/${collection}/${docId}`
  }

  async listDatabases() {
    const token = await this.getAccessToken()
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${this.projectId}/databases`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
    const data = await res.json()
    if (!res.ok) throw new Error(`listDatabases ${res.status}: ${JSON.stringify(data)}`)
    return data.databases || []
  }

  async listBuckets() {
    const token = await this.getAccessToken()
    const res = await fetch(
      `https://storage.googleapis.com/storage/v1/b?project=${this.projectId}`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
    const data = await res.json()
    if (!res.ok) throw new Error(`listBuckets ${res.status}: ${JSON.stringify(data)}`)
    return data.items || []
  }

  async batchWrite(writes, maxRetries = 4) {
    if (!writes.length) return { ok: 0, failed: 0 }
    const url = `https://firestore.googleapis.com/v1/projects/${this.projectId}/databases/${this.databaseId}/documents:batchWrite`

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const token = await this.getAccessToken()
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ writes }),
      })

      if (res.status === 429 || res.status >= 500) {
        if (attempt < maxRetries) {
          const delayMs = Math.min(15000, 1000 * 2 ** attempt)
          await new Promise((r) => setTimeout(r, delayMs))
          continue
        }
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(`batchWrite HTTP ${res.status}: ${JSON.stringify(data).slice(0, 600)}`)
      }

      let ok = 0
      let failed = 0
      for (const st of data.status || []) {
        if (!st || !st.code || st.code === 0) ok++
        else failed++
      }
      return { ok, failed, rawStatuses: data.status }
    }
    return { ok: 0, failed: writes.length }
  }

  async uploadStorageObject(bucketName, objectPath, buffer, contentType = 'application/octet-stream') {
    const token = await this.getAccessToken()
    const encodedName = encodeURIComponent(objectPath)
    const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucketName)}/o?uploadType=media&name=${encodedName}`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': contentType,
      },
      body: buffer,
    })
    if (!res.ok) {
      const txt = await res.text().catch(() => '')
      throw new Error(`Storage upload ${res.status} (${objectPath}): ${txt.slice(0, 300)}`)
    }
    return res.json()
  }
}

export function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null }
  if (val instanceof Date) return { timestampValue: val.toISOString() }
  if (typeof val === 'boolean') return { booleanValue: val }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' }
    if (Number.isInteger(val) && Math.abs(val) <= Number.MAX_SAFE_INTEGER) {
      return { integerValue: String(val) }
    }
    return { doubleValue: val }
  }
  if (typeof val === 'string') return { stringValue: val }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((v) => v !== undefined).map((v) => toFirestoreValue(v)),
      },
    }
  }
  if (typeof val === 'object') {
    if (val.__timestamp && typeof val.__timestamp === 'string') {
      return { timestampValue: val.__timestamp }
    }
    const fields = {}
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined || !k) continue
      fields[k] = toFirestoreValue(v)
    }
    return { mapValue: { fields } }
  }
  return { stringValue: String(val) }
}

export function toFirestoreFields(obj) {
  const fields = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || !k) continue
    fields[k] = toFirestoreValue(v)
  }
  return fields
}

export function sanitizeDocId(raw) {
  return String(raw || 'doc')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120) || 'doc'
}

export function rebrandText(value) {
  if (typeof value !== 'string') return value
  return value
    .replace(/EDUNEXA/g, 'EDUMURIA')
    .replace(/EduNexa/g, 'EduMuria')
    .replace(/Edunexa/g, 'EduMuria')
    .replace(/edunexa/g, 'edumuria')
    .replace(/edunexa/gi, 'EduMuria')
    .replace(/MuriaEdu/g, 'EduMuria')
    .replace(/MURIAEDU/g, 'EDUMURIA')
    .replace(/muriaedu/g, 'edumuria')
}

export function deepRebrand(obj, maxStringLen = 50000) {
  if (obj === null || obj === undefined) return obj
  if (typeof obj === 'string') {
    const clean = rebrandText(obj)
    return clean.length > maxStringLen ? clean.slice(0, maxStringLen) : clean
  }
  if (typeof obj !== 'object') return obj
  if (Array.isArray(obj)) return obj.map((v) => deepRebrand(v, maxStringLen))
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    // Strip any secret/credential fields defensively
    if (/^(password|apiKey|geminiApiKey|authEmail)$/i.test(k)) continue
    out[k] = deepRebrand(v, maxStringLen)
  }
  return out
}
