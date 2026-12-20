import { auth } from '../lib/firebase'

export function getSchoolLogoUrl(npsn: string): string {
  const clean = npsn.trim().replace(/[^a-zA-Z0-9_-]+/g, '_')
  if (!clean) return ''
  return `/api/storage/school_logos/${encodeURIComponent(clean)}.png`
}

export interface R2ModuleIndexItem {
  id: string
  kind: 'rpm' | 'soal'
  title: string
  mapel: string
  kelas: string
  academicYear: string
  academicDate: string
  createdBy: string
  updatedAt: string
  storagePath: string
  bytes: number
}

export interface R2SchoolModuleIndex {
  npsn: string
  count: number
  items: R2ModuleIndexItem[]
}

export interface UnpackedModulePayload {
  v?: number
  kind?: 'rpm' | 'soal'
  record?: Record<string, unknown>
  viewHtml?: string
}

export function sanitizeRebrandHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/EDUNEXA/g, 'EduMuria')
    .replace(/EduNexa/g, 'EduMuria')
    .replace(/edunexa/g, 'edumuria')
    .replace(/MuriaEdu/g, 'EduMuria')
    .replace(/MURIAEDU/g, 'EDUMURIA')
}

export async function fetchSchoolModuleIndex(npsn: string): Promise<R2ModuleIndexItem[]> {
  const cleanNpsn = npsn.trim().replace(/[^a-zA-Z0-9_-]+/g, '_')
  if (!cleanNpsn) return []
  const user = auth?.currentUser
  if (!user) return []
  const idToken = await user.getIdToken()
  const res = await fetch(`/api/storage/modul_index/${encodeURIComponent(cleanNpsn)}.json`, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`Gagal memuat indeks arsip modul (${res.status}).`)
  const data = (await res.json()) as R2SchoolModuleIndex
  return Array.isArray(data.items) ? data.items : []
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
