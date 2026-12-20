/* EduMuria Service Worker — Offline Cache & Push Notifications */
const CACHE_VERSION = 'edumuria-app-v3.0.0'
const DATA_CACHE = 'edumuria-data-v3.0.0'

const STATIC_DATA_URLS = [
  '/data_kurikulum_dengan_cp.json',
  '/struktur_alokasi_sd.json',
  '/data_kudus_wilayah.json',
  '/data_sekolah_referensi.json',
  '/data_npsn_kudus.json',
  '/data_kalender_pendidikan.json',
  '/changelog.json',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/manifest.json',
]

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(DATA_CACHE).then((cache) =>
      Promise.allSettled(STATIC_DATA_URLS.map((url) => cache.add(url))),
    ),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION && key !== DATA_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  const isReferenceAsset =
    (url.pathname.endsWith('.json') && url.pathname !== '/changelog.json') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/favicon.svg'

  if (isReferenceAsset) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone())
            }
            return response
          })
          .catch(() => cached)
        return cached || networkPromise
      }),
    )
    return
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const clone = response.clone()
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone))
        }
        return response
      })
      .catch(async () => {
        const cached = await caches.match(request)
        if (cached) return cached
        if (request.mode === 'navigate') {
          return caches.match('/index.html')
        }
        return new Response('Offline', { status: 503 })
      }),
  )
})

/* Push Notification Handler (FCM HTTP v1 / Web Push) */
self.addEventListener('push', (event) => {
  let payload = {
    title: 'EduMuria — Pemberitahuan',
    body: 'Ada pembaruan baru di portal sekolah Anda.',
    url: '/?modul=pemberitahuan',
  }

  if (event.data) {
    try {
      const json = event.data.json()
      const notif = json.notification || {}
      const data = json.data || {}
      payload = {
        title: notif.title || data.title || payload.title,
        body: notif.body || data.body || payload.body,
        url: data.url || (json.fcmOptions && json.fcmOptions.link) || payload.url,
      }
    } catch {
      payload.body = event.data.text() || payload.body
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'edumuria-notif',
      renotify: true,
      data: { url: payload.url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.focus()
          if ('navigate' in client && targetUrl) {
            client.navigate(targetUrl).catch(() => {})
          }
          return
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    }),
  )
})
