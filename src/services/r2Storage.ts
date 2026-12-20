import { auth } from '../lib/firebase'

export function getSchoolLogoUrl(npsn: string): string {
  const clean = npsn.trim().replace(/[^a-zA-Z0-9_-]+/g, '_')
  if (!clean) return ''
  return `/api/storage/school_logos/${encodeURIComponent(clean)}.png`
}

export interface UnpackedModulePayload {
  v?: number
  kind?: 'rpm' | 'soal'
  record?: Record<string, unknown>
  viewHtml?: string
}

export async function fetchModuleFromR2(storagePath: string): Promise<UnpackedModulePayload> {
  const user = auth?.currentUser
  if (!user) throw new Error('Silakan masuk terlebih dahulu untuk membuka modul.')
  const idToken = await user.getIdToken()
  const cleanPath = storagePath.replace(/^\/+/, '')
  const res = await fetch(`/api/storage/${cleanPath}?unpack=1`, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  if (!res.ok) {
    throw new Error(`Gagal memuat konten modul dari R2 (${res.status}).`)
  }
  return (await res.json()) as UnpackedModulePayload
}

export async function uploadAssetToR2(
  objectPath: string,
  data: Blob | ArrayBuffer,
  contentType = 'application/octet-stream',
): Promise<{ key: string; bytes: number }> {
  const user = auth?.currentUser
  if (!user) throw new Error('Silakan masuk terlebih dahulu.')
  const idToken = await user.getIdToken()
  const cleanPath = objectPath.replace(/^\/+/, '')
  const res = await fetch(`/api/storage/${cleanPath}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': contentType,
    },
    body: data,
  })
  if (!res.ok) {
    throw new Error(`Gagal mengunggah aset ke R2 (${res.status}).`)
  }
  return (await res.json()) as { key: string; bytes: number }
}
