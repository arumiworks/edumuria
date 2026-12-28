/**
 * EduMuria Cloudflare Worker.
 * Serves the Vite SPA from static assets and keeps the existing /api routes.
 */

import { onRequestPost as handlePushPost } from '../functions/api/push'
import {
  onRequestGet as handleStorageGet,
  onRequestPut as handleStoragePut,
} from '../functions/api/storage/[[path]]'

interface Env {
  ASSETS: Fetcher
  EDUMURIA_BUCKET?: {
    get(key: string): Promise<{
      body: ReadableStream
      httpMetadata?: { contentType?: string }
      size: number
      etag: string
    } | null>
    put(
      key: string,
      value: ArrayBuffer | ReadableStream | string,
      options?: { httpMetadata?: { contentType?: string } },
    ): Promise<unknown>
  }
  FIREBASE_SERVICE_ACCOUNT?: string
  VITE_FIREBASE_PROJECT_ID?: string
  VITE_FIREBASE_DATABASE_ID?: string
  CRON_PUSH_SECRET?: string
}

function methodNotAllowed(): Response {
  return new Response('Method Not Allowed', {
    status: 405,
    headers: { Allow: 'GET, POST, PUT' },
  })
}

export default { // pragma: allowlist secret
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/push' || url.pathname === '/api/push/') {
      if (request.method !== 'POST') return methodNotAllowed()
      return handlePushPost({ request, env })
    }

    if (url.pathname.startsWith('/api/storage/')) {
      const objectPath = url.pathname.slice('/api/storage/'.length)
      const context = { request, env, params: { path: objectPath } }
      if (request.method === 'GET') return handleStorageGet(context)
      if (request.method === 'PUT') return handleStoragePut(context)
      return methodNotAllowed()
    }

    if (url.pathname.startsWith('/api/')) {
      return Response.json({ error: 'Endpoint API tidak ditemukan.' }, { status: 404 })
    }

    return env.ASSETS.fetch(request)
  },
}
