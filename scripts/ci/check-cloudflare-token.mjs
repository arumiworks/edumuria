import path from 'node:path'
import { fileURLToPath } from 'node:url'

export function sanitizeSecret(value) {
  return String(value ?? '')
    .replace(/\r/g, '')
    .trim()
    .replace(/^['"]/, '')
    .replace(/['"]$/, '')
}

async function probeCloudflare(fetchImpl, label, url, token, log) {
  let status = '000'
  let body = {}
  try {
    const res = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}` },
    })
    status = String(res.status)
    const text = await res.text()
    try {
      body = JSON.parse(text)
    } catch {
      body = {}
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    log(`${label} http=${status} success=false status=n/a errors=network:${message}`)
    return { ok: false, status, body }
  }

  const tokenStatus = body?.result?.status ? String(body.result.status) : 'n/a'
  const errors = Array.isArray(body?.errors) && body.errors.length > 0
    ? body.errors.map((e) => `${e.code}:${e.message}`).join('; ')
    : 'none'
  log(`${label} http=${status} success=${Boolean(body?.success)} status=${tokenStatus} errors=${errors}`)

  const activeOk = !body?.result?.status || body.result.status === 'active'
  return { ok: Boolean(body?.success) && activeOk, status, body }
}

export async function checkCloudflareToken(options = {}) {
  const env = options.env ?? process.env
  const fetchImpl = options.fetchImpl ?? fetch
  const log = options.log ?? ((msg) => console.log(msg))

  const token = sanitizeSecret(env.CLOUDFLARE_API_TOKEN)
  const accountId = sanitizeSecret(env.CLOUDFLARE_ACCOUNT_ID)

  if (!token || !accountId) {
    log('::error::Secret CLOUDFLARE_API_TOKEN dan/atau CLOUDFLARE_ACCOUNT_ID belum diisi di GitHub Settings -> Secrets and variables -> Actions.')
    return { ok: false }
  }

  const userVerify = await probeCloudflare(
    fetchImpl,
    'Cloudflare user token verify',
    'https://api.cloudflare.com/client/v4/user/tokens/verify',
    token,
    log,
  )

  if (!userVerify.ok) {
    const accountVerify = await probeCloudflare(
      fetchImpl,
      'Cloudflare account token verify',
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/tokens/verify`,
      token,
      log,
    )
    if (!accountVerify.ok) {
      log('::error::CLOUDFLARE_API_TOKEN ditolak Cloudflare. Perbarui secret GitHub dengan token aktif dari template Edit Cloudflare Workers.')
      return { ok: false }
    }
  }

  const workersAccess = await probeCloudflare(
    fetchImpl,
    'Cloudflare Workers access',
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/scripts`,
    token,
    log,
  )

  if (!workersAccess.ok) {
    log('::error::Token Cloudflare aktif, tetapi tidak bisa mengakses Workers pada akun ini. Pastikan izin Workers Scripts Edit, Workers Scripts Read, dan CLOUDFLARE_ACCOUNT_ID cocok.')
    return { ok: false }
  }

  log('Validasi token Cloudflare selesai. Nilai token tidak dicetak.')
  return { ok: true }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const result = await checkCloudflareToken()
  if (!result.ok) process.exit(1)
}
