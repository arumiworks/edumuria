/**
 * Cloudflare Pages Function: /api/push
 * Sends Firebase Cloud Messaging (FCM HTTP v1) Web Push notifications without paid Cloud Functions.
 *
 * Required Cloudflare Pages Secrets / Environment Variables:
 * - FIREBASE_SERVICE_ACCOUNT : full JSON of Firebase Service Account
 * - VITE_FIREBASE_PROJECT_ID : Firebase project ID
 * - VITE_FIREBASE_DATABASE_ID : Firestore database ID (default: 'default')
 * - CRON_PUSH_SECRET         : optional shared secret for scheduled daily teacher reminders
 */

interface Env {
  FIREBASE_SERVICE_ACCOUNT?: string
  VITE_FIREBASE_PROJECT_ID?: string
  VITE_FIREBASE_DATABASE_ID?: string
  CRON_PUSH_SECRET?: string
}

interface ServiceAccount {
  client_email: string
  private_key: string
  project_id: string
}

interface PushRequestBody {
  mode: 'broadcast' | 'new_registration' | 'approval_decision' | 'daily_reminder'
  title?: string
  body?: string
  targetScope?: 'all' | 'role' | 'school'
  targetValue?: string
  targetUid?: string
  link?: string
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const bin = atob(padded)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

function pemToDer(pem: string): ArrayBuffer {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '')
  const bin = atob(clean)
  const buf = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i)
  return buf.buffer
}

async function getGoogleAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope:
        'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3500,
    }),
  )
  const signingInput = `${header}.${claims}`
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput),
  )
  const jwt = `${signingInput}.${base64UrlEncode(new Uint8Array(sig))}`

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${encodeURIComponent(jwt)}`,
  })
  const data = (await res.json()) as { access_token?: string; error_description?: string }
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Gagal menukar token OAuth Google.')
  }
  return data.access_token
}

async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string,
): Promise<{ uid: string; email: string } | null> {
  const parts = idToken.split('.')
  if (parts.length !== 3) return null
  const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0]))) as {
    kid?: string
    alg?: string
  }
  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1]))) as {
    aud?: string
    iss?: string
    sub?: string
    email?: string
    exp?: number
  }

  if (
    header.alg !== 'RS256' ||
    !header.kid ||
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    !payload.exp ||
    payload.exp < Math.floor(Date.now() / 1000)
  ) {
    return null
  }

  const jwksRes = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  )
  if (!jwksRes.ok) return null
  const jwks = (await jwksRes.json()) as { keys?: Array<JsonWebKey & { kid?: string }> }
  const jwk = (jwks.keys ?? []).find((k) => k.kid === header.kid)
  if (!jwk) return null

  const pubKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    pubKey,
    base64UrlDecode(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  )
  if (!valid) return null
  return { uid: payload.sub, email: payload.email ?? '' }
}

interface FirestoreDoc {
  name: string
  fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>
}

function readStr(doc: FirestoreDoc | null, key: string): string {
  return doc?.fields?.[key]?.stringValue ?? ''
}

function readBool(doc: FirestoreDoc | null, key: string): boolean {
  return Boolean(doc?.fields?.[key]?.booleanValue)
}

async function getFirestoreDoc(
  projectId: string,
  dbId: string,
  path: string,
  accessToken: string,
): Promise<FirestoreDoc | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/${path}`
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) return null
  return (await res.json()) as FirestoreDoc
}

