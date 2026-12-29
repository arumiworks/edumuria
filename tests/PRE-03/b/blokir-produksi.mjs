// Blokir akses produksi. Tes hanya boleh memakai berkas lokal dan data rekaan.
const BLOCKED_HOST = [
  'googleapis.com',
  'firebaseio.com',
  'firebasedatabase.app',
  'firebaseapp.com',
  'cloudflare.com',
  'cloudflarestorage.com',
  'workers.dev',
  'spensada.web.id',
  'r2.cloudflarestorage.com',
]

const SECRET_NAMES = [
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_API_KEY',
  'CF_API_TOKEN',
  'FIREBASE_TOKEN',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'EDUMURIA_LEGACY_ROOT',
]

export function productionHost(url) {
  let host = ''
  try {
    host = new URL(String(url), 'https://local.invalid').hostname.toLowerCase()
  } catch {
    host = String(url).toLowerCase()
  }
  return BLOCKED_HOST.some(item => host === item || host.endsWith('.' + item))
}

export function installProductionBlock() {
  for (const name of SECRET_NAMES) {
    if (process.env[name]) delete process.env[name]
  }
  process.env.CI = '1'
  const original = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url
    if (productionHost(url)) {
      throw new Error('Tes PRE-03-B memblokir akses produksi.')
    }
    if (typeof original === 'function') return original(input, init)
    throw new Error('fetch tidak tersedia.')
  }
}
