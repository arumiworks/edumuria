import type {
  KalenderPendidikanDataset,
  KudusSchool,
  KudusWilayahDataset,
} from '../types/kudus'

let wilayahCache: KudusWilayahDataset | null = null
let schoolsCache: KudusSchool[] | null = null
let kalenderCache: KalenderPendidikanDataset | null = null

export async function loadKudusWilayah(): Promise<KudusWilayahDataset> {
  if (wilayahCache) return wilayahCache
  const res = await fetch('/data_kudus_wilayah.json')
  if (!res.ok) throw new Error(`Gagal memuat data wilayah Kudus (${res.status}).`)
  wilayahCache = (await res.json()) as KudusWilayahDataset
  return wilayahCache
}

export async function loadKudusSchools(): Promise<KudusSchool[]> {
  if (schoolsCache) return schoolsCache
  let res = await fetch('/data_sekolah_referensi.json')
  if (!res.ok) {
    res = await fetch('/data_npsn_kudus.json')
  }
  if (!res.ok) throw new Error(`Gagal memuat data referensi sekolah (${res.status}).`)
  schoolsCache = (await res.json()) as KudusSchool[]
  return schoolsCache
}

export async function loadKalenderPendidikan(): Promise<KalenderPendidikanDataset> {
  if (kalenderCache) return kalenderCache
  const res = await fetch('/data_kalender_pendidikan.json')
  if (!res.ok) throw new Error(`Gagal memuat kalender pendidikan (${res.status}).`)
  kalenderCache = (await res.json()) as KalenderPendidikanDataset
  return kalenderCache
}