async function listFcmTokenDocs(
  projectId: string,
  dbId: string,
  accessToken: string,
): Promise<FirestoreDoc[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/fcm_tokens?pageSize=300`
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) return []
  const data = (await res.json()) as { documents?: FirestoreDoc[] }
  return data.documents ?? []
}

async function deleteFirestoreDocByName(docName: string, accessToken: string): Promise<void> {
  await fetch(`https://firestore.googleapis.com/v1/${docName}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch(() => {})
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  try {
    const { request, env } = context
    if (!env.FIREBASE_SERVICE_ACCOUNT) {
      return jsonResponse(
        { error: 'Secret FIREBASE_SERVICE_ACCOUNT belum dipasang di Cloudflare Pages.' },
        503,
      )
    }

    const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) as ServiceAccount
    const projectId = env.VITE_FIREBASE_PROJECT_ID || sa.project_id
    const dbId = env.VITE_FIREBASE_DATABASE_ID || 'default'
    const body = (await request.json()) as PushRequestBody

    const accessToken = await getGoogleAccessToken(sa)

    // Authorization check
    const cronHeader = request.headers.get('X-Cron-Secret') || ''
    const isCron =
      body.mode === 'daily_reminder' &&
      Boolean(env.CRON_PUSH_SECRET) &&
      cronHeader === env.CRON_PUSH_SECRET

    let callerUid = ''
    let callerIsSuperAdmin = false

    if (!isCron) {
      const authHeader = request.headers.get('Authorization') || ''
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
      const verified = idToken ? await verifyFirebaseIdToken(idToken, projectId) : null
      if (!verified) {
        return jsonResponse({ error: 'Autentikasi tidak valid.' }, 401)
      }
      callerUid = verified.uid

      const [bootDoc, userDoc] = await Promise.all([
        getFirestoreDoc(projectId, dbId, 'system_config/bootstrap', accessToken),
        getFirestoreDoc(projectId, dbId, `users/${callerUid}`, accessToken),
      ])
      callerIsSuperAdmin =
        readStr(bootDoc, 'superAdminUid') === callerUid ||
        (readStr(userDoc, 'role') === 'Super Admin' &&
          readStr(userDoc, 'approvalStatus') === 'approved')

      if (
        (body.mode === 'broadcast' || body.mode === 'approval_decision') &&
        !callerIsSuperAdmin
      ) {
        return jsonResponse({ error: 'Hanya Super Admin yang dapat mengirim notifikasi ini.' }, 403)
      }
    }

    const allTokenDocs = await listFcmTokenDocs(projectId, dbId, accessToken)
    let matchedDocs = allTokenDocs

    if (body.mode === 'new_registration') {
      matchedDocs = allTokenDocs.filter((d) => readStr(d, 'role') === 'Super Admin')
    } else if (body.mode === 'approval_decision' && body.targetUid) {
      matchedDocs = allTokenDocs.filter((d) => readStr(d, 'uid') === body.targetUid)
    } else if (body.mode === 'daily_reminder') {
      matchedDocs = allTokenDocs.filter((d) => readBool(d, 'dailyReminderEnabled'))
    } else if (body.mode === 'broadcast') {
      if (body.targetScope === 'role' && body.targetValue) {
        matchedDocs = allTokenDocs.filter((d) => readStr(d, 'role') === body.targetValue)
      } else if (body.targetScope === 'school' && body.targetValue) {
        matchedDocs = allTokenDocs.filter((d) => readStr(d, 'npsn') === body.targetValue)
      }
    }

    const title = body.title?.trim() || 'EduMuria — Pemberitahuan'
    const msgBody =
      body.body?.trim() ||
      (body.mode === 'daily_reminder'
        ? 'Selamat pagi! Jangan lupa mengisi absensi siswa dan jurnal mengajar hari ini di EduMuria.'
        : 'Ada informasi baru untuk Anda.')
    const link = body.link || '/'

    let sentCount = 0
    let failedCount = 0

    // Send in batches of 20
    for (let i = 0; i < matchedDocs.length; i += 20) {
      const batch = matchedDocs.slice(i, i + 20)
      await Promise.all(
        batch.map(async (tokenDoc) => {
          const token = readStr(tokenDoc, 'token')
          if (!token) return
          const res = await fetch(
            `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                message: {
                  token,
                  notification: { title, body: msgBody },
                  data: { title, body: msgBody, url: link },
                  webpush: {
                    notification: {
                      icon: '/icons/icon-192.png',
                      badge: '/icons/icon-192.png',
                    },
                    fcm_options: { link },
                  },
                },
              }),
            },
          )
          if (res.ok) {
            sentCount += 1
          } else {
            failedCount += 1
            const errText = await res.text().catch(() => '')
            if (res.status === 404 || errText.includes('UNREGISTERED')) {
              await deleteFirestoreDocByName(tokenDoc.name, accessToken)
            }
          }
        }),
      )
    }

    return jsonResponse({
      ok: true,
      sentCount,
      failedCount,
      totalMatched: matchedDocs.length,
    })
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Kesalahan internal pengiriman notifikasi.' },
      500,
    )
  }
}
