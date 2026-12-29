import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sanitizeSecret } from './check-cloudflare-token.mjs'

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function smokeProd(options = {}) {
  const env = options.env ?? process.env
  const fetchImpl = options.fetchImpl ?? fetch
  const sleepImpl = options.sleepImpl ?? defaultSleep
  const log = options.log ?? ((msg) => console.log(msg))
  const maxAttempts = options.maxAttempts ?? 12
  const delayMs = options.delayMs ?? 5000

  const token = sanitizeSecret(env.CLOUDFLARE_API_TOKEN)
  const accountId = sanitizeSecret(env.CLOUDFLARE_ACCOUNT_ID)
  const workerName = sanitizeSecret(env.CLOUDFLARE_WORKER_NAME) || 'edumuria'
  const releaseSha = sanitizeSecret(env.RELEASE_SHA)

  const productionUrl = sanitizeSecret(env.PRODUCTION_URL).replace(/\/+$/, '')
  let base = productionUrl

  if (!base) {
    let subdomain = ''
    if (token && accountId) {
      try {
        const subRes = await fetchImpl(
          `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/subdomain`,
          { headers: { Authorization: `Bearer ${token}` } },
        )
        if (subRes.ok) {
          const subBody = await subRes.json()
          if (subBody?.success && subBody?.result?.subdomain) {
            subdomain = String(subBody.result.subdomain)
          }
        }
      } catch {
        subdomain = ''
      }
    }

    if (!subdomain) {
      log('::error::Subdomain Workers kosong. Pemeriksaan rilis tidak dapat dijalankan.')
      return { ok: false }
    }

    base = `https://${workerName}.${subdomain}.workers.dev`
  }

  log(`Worker URL: ${base}`)

  let healthOk = false
  // Worker baru dapat menjawab HTTP 200 dengan revisi lama selama beberapa detik.
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let status = '000'
    let parsed = null
    try {
      const healthRes = await fetchImpl(`${base}/api/health`)
      status = String(healthRes.status)
      const text = await healthRes.text()
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = null
      }
    } catch {
      status = '000'
      parsed = null
    }

    if (!parsed || typeof parsed !== 'object') {
      log(`health attempt=${attempt} http=${status} ok=n/a api=n/a revision=n/a parse=fail`)
    } else {
      const okVal = parsed.ok === true ? 'true' : String(parsed.ok)
      const apiVal = typeof parsed.api === 'string' ? parsed.api : 'n/a'
      const revVal = typeof parsed.revision === 'string' ? parsed.revision : 'n/a'
      log(`health attempt=${attempt} http=${status} ok=${okVal} api=${apiVal} revision=${revVal}`)

      if (status === '200' && parsed.ok === true && parsed.api === 'hono' && parsed.revision === releaseSha) {
        log(`health revision=${parsed.revision}`)
        healthOk = true
        break
      }
    }

    if (attempt < maxAttempts) {
      await sleepImpl(delayMs)
    }
  }

  if (!healthOk) {
    log('::error::Health produksi tidak cocok dengan RELEASE_SHA setelah 12 percobaan. Health saat ini hanya memeriksa keberadaan binding.')
    return { ok: false }
  }

  const assetMaxAttempts = options.assetMaxAttempts ?? 6
  const assetDelayMs = options.assetDelayMs ?? 3000
  let assetOk = false
  for (let attempt = 1; attempt <= assetMaxAttempts; attempt++) {
    const rootRes = await fetchImpl(`${base}/`)
    log(`spa http=${rootRes.status}`)
    if (rootRes.status !== 200) {
      if (attempt < assetMaxAttempts) {
        await sleepImpl(assetDelayMs)
        continue
      }
      log('::error::Aset SPA produksi tidak merespons HTTP 200.')
      return { ok: false }
    }

    const html = await rootRes.text()
    if (!html.includes('id="root"')) {
      log('::error::HTML produksi tidak memuat akar SPA.')
      return { ok: false }
    }

    const assetMatch = html.match(/\/assets\/[^" ]+\.js/)
    if (!assetMatch) {
      log('::error::HTML produksi tidak menunjuk berkas JavaScript aset.')
      return { ok: false }
    }

    const assetRes = await fetchImpl(`${base}${assetMatch[0]}`)
    log(`asset http=${assetRes.status}`)
    if (assetRes.status === 200) {
      assetOk = true
      break
    }

    if (attempt < assetMaxAttempts) {
      await sleepImpl(assetDelayMs)
    }
  }

  if (!assetOk) {
    log('::error::Berkas aset SPA produksi gagal dimuat.')
    return { ok: false }
  }

  const dataRes = await fetchImpl(`${base}/api/data`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  })
  log(`unauth data http=${dataRes.status}`)
  if (dataRes.status !== 401) {
    log('::error::API data tanpa sesi harus menolak dengan HTTP 401.')
    return { ok: false }
  }

  log('Pemeriksaan lintas sekolah membutuhkan login. Langkah ini tidak masuk dan tidak menulis data sekolah.')
  return { ok: true, url: base }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const result = await smokeProd()
  if (!result.ok) process.exit(1)
}
